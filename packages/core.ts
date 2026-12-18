import { z } from "zod";
export const str = z.string().trim().min(1).max(2000),
  id = z.uuid(),
  name = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),
  date = z.iso.datetime({ offset: true }),
  version = z.int().positive(),
  empty = z.strictObject({});
export const roles = [
  "student",
  "instructor",
  "doctor",
  "nurse",
  "admin",
  "reviewer",
  "auditor",
  "reception",
  "platform",
] as const;
export const role = z.enum(roles);
export type Role = z.infer<typeof role>;
export const identity = z.strictObject({
  org: name,
  actor: name,
  role,
  roles: z.array(role),
  resetRequired: z.boolean(),
  clinical: z.literal(false),
});
export type Identity = z.infer<typeof identity>;
export const readers: Role[] = [
  "student",
  "instructor",
  "doctor",
  "nurse",
  "reviewer",
];
export const staff: Role[] = ["doctor", "nurse"];
export const signup = z.strictObject({
  org: name,
  actor: name,
  password: z.string().min(12).max(128),
  role: role.optional(),
});
export const auditRow = z.object({
  id,
  at: z.coerce.date(),
  actor: z.string(),
  role: z.string(),
  action: str,
  entity: z.string().nullable(),
  outcome: str,
  reason: z.string().nullable(),
  correlation: id,
});
export const ok = z.object({ ok: z.literal(true) });
