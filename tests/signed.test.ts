import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fixture } from "./fixture.ts";
import { inspect, inventory } from "../tools/import.ts";
import { approved, fingerprint } from "../apps/api/approval.ts";
import { type Revision } from "../packages/knowledge.ts";
import { initial } from "../packages/atlas.ts";
import { create } from "../apps/api/server.ts";
import { connect } from "../apps/api/db.ts";
// All test grants, identities and models live under an isolated test directory.
test("AT-008 detached grants, digest mismatch, revocation, catalog access and private bookmark restoration", async (t) => {
  const cwd = process.cwd(),
    { db, passwords } = await connect();
  mkdirSync(".local", { recursive: true });
  const base = resolve(mkdtempSync(".local/nonclinical-"));
  process.chdir(base);
  t.after(async () => {
    process.chdir(cwd);
    await db.close();
  });
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  writeFileSync("test.pub", publicKey.export({ format: "pem", type: "spki" }));
  process.env.CONTENT_REVIEW_PUBLIC_KEY = process.env.ASSET_REVIEW_PUBLIC_KEY =
    resolve("test.pub");
  const { data, b } = fixture(),
    dir = resolve("assets/private", data.sha256);
  mkdirSync(dir, { recursive: true });
  mkdirSync("assets/private-content", { recursive: true });
  const bytes = Buffer.from(JSON.stringify(data));
  writeFileSync(dir + "/manifest.json", bytes);
  writeFileSync(dir + "/model.glb", b);
  assert.equal(inventory().datasets.length, 0);
  writeFileSync(dir + "/review.sig", sign(null, bytes, privateKey));
  const d = inspect(dir).data;
  assert.equal(inventory().datasets.length, 1);
  const { app } = create(db);
  t.after(() => app.close());
  const headers = { host: "localhost:4173", "x-anatomix": "1" };
  async function login(actor: string) {
    const r = await app.inject({
      method: "POST",
      url: "/api/v1/login",
      headers,
      payload: { org: "lab", actor, password: passwords["lab/" + actor] },
    });
    return {
      ...headers,
      cookie: "sid=" + r.cookies[0].value,
      "idempotency-key": crypto.randomUUID(),
    };
  }
  const learner = await login("student"),
    other = await login("student2");
  const url = "/api/v1/anatomy/files/" + data.sha256;
  assert.deepEqual((await app.inject({ url, headers: learner })).rawPayload, b);
  assert.equal(
    (await app.inject({ url, headers: await login("admin") })).statusCode,
    403,
  );
  const view = { ...initial(d), selected: "test", opacity: { a: 0.42 } };
  const saved = await app.inject({
    url: "/api/v1/views/save",
    method: "POST",
    headers: learner,
    payload: { title: "fixture", view },
  });
  assert.equal(saved.statusCode, 200);
  const list = async (headers: typeof learner) =>
    (
      await app.inject({
        url: "/api/v1/views",
        method: "POST",
        headers,
        payload: {},
      })
    ).json();
  assert.deepEqual((await list(learner))[0].view, view);
  assert.equal((await list(other)).length, 0);
  writeFileSync(
    dir + "/manifest.json",
    Buffer.concat([bytes, Buffer.from(" ")]),
  );
  assert.equal(inventory().datasets.length, 0);
  const revision: Revision = {
    id: crypto.randomUUID(),
    previous: null,
    actor: "fixture",
    reviewer: "test",
    reviewed: new Date(),
    state: "published",
    record: {
      kind: "anatomy",
      language: "en",
      level: "student",
      title: "Test only",
      text: "No claim",
      structures: [],
      steps: [],
      limitations: "Fixture only",
      source: {
        title: "This test",
        edition: "1",
        location: "tests/signed.test.ts",
        published: "2026-12-17",
        accessed: "2026-12-17",
      },
    },
  };
  const grant = Buffer.from(
    JSON.stringify({
      org: "lab",
      id: revision.id,
      digest: fingerprint(revision),
      scope: "local-education",
      reviewer: "test-only",
      reviewed: new Date().toISOString(),
      expires: new Date(Date.now() + 60000).toISOString(),
    }),
  );
  const prefix = "assets/private-content/" + revision.id;
  writeFileSync(prefix + ".json", grant);
  writeFileSync(prefix + ".sig", sign(null, grant, privateKey));
  assert.ok(approved("lab", revision));
  assert.ok(!approved("other", revision));
  revision.record.text = "edited";
  assert.ok(!approved("lab", revision));
});
