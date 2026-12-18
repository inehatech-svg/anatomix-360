import { verify } from "node:crypto";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { id, str, date, name } from "../../packages/core.ts";
import { record, type Revision } from "../../packages/knowledge.ts";
import { digest } from "./db.ts";
const approval = z.strictObject({
  org: name,
  id,
  digest: z.string().regex(/^[0-9a-f]{64}$/),
  scope: z.literal("local-education"),
  reviewer: str,
  reviewed: date,
  expires: date,
});
export const fingerprint = (r: Revision) =>
  digest(JSON.stringify(record.parse(r.record)));
export function approved(org: string, r: Revision) {
  const key = process.env.CONTENT_REVIEW_PUBLIC_KEY;
  if (!key || !r.reviewer || !r.reviewed) return;
  try {
    const file = "assets/private-content/" + r.id;
    const doc = readFileSync(file + ".json");
    if (!verify(null, doc, readFileSync(key), readFileSync(file + ".sig")))
      return;
    const result = approval.parse(JSON.parse(doc.toString()));
    if (
      result.org !== org ||
      result.id !== r.id ||
      result.digest !== fingerprint(r) ||
      Date.parse(result.expires) <= Date.now() ||
      Date.parse(result.reviewed) > Date.now()
    )
      return;
    return result;
  } catch {
    return;
  }
}
