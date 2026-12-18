import type { Dataset } from "../../packages/atlas.ts";
import { evaluate, review } from "../../packages/safety.ts";
import { z } from "zod";
import { empty, name, staff, id, version } from "../../packages/core.ts";
import {
  chart,
  encounter,
  person,
  registration,
  summary,
  write,
  type Chart,
  type Summary,
  type Person,
} from "../../packages/clinical.ts";
import type { Router, Context } from "./router.ts";
import { one, rows, fail } from "./db.ts";
const byId = z.strictObject({ id }),
  registrationRoles = [...staff, "reception"] as const;
const query = `SELECT e.*,p.demographics->>'displayName' AS "displayName" FROM encounter e JOIN assignment a ON (a.org,a.encounter)=(e.org,e.id) JOIN patient p ON (p.org,p.id)=(e.org,e.patient) WHERE e.org=$1 AND a.actor=$2`;
export async function load(c: Context, b: { id: string }) {
  c.entity = b.id;
  const h = await one<Summary>(
    c.tx,
    query + " AND e.id=$3 FOR UPDATE OF e",
    c.org,
    c.actor,
    b.id,
  );
  return {
    ...h,
    person: await one<Person>(
      c.tx,
      "SELECT * FROM patient WHERE org=$1 AND id=$2",
      c.org,
      h.patient,
    ),
    events: await rows<Chart["events"][number]>(
      c.tx,
      "SELECT * FROM chart_event WHERE org=$1 AND encounter=$2 ORDER BY revision",
      c.org,
      b.id,
    ),
    team: (
      await rows<{ actor: string }>(
        c.tx,
        "SELECT actor FROM assignment WHERE org=$1 AND encounter=$2",
        c.org,
        b.id,
      )
    ).map((m) => m.actor),
  };
}
export function clinical(
  { route }: Router,
  catalog: (org: string) => Dataset[],
) {
  route(
    "patients/search",
    registrationRoles,
    z.strictObject({ query: z.string().trim().min(2).max(100) }),
    z.array(person),
    searchPatients,
  );
  async function searchPatients(c: Context, b: { query: string }) {
    return rows<Person>(
      c.tx,
      "SELECT * FROM patient WHERE org=$1 AND (strpos(lower(demographics->>'displayName'),lower($2))>0 OR display_id::text=$2) ORDER BY created DESC LIMIT 25",
      c.org,
      b.query,
    );
  }
  route(
    "patients",
    registrationRoles,
    registration,
    person,
    async (c, b) => {
      if (
        !b.duplicateReviewed &&
        (
          await rows(
            c.tx,
            "SELECT 1 FROM patient WHERE org=$1 AND lower(demographics->>'displayName')=lower($2)",
            c.org,
            b.demographics.displayName,
          )
        ).length
      )
        fail(409);
      const p = await one<Person>(
        c.tx,
        "INSERT INTO patient(org,demographics,author) VALUES ($1,$2,$3) RETURNING *",
        c.org,
        b.demographics,
        c.actor,
      );
      c.entity = p.id;
      return p;
    },
    true,
  );
  route(
    "team",
    registrationRoles,
    empty,
    z.array(z.object({ username: name, doctor: z.boolean() })),
    (c) =>
      rows<{ username: string; doctor: boolean }>(
        c.tx,
        "SELECT username,'doctor'=ANY(roles) AS doctor FROM member WHERE org=$1 AND enabled AND ('doctor'=ANY(roles) OR 'nurse'=ANY(roles)) ORDER BY username",
        c.org,
      ),
  );
  route(
    "encounters",
    registrationRoles,
    encounter,
    byId,
    async (c, b) => {
      await one(
        c.tx,
        "SELECT id FROM patient WHERE org=$1 AND id=$2",
        c.org,
        b.patient,
      );
      const users = new Set([
        b.attending,
        ...b.team,
        ...(c.role === "reception" ? [] : [c.actor]),
      ]);
      for (const actor of users)
        await one(
          c.tx,
          "SELECT 1 FROM member WHERE org=$1 AND username=$2 AND enabled AND ('doctor'=ANY(roles) OR ($3 AND 'nurse'=ANY(roles)))",
          c.org,
          actor,
          actor !== b.attending,
        );
      const result = await one<{ id: string }>(
        c.tx,
        "INSERT INTO encounter(org,patient,author,attending,location,complaint,kind,arrival) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id",
        c.org,
        b.patient,
        c.actor,
        b.attending,
        b.location,
        b.complaint,
        b.kind,
        b.arrival,
      );
      for (const actor of users)
        await c.tx.query("INSERT INTO assignment VALUES ($1,$2,$3)", [
          c.org,
          result.id,
          actor,
        ]);
      c.entity = result.id;
      return result;
    },
    true,
  );
  route("queue", staff, empty, z.array(summary), (c) =>
    rows<Summary>(
      c.tx,
      query + " ORDER BY updated DESC LIMIT 100",
      c.org,
      c.actor,
    ),
  );
  route("encounters/read", staff, byId, chart, load);
  route(
    "encounters/version",
    staff,
    byId,
    z.object({ version }),
    (c, b) =>
      one<{ version: number }>(
        c.tx,
        query + " AND e.id=$3",
        c.org,
        c.actor,
        b.id,
      ),
    false,
    false,
  );
  route("encounters/report", staff, byId, chart, async (c, b) => {
    const data = await load(c, b);
    if (!["REVIEWED", "CLOSED"].includes(data.status)) fail();
    return data;
  });
  route(
    "encounters/safety",
    staff,
    byId,
    z.object({
      triage: z.literal("unavailable"),
      cds: z.literal("unavailable"),
      version,
    }),
    async (c, b) => {
      const h = await load(c, b);
      const triage = evaluate(undefined, undefined);
      const cds = await review(undefined, [], {
        org: c.org,
        population: "unsupported",
        language: "en",
        findings: {},
      });
      if (triage.status !== "unavailable" || cds.status !== "unavailable")
        fail(503);
      return {
        version: h.version,
        triage: "unavailable" as const,
        cds: "unavailable" as const,
      };
    },
  );
  route(
    "encounters/events",
    staff,
    write,
    z.object({ version }),
    async (c, b) => {
      const h = await load(c, b),
        p = b.payload;
      if (h.version !== b.version) fail(409);
      let status = h.status;
      if (p.type === "amendment") {
        const old = h.events.find((e) => e.id === p.prior);
        if (
          !old ||
          c.role !== old.role ||
          !c.privileges.includes(c.role) ||
          (p.replacement && old.payload.type !== "observation")
        )
          fail();
        c.reason = "Correction documented in protected chart";
      } else if (p.type === "transition") {
        if (
          ![
            "OPEN-ASSESSING",
            "ASSESSING-AWAITING_REVIEW",
            "REVIEWED-CLOSED",
          ].includes(status + "-" + p.to)
        )
          fail(409);
        if (p.to === "CLOSED" && c.role !== "doctor") fail();
        status = p.to;
      } else if (p.type === "sign") {
        if (
          status !== "AWAITING_REVIEW" ||
          c.role !== "doctor" ||
          !c.privileges.includes("doctor") ||
          h.attending !== c.actor
        )
          fail();
        status = "REVIEWED";
      } else {
        if (!["ASSESSING", "AWAITING_REVIEW"].includes(status)) fail(409);
        if (
          p.type === "nursing_sign" &&
          (c.role !== "nurse" || !c.privileges.includes("nurse"))
        )
          fail();
        if (p.type === "management" && c.role !== "doctor") fail();
        if (
          p.type === "symptom" &&
          p.precision !== "reported_general_location" &&
          !catalog(c.org).some(
            (d) =>
              !d.pathologyOf &&
              d.datasetVersion === p.dataset &&
              d.variant === p.variant &&
              d.structures.some((s) => s.id === p.structure),
          )
        )
          fail(400);
        if (status === "AWAITING_REVIEW") status = "ASSESSING";
      }
      await c.tx.query(
        "INSERT INTO chart_event(org,encounter,revision,actor,role,payload) VALUES ($1,$2,$3,$4,$5,$6)",
        [c.org, b.id, b.version + 1, c.actor, c.role, p],
      );
      return one<{ version: number }>(
        c.tx,
        "UPDATE encounter SET version=version+1,status=$1,updated=now() WHERE org=$2 AND id=$3 AND version=$4 RETURNING version",
        status,
        c.org,
        b.id,
        b.version,
      );
    },
    true,
  );
}
