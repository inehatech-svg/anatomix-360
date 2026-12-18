import { z } from "zod";
import { name, str, id } from "./core.ts";
const source = z.strictObject({
  title: str,
  edition: str,
  location: str,
  published: z.iso.date(),
  accessed: z.iso.date(),
});
export const record = z.strictObject({
  kind: z.enum(["anatomy", "physiology", "pathology"]),
  level: z.enum(["introductory", "student", "advanced"]),
  language: z.enum(["en", "ur"]),
  title: str,
  structures: z.array(name),
  dataset: name.optional(),
  text: str,
  source,
  limitations: str,
  steps: z.array(z.strictObject({ structure: name, caption: str })).max(100),
  fields: z.record(name, str).optional(),
});
export const states = [
  "draft",
  "in_review",
  "approved",
  "published",
  "retired",
] as const;
export const revision = z.object({
  id,
  actor: name,
  record,
  state: z.enum(states),
  previous: id.nullable(),
  reviewer: name.nullable(),
  reviewed: z.coerce.date().nullable(),
  fingerprint: str.optional(),
  medicalReviewer: str.optional(),
  approvedUntil: str.optional(),
});
export type Revision = z.infer<typeof revision>;
