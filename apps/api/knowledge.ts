import { fingerprint, approved } from "./approval.ts";
import { z } from "zod";
import { readers, empty, id, ok } from "../../packages/core.ts";
import {
  record,
  revision,
  states,
  type Revision,
} from "../../packages/knowledge.ts";
import { rows, one, fail } from "./db.ts";
import type { Router } from "./router.ts";
export function knowledge({ route }: Router) {
  route("library", readers, empty, z.array(revision), async (c) => {
    const current = await rows<Revision>(
      c.tx,
      "SELECT * FROM revision WHERE org=$1 AND state='published' ORDER BY at DESC LIMIT 200",
      c.org,
    );
    return current.flatMap((r) => {
      const grant = approved(c.org, r);
      return grant
        ? [
            {
              ...r,
              medicalReviewer: grant.reviewer,
              approvedUntil: grant.expires,
            },
          ]
        : [];
    });
  });
  route(
    "review",
    ["instructor", "reviewer"],
    empty,
    z.array(revision),
    async (c) =>
      (
        await rows<Revision>(
          c.tx,
          "SELECT * FROM revision WHERE org=$1 AND (actor=$2 OR $3='reviewer' AND state!='draft') ORDER BY at DESC LIMIT 200",
          c.org,
          c.actor,
          c.role,
        )
      ).map((r) => ({ ...r, fingerprint: fingerprint(r) })),
  );
  route(
    "review/draft",
    ["instructor"],
    z.strictObject({ record, previous: id.optional() }),
    revision,
    async (c, b) => {
      if (b.previous)
        await one(
          c.tx,
          "SELECT id FROM revision WHERE org=$1 AND actor=$2 AND id=$3",
          c.org,
          c.actor,
          b.previous,
        );
      return one<Revision>(
        c.tx,
        "INSERT INTO revision(org,actor,record,previous) VALUES ($1,$2,$3,$4) RETURNING *",
        c.org,
        c.actor,
        b.record,
        b.previous || null,
      );
    },
    true,
  );
  route(
    "review/advance",
    ["instructor", "reviewer"],
    z.strictObject({ id, state: z.enum(states) }),
    ok,
    async (c, b) => {
      const r = await one<Revision>(
        c.tx,
        "SELECT * FROM revision WHERE org=$1 AND id=$2 FOR UPDATE",
        c.org,
        b.id,
      );
      const draft = r.state === "draft";
      if (
        draft
          ? c.role !== "instructor" || r.actor !== c.actor
          : c.role !== "reviewer" || r.actor === c.actor
      )
        fail();
      if (r.state !== b.state || r.state === "retired") fail(409);
      const next = states[states.indexOf(b.state) + 1];
      if (next === "published" && r.previous && approved(c.org, r))
        await c.tx.query(
          "UPDATE revision SET state='retired' WHERE id=$1 AND org=$2 AND state='published'",
          [r.previous, c.org],
        );
      await c.tx.query(
        "UPDATE revision SET state=$1,reviewer=CASE WHEN $1='approved' THEN $2 ELSE reviewer END,reviewed=CASE WHEN $1='approved' THEN now() ELSE reviewed END WHERE id=$3",
        [next, c.actor, b.id],
      );
      c.entity = b.id;
      c.reason = next;
      return { ok: true as const };
    },
    true,
  );
}
