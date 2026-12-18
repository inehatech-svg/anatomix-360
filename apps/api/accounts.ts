import { empty, ok, roles } from "../../packages/core.ts";
import {
  directory,
  createAccount,
  editAccount,
  changePassword,
  resetPassword,
  statusChange,
  deptChange,
  target,
  type Directory,
  type Member,
} from "../../packages/accounts.ts";
import { rows, fail, hashPassword, matches, one } from "./db.ts";
import type { Context, Router } from "./router.ts";

const done = { ok: true as const };
const managers = ["admin"] as const;
async function revoke(c: Context, username: string) {
  c.entity = username;
  await c.tx.query("DELETE FROM session WHERE org=$1 AND actor=$2", [
    c.org,
    username,
  ]);
}
type Access = Pick<Member, "department" | "roles" | "privileges">;
async function validateAccess(c: Context, b: Access) {
  if (
    new Set(b.roles).size !== b.roles.length ||
    new Set(b.privileges).size !== b.privileges.length ||
    b.privileges.some((p) => !b.roles.includes(p))
  )
    fail(400);
  if (
    b.department &&
    !(
      await rows(
        c.tx,
        "SELECT 1 FROM department WHERE org=$1 AND id=$2 FOR KEY SHARE",
        c.org,
        b.department,
      )
    ).length
  )
    fail(409);
}
async function lock(c: Context, b: Pick<Member, "username" | "version">) {
  c.entity = b.username;
  const old = await one<
    Access & { version: number; enabled: boolean; hash: string }
  >(
    c.tx,
    "SELECT roles,privileges,department,version,enabled,hash FROM member WHERE org=$1 AND username=$2 FOR UPDATE",
    c.org,
    b.username,
  );
  if (old.version !== b.version) fail(409);
  return old;
}
function describe(b: Access) {
  return (
    b.roles.join(",") +
    " / signing " +
    (b.privileges.join(",") || "none") +
    " / department " +
    (b.department || "none")
  );
}
async function password(
  c: Context,
  username: string,
  value: string,
  temporary: boolean,
) {
  await c.tx.query(
    "UPDATE member SET hash=$3,reset_required=$4,version=version+1 WHERE org=$1 AND username=$2",
    [c.org, username, hashPassword(value), temporary],
  );
  await revoke(c, username);
  return done;
}

export function administration({ route }: Router) {
  route(
    "account/password",
    roles,
    changePassword,
    ok,
    async (c, b) => {
      const old = await one<{ hash: string }>(
        c.tx,
        "SELECT hash FROM member WHERE org=$1 AND username=$2 FOR UPDATE",
        c.org,
        c.actor,
      );
      if (!matches(b.current, old.hash)) fail();
      if (b.current === b.password) fail(400);
      return password(c, c.actor, b.password, false);
    },
    true,
  );
  route("admin/directory", managers, empty, directory, async (c) => ({
    members: await rows<Member>(
      c.tx,
      'SELECT username,display_name AS "displayName",roles,privileges,enabled,department,version,reset_required AS "resetRequired" FROM member WHERE org=$1 ORDER BY lower(username),username',
      c.org,
    ),
    departments: await rows<Directory["departments"][number]>(
      c.tx,
      "SELECT id,title,version FROM department WHERE org=$1 ORDER BY lower(title)",
      c.org,
    ),
  }));
  route(
    "admin/accounts/create",
    managers,
    createAccount,
    ok,
    async (c, b) => {
      await validateAccess(c, b);
      const created = await rows(
        c.tx,
        "INSERT INTO member(org,username,hash,roles,privileges,display_name,department,reset_required) VALUES ($1,$2,$3,$4,$5,$6,$7,true) ON CONFLICT DO NOTHING RETURNING username",
        c.org,
        b.username,
        hashPassword(b.password),
        b.roles,
        b.privileges,
        b.displayName,
        b.department,
      );
      if (!created.length) fail(409);
      c.entity = b.username;
      c.reason = describe(b);
      return done;
    },
    true,
  );
  route(
    "admin/accounts/edit",
    managers,
    editAccount,
    ok,
    async (c, b) => {
      const old = await lock(c, b);
      await validateAccess(c, b);
      const changed =
        old.roles.join() !== b.roles.join() ||
        old.privileges.join() !== b.privileges.join();
      if (changed && c.actor === b.username) fail();
      await c.tx.query(
        "UPDATE member SET display_name=$3,department=$4,roles=$5,privileges=$6,version=version+1 WHERE org=$1 AND username=$2",
        [c.org, b.username, b.displayName, b.department, b.roles, b.privileges],
      );
      if (changed) await revoke(c, b.username);
      c.reason = describe(old) + " → " + describe(b);
      return done;
    },
    true,
  );
  route(
    "admin/accounts/status",
    managers,
    statusChange,
    ok,
    async (c, b) => {
      if (b.username === c.actor) fail();
      const old = await lock(c, b);
      if (old.enabled === b.enabled) fail(409);
      await c.tx.query(
        "UPDATE member SET enabled=$3,version=version+1 WHERE org=$1 AND username=$2",
        [c.org, b.username, b.enabled],
      );
      await revoke(c, b.username);
      c.reason = b.enabled ? "enabled" : "disabled";
      return done;
    },
    true,
  );
  route(
    "admin/accounts/reset",
    managers,
    resetPassword,
    ok,
    async (c, b) => {
      if (b.username === c.actor) fail();
      const old = await lock(c, b);
      if (matches(b.password, old.hash)) fail(400);
      return password(c, b.username, b.password, true);
    },
    true,
  );
  route(
    "admin/accounts/revoke",
    managers,
    target,
    ok,
    async (c, b) => {
      if (b.username === c.actor) fail();
      await lock(c, b);
      await revoke(c, b.username);
      return done;
    },
    true,
  );
  route(
    "admin/departments",
    managers,
    deptChange,
    ok,
    async (c, b) => {
      c.reason = b.action;
      if (b.action === "create") {
        const [created] = await rows<{ id: string }>(
          c.tx,
          "INSERT INTO department(org,title) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING id",
          c.org,
          b.title,
        );
        if (!created) fail(409);
        c.entity = created.id;
      } else {
        c.entity = b.id;
        const result =
          b.action === "rename"
            ? await rows(
                c.tx,
                "UPDATE department SET title=$4, version=version+1 WHERE org=$1 AND id=$2 AND version=$3 AND NOT EXISTS (SELECT 1 FROM department WHERE org=$1 AND id<>$2 AND lower(title)=lower($4)) RETURNING id",
                c.org,
                b.id,
                b.version,
                b.title,
              )
            : await rows(
                c.tx,
                "DELETE FROM department WHERE org=$1 AND id=$2 AND version=$3 AND NOT EXISTS (SELECT 1 FROM member WHERE org=$1 AND department=$2) RETURNING id",
                c.org,
                b.id,
                b.version,
              );
        if (!result.length) fail(409);
      }
      return done;
    },
    true,
  );
}
