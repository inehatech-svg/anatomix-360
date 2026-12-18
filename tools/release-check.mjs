import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
function files(root) {
  return readdirSync(root, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(root, e.name)) : [join(root, e.name)],
  );
}
const secrets = [".local/test/accounts.json", ".local/lab/accounts.json"]
  .filter(existsSync)
  .flatMap((f) => Object.values(JSON.parse(readFileSync(f, "utf8"))));
const paths = ["apps", "packages", "tools", "tests", "dist", "docs"]
  .flatMap(files)
  .filter((s) => !s.endsWith("release-check.mjs"));
for (const file of paths) {
  const bytes = readFileSync(file);
  if (
    secrets.some((pass) => bytes.includes(pass)) ||
    bytes.includes("BEGIN PRIVATE KEY")
  )
    throw Error("Credential pattern detected in " + file);
  if (
    file.startsWith("dist") &&
    /localStorage|accounts\.json|LAB_BACKUP_KEY_HEX|ASSET_REVIEW_PUBLIC_KEY|CONTENT_REVIEW_PUBLIC_KEY/.test(
      bytes.toString(),
    )
  )
    throw Error("Disallowed client reference in " + file);
}
console.log(
  "Checked",
  paths.length,
  "files for known local account credentials and private key marker. Checked browser output for forbidden configuration references.",
);
const spec = readFileSync("ANATOMIX_360_MASTER_BUILD_SPEC.md", "utf8"),
  tracker = readFileSync("docs/requirement-tracker.md", "utf8");
const ids = [...new Set(spec.match(/\b[A-Z]+-\d{2,3}\b/g))].filter(
  (id) => id !== "ICD-11",
);
const lines = tracker.split("\n");
for (const id of ids)
  if (lines.filter((line) => line.startsWith(id + " | ")).length !== 1)
    throw Error("Missing or duplicate " + id);
console.log(
  "Unique numbered master IDs including acceptance cases",
  ids.length,
);
console.log(
  "Live care, clinical rules, AI, HMS, device integrations and release authorization remain blocked.",
);
