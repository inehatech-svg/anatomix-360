import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { connect } from "../apps/api/db.ts";
import { backup, restore } from "../tools/backup.ts";
test("AT-029 local encrypted restore preserves migrations, rejects tampering and clears sessions", async () => {
  const { db } = await connect(),
    key = randomBytes(32);
  await db.query(
    "INSERT INTO session VALUES ('test','lab','student','student',now())",
  );
  const count = await db.query(
    "SELECT version FROM migration ORDER BY version",
  );
  const bytes = await backup(db, key);
  await db.close();
  const restored = await restore(bytes, key);
  assert.deepEqual(
    (await restored.query("SELECT version FROM migration ORDER BY version"))
      .rows,
    count.rows,
  );
  assert.equal((await restored.query("SELECT * FROM session")).rows.length, 0);
  assert.ok((await restored.query("SELECT * FROM member")).rows.length > 0);
  await restored.close();
  bytes[30] ^= 1;
  await assert.rejects(restore(bytes, key));
});
