import { z } from "zod";
import { name, role, roles, id, version, signup } from "./core.ts";
const title = z.string().trim().min(1).max(80);
export const department = z.strictObject({ id, title, version });
export const deptChange = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), title }),
  department.extend({ action: z.literal("rename") }),
  department.omit({ title: true }).extend({ action: z.literal("remove") }),
]);
const access = z.strictObject({
  username: name,
  displayName: z.string().trim().max(80),
  department: id.nullable(),
  roles: z.array(role).min(1).max(roles.length),
  privileges: z.array(z.enum(["doctor", "nurse"])).max(2),
});
export const member = access.extend({
  version,
  enabled: z.boolean(),
  resetRequired: z.boolean(),
});
export const directory = z.strictObject({
  members: z.array(member),
  departments: z.array(department),
});
export type Member = z.infer<typeof member>;
export type Directory = z.infer<typeof directory>;
const password = signup.shape.password.refine((s) => s.trim().length >= 12);
export const createAccount = access.extend({ password });
export const editAccount = access.extend({ version });
export const target = z.strictObject({ username: name, version });
export const resetPassword = target.extend({ password });
export const changePassword = z.strictObject({
  current: signup.shape.password,
  password,
});
export const statusChange = target.extend({ enabled: z.boolean() });
