import test from "node:test";
import assert from "node:assert/strict";
import { connect } from "../apps/api/db.ts";
import { boot } from "./helpers.ts";
test("production and attempted clinical activation cannot start this build", async () => {
  const old = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = "production";
    await assert.rejects(connect());
    process.env.NODE_ENV = "development";
    process.env.CLINICAL_ENABLED = "true";
    await assert.rejects(connect());
  } finally {
    delete process.env.CLINICAL_ENABLED;
    if (old) process.env.NODE_ENV = old;
    else delete process.env.NODE_ENV;
  }
});
test("cross-origin writes, external Host, fake authorization and simulation crossover rejected", async (t) => {
  const a = await boot();
  t.after(a.close);
  for (const headers of [
    { host: "bad.test" },
    { host: "localhost:4173", origin: "https://outside.example" },
  ]) {
    const r = await a.app.inject({ url: "/api/v1/me", headers });
    assert.equal(r.statusCode, 403);
  }
  const doc = await a.login("doctor"),
    student = await a.login("student");
  assert.equal(
    (await student("encounters/events", { payload: { type: "sign" } }))
      .statusCode,
    403,
  );
  assert.equal(
    (
      await doc("patients", {
        demographics: { displayName: "test", fictional: false },
      })
    ).statusCode,
    400,
  );
  assert.equal(
    (
      await doc("encounters/events", {
        id: crypto.randomUUID(),
        version: 1,
        payload: {
          type: "sign",
          confirmed: false,
          diagnosis: "test",
          management: "test",
        },
      })
    ).statusCode,
    400,
  );
  await a.db.query("UPDATE session SET expires=now()-interval '1 minute'");
  assert.equal((await doc("me")).statusCode, 401);
});
