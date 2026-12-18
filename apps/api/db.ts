import { PGlite, type Transaction } from "@electric-sql/pglite";
import {
  readFileSync,
  readdirSync,
  mkdirSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import {
  randomBytes,
  createHash,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
export const hex = () => randomBytes(32).toString("hex");
export const digest = (s: string | Buffer) =>
  createHash("sha256").update(s).digest("hex");
export const rows = async <T>(
  db: Transaction,
  sql: string,
  ...args: unknown[]
) => (await db.query<T>(sql, args)).rows;
export function fail(status = 403): never {
  throw Object.assign(Error("Rejected"), { statusCode: status });
}
export async function one<T>(db: Transaction, sql: string, ...args: unknown[]) {
  return (await rows<T>(db, sql, ...args))[0] ?? fail();
}
export function hashPassword(pass: string) {
  const salt = hex();
  return salt + "." + scryptSync(pass, salt, 32).toString("hex");
}
export function matches(pass: string, hash: string) {
  const [salt, key] = hash.split(".");
  return timingSafeEqual(scryptSync(pass, salt, 32), Buffer.from(key, "hex"));
}
export const accounts = {
  student: ["student"],
  student2: ["student"],
  instructor: ["instructor"],
  reviewer: ["reviewer"],
  nurse: ["nurse"],
  doctor: ["doctor", "instructor"],
  doctor2: ["doctor"],
  reception: ["reception"],
  admin: ["admin"],
  auditor: ["auditor"],
  platform: ["platform"],
};
export async function connect(home?: string) {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.CLINICAL_ENABLED === "true"
  )
    throw Error("Local synthetic development only");
  if (home) mkdirSync(home, { recursive: true });
  const db = new PGlite(home ? home + "/pg" : "memory://");
  await db.waitReady;
  const path = "apps/api/migrations/";
  await db.transaction(async (tx) => {
    await tx.exec(
      "CREATE TABLE IF NOT EXISTS migration(version integer PRIMARY KEY, installed timestamptz DEFAULT now())",
    );
    for (const name of readdirSync(path)
      .filter((x) => x.endsWith(".sql"))
      .sort()) {
      if (
        !(
          await rows(
            tx,
            "SELECT 1 FROM migration WHERE version=$1",
            parseInt(name),
          )
        ).length
      )
        await tx.exec(readFileSync(path + name, "utf8"));
    }
  });
  const file = home + "/accounts.json";
  let passwords: Record<string, string> = {};
  if (!home || !existsSync(file)) {
    await db.transaction(async (tx) => {
      if ((await rows(tx, "SELECT 1 FROM member LIMIT 1")).length)
        throw Error("Account file missing. Restore local credentials.");
      for (const org of ["lab", "other"]) {
        await tx.query("INSERT INTO institution VALUES ($1)", [org]);
        for (const [user, roles] of Object.entries(accounts)) {
          if (org === "other" && user !== "doctor") continue;
          const pass = randomBytes(15).toString("base64url");
          passwords[org + "/" + user] = pass;
          await tx.query(
            "INSERT INTO member(org,username,hash,roles,privileges) VALUES ($1,$2,$3,$4,$5)",
            [
              org,
              user,
              hashPassword(pass),
              roles,
              roles.filter((r) => ["doctor", "nurse"].includes(r)),
            ],
          );
        }
      }
    });
    if (home)
      writeFileSync(file, JSON.stringify(passwords, null, 2), {
        mode: 0o600,
        flag: "wx",
      });
  } else passwords = JSON.parse(readFileSync(file, "utf8"));
  return { db, passwords };
}
