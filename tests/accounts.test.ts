import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { boot } from "./helpers.ts";
import type { Directory } from "../packages/accounts.ts";
const secret = () => randomBytes(18).toString("hex");

test("Admin directory, department ownership, access edits, session revocation, audit and self-protection", async (t) => {
  const a = await boot();
  t.after(a.close);
  const admin = await a.login("admin"),
    student = await a.login("student"),
    other = await a.login("doctor", "other"),
    teacher = await a.login("instructor");
  const read = async () => (await admin("admin/directory")).json<Directory>();
  const before = await read();
  assert.equal(before.members.length, 11);
  assert.ok(!JSON.stringify(before).includes("hash"));
  for (const call of [
    student,
    other,
    await a.login("platform"),
    await a.login("doctor"),
  ]) {
    for (const path of [
      "directory",
      "accounts/create",
      "accounts/edit",
      "accounts/reset",
      "accounts/status",
      "accounts/revoke",
      "departments",
    ])
      assert.equal((await call("admin/" + path)).statusCode, 403);
  }
  const me = { username: "admin", version: 1 };
  assert.equal(
    (await admin("admin/accounts/status", { ...me, enabled: false }))
      .statusCode,
    403,
  );
  assert.equal(
    (await admin("admin/accounts/reset", { ...me, password: secret() }))
      .statusCode,
    403,
  );
  const profile = {
    displayName: "Example",
    roles: ["student"],
    privileges: [],
    department: null,
  };
  assert.equal(
    (await admin("admin/accounts/edit", { ...me, ...profile })).statusCode,
    403,
  );
  const dept = "admin/departments";
  assert.equal(
    (await admin(dept, { action: "create", title: "Training" })).statusCode,
    200,
  );
  assert.equal(
    (await admin(dept, { action: "create", title: "training" })).statusCode,
    409,
  );
  const d = (await read()).departments[0];
  const target = { username: "student", version: 1 };
  const edit = { ...profile, ...target, department: d.id };
  const [outside] = (
    await a.db.query<{ id: string }>(
      "INSERT INTO department(org,title) VALUES ('other','External') RETURNING id",
    )
  ).rows;
  assert.equal(
    (await admin("admin/accounts/edit", { ...edit, department: outside.id }))
      .statusCode,
    409,
  );
  assert.equal(
    (await admin("admin/accounts/edit", { ...edit, privileges: ["doctor"] }))
      .statusCode,
    400,
  );
  assert.equal(
    (
      await admin("admin/accounts/edit", {
        ...edit,
        roles: ["student", "student"],
      })
    ).statusCode,
    400,
  );
  assert.equal((await admin("admin/accounts/edit", edit)).statusCode, 200);
  assert.equal((await admin("admin/accounts/edit", edit)).statusCode, 409);
  assert.equal((await student("me")).statusCode, 200);
  assert.equal(
    (await admin(dept, { action: "remove", id: d.id, version: d.version }))
      .statusCode,
    409,
  );
  assert.equal(
    (await admin(dept, { ...d, action: "rename", title: "Training lab" }))
      .statusCode,
    200,
  );
  const status = "admin/accounts/status";
  assert.equal(
    (await admin(status, { ...target, version: 2, enabled: false })).statusCode,
    200,
  );
  assert.equal((await student("me")).statusCode, 401);
  await assert.rejects(a.login("student"));
  assert.ok(
    !(await teacher("roster"))
      .json()
      .some((x: { username: string }) => x.username === "student"),
  );
  assert.equal(
    (await admin(status, { ...target, version: 3, enabled: true })).statusCode,
    200,
  );
  assert.equal((await student("me")).statusCode, 401);
  const restored = await a.login("student");
  assert.equal(
    (
      await admin("admin/accounts/edit", {
        ...profile,
        ...target,
        version: 4,
        roles: ["nurse", "student"],
        privileges: ["nurse"],
      })
    ).statusCode,
    200,
  );
  assert.equal((await restored("me")).statusCode, 401);
  const nurse = await a.login("student");
  assert.equal((await nurse("me")).json().role, "nurse");
  assert.equal((await nurse("queue")).statusCode, 200);
  assert.equal(
    (await admin("admin/accounts/revoke", { ...target, version: 5 }))
      .statusCode,
    200,
  );
  assert.equal((await nurse("me")).statusCode, 401);
  assert.equal(
    (await admin(dept, { action: "remove", id: d.id, version: 2 })).statusCode,
    200,
  );
  assert.equal((await read()).departments.length, 0);
  assert.ok(
    (
      await a.db.query(
        "SELECT 1 FROM audit WHERE action='admin/accounts/edit' AND actor='admin' AND entity='student' AND outcome='ok'",
      )
    ).rows.length,
  );
});

test("Temporary passwords, reset, own change, restricted sessions, stale revisions and safe receipts", async (t) => {
  const a = await boot();
  t.after(a.close);
  const admin = await a.login("admin");
  const username = "example",
    password = secret(),
    next = secret(),
    temp = secret();
  const create = {
    username,
    password,
    displayName: "Example",
    department: null,
    roles: ["reviewer"],
    privileges: [],
  };
  const key = crypto.randomUUID(),
    path = "admin/accounts/create";
  assert.equal((await admin(path, create, key)).statusCode, 200);
  assert.equal((await admin(path, create, key)).statusCode, 200);
  assert.equal(
    (await admin(path, { ...create, password: secret() }, key)).statusCode,
    409,
  );
  assert.equal((await admin(path, create)).statusCode, 409);
  assert.equal(
    (await admin(path, { ...create, username: "other", password: "short" }))
      .statusCode,
    400,
  );
  a.passwords["lab/" + username] = password;
  const first = await a.login(username);
  assert.equal((await first("me")).json().resetRequired, true);
  assert.equal((await first("review/hra")).statusCode, 403);
  assert.equal((await first("anatomy/datasets")).statusCode, 403);
  assert.equal(
    (await first("account/password", { current: secret(), password: next }))
      .statusCode,
    403,
  );
  assert.equal(
    (await first("account/password", { current: password, password }))
      .statusCode,
    400,
  );
  assert.equal(
    (await first("account/password", { current: password, password: next }))
      .statusCode,
    200,
  );
  assert.equal((await first("me")).statusCode, 401);
  await assert.rejects(a.login(username));
  a.passwords["lab/" + username] = next;
  const active = await a.login(username);
  assert.equal((await active("me")).json().resetRequired, false);
  assert.equal((await active("anatomy/datasets")).statusCode, 200);
  const reset = { username, password: temp, version: 1 };
  assert.equal((await admin("admin/accounts/reset", reset)).statusCode, 409);
  assert.equal(
    (await admin("admin/accounts/reset", { ...reset, version: 2 })).statusCode,
    200,
  );
  assert.equal((await active("me")).statusCode, 401);
  await assert.rejects(a.login(username));
  a.passwords["lab/" + username] = temp;
  assert.equal(
    (await (await a.login(username))("me")).json().resetRequired,
    true,
  );
  const output = JSON.stringify([
    (await a.db.query("SELECT * FROM receipt")).rows,
    (await a.db.query("SELECT * FROM audit")).rows,
    (await admin("admin/directory")).json(),
  ]);
  for (const p of [password, next, temp])
    assert.equal(output.includes(p), false);
});
