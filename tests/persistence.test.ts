import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync } from "node:fs";
import { connect, hashPassword, matches } from "../apps/api/db.ts";
import { randomBytes } from "node:crypto";
test("AT-014 PostgreSQL rows persist through close and reopen without duplicate migrations", async () => {
  mkdirSync(".local", { recursive: true });
  const home = mkdtempSync(".local/reopen-");
  const first = await connect(home);
  const newPassword = randomBytes(18).toString("hex");
  await first.db.query(
    "UPDATE member SET hash=$1, version=2 WHERE org='lab' AND username='admin'",
    [hashPassword(newPassword)],
  );
  const result = await first.db.query<{ id: string }>(
    "INSERT INTO patient (org,author,demographics) VALUES ('lab','doctor',$1) RETURNING id",
    [{ fictional: true, displayName: "Restart test" }],
  );
  await first.db.close();
  const second = await connect(home);
  try {
    assert.deepEqual(
      (await second.db.query("SELECT id FROM patient")).rows,
      result.rows,
    );
    assert.equal(second.passwords["lab/doctor"], first.passwords["lab/doctor"]);
    const admin = (
      await second.db.query<{ hash: string; version: number }>(
        "SELECT hash,version FROM member WHERE org='lab' AND username='admin'",
      )
    ).rows[0];
    assert.equal(admin.version, 2);
    assert.equal(matches(newPassword, admin.hash), true);
    assert.equal(matches(first.passwords["lab/admin"], admin.hash), false);
    assert.equal(
      (await second.db.query("SELECT version FROM migration")).rows.length,
      7,
    );
  } finally {
    await second.db.close();
  }
});
