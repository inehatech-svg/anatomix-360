import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { PGlite } from "@electric-sql/pglite";
export async function backup(db: PGlite, key: Buffer) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.from(await (await db.dumpDataDir("gzip")).arrayBuffer());
  const ciphertext = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]);
}
export async function restore(bytes: Buffer, key: Buffer) {
  const cipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  cipher.setAuthTag(bytes.subarray(12, 28));
  const data = Buffer.concat([
    cipher.update(bytes.subarray(28)),
    cipher.final(),
  ]);
  const db = new PGlite({ loadDataDir: new Blob([new Uint8Array(data)]) });
  await db.waitReady;
  await db.query("DELETE FROM session");
  return db;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const key = Buffer.from(process.env.LAB_BACKUP_KEY_HEX || "", "hex");
  if (key.length !== 32)
    throw Error("A separate 32-byte lab backup key is required");
  if (process.argv[2] === "backup" && existsSync(".local/lab/pg/PG_VERSION")) {
    const db = new PGlite(".local/lab/pg");
    try {
      writeFileSync(
        ".local/lab-" + Date.now() + ".enc",
        await backup(db, key),
        { flag: "wx", mode: 0o600 },
      );
    } finally {
      await db.close();
    }
  } else if (process.argv[2] === "verify") {
    const restored = await restore(readFileSync(process.argv[3]), key);
    try {
      console.log(
        "Restored offline",
        (await restored.query("SELECT max(version) FROM migration")).rows,
      );
    } finally {
      await restored.close();
    }
  } else
    throw Error(
      "Use backup after shutting down the initialized lab or verify <file>",
    );
}
