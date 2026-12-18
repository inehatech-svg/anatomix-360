import test from "node:test";
import assert from "node:assert/strict";
import { boot } from "./helpers.ts";
import { stageHra } from "../apps/api/intake.ts";
test("AT-001 role sessions, audit denial and revocation", async (t) => {
  const a = await boot();
  t.after(a.close);
  assert.equal((await a.send("me")).statusCode, 401);
  assert.equal((await a.send("review/hra")).statusCode, 401);
  for (const r of ["doctor", "nurse", "student", "admin"]) {
    const call = await a.login(r);
    assert.equal((await call("me")).json().role, r);
    assert.equal((await call("audit")).statusCode, 403);
    await call("logout");
    assert.equal((await call("me")).statusCode, 401);
  }
  assert.equal(
    (await (await a.login("doctor", "lab", "instructor"))("me")).json().role,
    "instructor",
  );
  assert.ok((await (await a.login("auditor"))("audit")).json().length >= 5);
  await assert.rejects(a.db.query("DELETE FROM audit"));
});
test("HRA files and reports are gated even without local source files", async (t) => {
  const a = await boot();
  t.after(a.close);
  const headers = { host: "127.0.0.1:4173", "x-anatomix": "1" };
  const url = "/api/v1/review/hra";
  const hash = stageHra()?.batches[0].sha256 ?? "a".repeat(64);
  for (const actor of [
    "student",
    "instructor",
    "doctor",
    "nurse",
    "admin",
    "auditor",
    "platform",
    "reception",
  ]) {
    const login = await a.app.inject({
      method: "POST",
      url: "/api/v1/login",
      headers,
      payload: { actor, org: "lab", password: a.passwords["lab/" + actor] },
    });
    assert.equal(login.statusCode, 200);
    const auth = { ...headers, cookie: "sid=" + login.cookies[0].value };
    assert.equal(
      (await a.app.inject({ method: "POST", url, headers: auth, payload: {} }))
        .statusCode,
      403,
    );
    assert.equal(
      (
        await a.app.inject({
          method: "GET",
          url: url + "/" + hash,
          headers: auth,
        })
      ).statusCode,
      403,
    );
  }
});
