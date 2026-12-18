import { z } from "zod";
import { id, version, date, str } from "../../packages/core.ts";
import type { Router } from "./router.ts";
import { load } from "./clinical.ts";
import { one, rows, fail } from "./db.ts";
import type { Chart } from "../../packages/clinical.ts";
const job = z.object({
  job: id,
  status: z.enum(["pending", "failed", "confirmed", "conflict", "revoked"]),
  attempts: z.int(),
  version,
});
export type Job = z.infer<typeof job>;
export const deviceMessage = z.strictObject({
  device: id,
  externalEvent: str,
  encounter: id,
  patient: id,
  concept: str,
  value: z.number(),
  unit: str,
  measuredAt: date,
});
export interface DeviceAdapter {
  authenticatedDevice: string;
  validateAssociation: (
    event: z.infer<typeof deviceMessage>,
  ) => Promise<boolean>;
  receive: () => Promise<unknown>;
}
export async function capture(
  adapter: DeviceAdapter,
  allowed: string[],
  seen: Set<string>,
  freshnessMs: number,
) {
  const m = deviceMessage.parse(await adapter.receive()),
    key = m.device + "/" + m.externalEvent;
  if (
    adapter.authenticatedDevice !== m.device ||
    !allowed.includes(m.device) ||
    seen.has(key) ||
    !(await adapter.validateAssociation(m)) ||
    seen.has(key)
  )
    fail();
  const age = Date.now() - Date.parse(m.measuredAt);
  if (age < 0 || !Number.isFinite(freshnessMs) || freshnessMs <= 0) fail(400);
  seen.add(key);
  return {
    message: Object.freeze(m),
    status: age > freshnessMs ? "stale" : "requires_validation",
  };
}
function mapping(h: Chart) {
  return {
    synthetic: true,
    format: "lab-1",
    externalPatient: "synthetic/" + h.person.id,
    externalVisit: "synthetic/" + h.id,
    version: h.version,
    subject: h.person.demographics.displayName,
    arrival: h.arrival,
    events: h.events.map((e) => ({
      ref: e.id,
      author: e.actor,
      time: e.at,
      data: e.payload,
    })),
  };
}
export function adapter({ route }: Router) {
  const byId = z.strictObject({ id });
  route("hms/jobs", ["doctor"], byId, z.array(job), async (c, b) => {
    await load(c, b);
    return rows<Job>(
      c.tx,
      "SELECT * FROM outbox WHERE org=$1 AND encounter=$2 ORDER BY at DESC",
      c.org,
      b.id,
    );
  });
  route(
    "hms/queue",
    ["doctor"],
    byId.extend({ version }),
    job,
    async (c, b) => {
      const h = await load(c, b);
      if (
        h.attending !== c.actor ||
        !c.privileges.includes("doctor") ||
        !["REVIEWED", "CLOSED"].includes(h.status)
      )
        fail();
      if (h.version !== b.version) fail(409);
      return one<Job>(
        c.tx,
        "INSERT INTO outbox(org,encounter,version,author) VALUES ($1,$2,$3,$4) ON CONFLICT(org,encounter,version) DO UPDATE SET version=excluded.version RETURNING *",
        c.org,
        b.id,
        b.version,
        c.actor,
      );
    },
    true,
  );
  route(
    "hms/process",
    ["doctor"],
    byId.extend({
      job: id,
      action: z.enum(["deliver", "simulate_failure", "revoke"]),
    }),
    job,
    async (c, b) => {
      const h = await load(c, b);
      if (h.attending !== c.actor || !c.privileges.includes("doctor")) fail();
      const j = await one<Job>(
        c.tx,
        "SELECT * FROM outbox WHERE org=$1 AND job=$2 AND encounter=$3 AND author=$4 FOR UPDATE",
        c.org,
        b.job,
        b.id,
        c.actor,
      );
      if (!["pending", "failed"].includes(j.status)) return j;
      const status =
        b.action === "revoke"
          ? "revoked"
          : h.version !== j.version
            ? "conflict"
            : b.action === "simulate_failure"
              ? "failed"
              : "confirmed";
      if (status === "confirmed")
        await c.tx.query(
          "INSERT INTO synthetic_hms(org,job,snapshot) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",
          [c.org, j.job, mapping(h)],
        );
      c.reason = status;
      return one<Job>(
        c.tx,
        "UPDATE outbox SET attempts=attempts+1,status=$1 WHERE org=$2 AND job=$3 RETURNING *",
        status,
        c.org,
        j.job,
      );
    },
    true,
  );
}
