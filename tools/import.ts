import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  statSync,
  existsSync,
  readdirSync,
} from "node:fs";
import { verify } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { budget, validate } from "./glb.ts";
import { manifest, type Dataset } from "../packages/atlas.ts";
import { z } from "zod";
export const root = "assets/private";
export function inspect(folder: string) {
  const key = process.env.ASSET_REVIEW_PUBLIC_KEY;
  if (!key) throw Error("Approval key unavailable");
  const file = (name: string, limit: number) => {
    const f = resolve(folder, name);
    if (!(statSync(f).size <= limit)) throw Error("File exceeds budget");
    return readFileSync(f);
  };
  const metadata = file("manifest.json", 4000000),
    sig = file("review.sig", 8192);
  if (!verify(null, metadata, readFileSync(key), sig))
    throw Error("Missing or invalid independent review signature");
  const bytes = file("model.glb", budget),
    data = validate(JSON.parse(metadata.toString()), bytes);
  return { metadata, sig, bytes, data };
}
export function inventory() {
  const datasets: Dataset[] = [],
    rejected: string[] = [];
  for (const folder of existsSync(root) ? readdirSync(root) : []) {
    try {
      const { data } = inspect(resolve(root, folder));
      if (data.sha256 !== folder) throw Error();
      datasets.push(data);
    } catch {
      rejected.push("Rejected package " + (rejected.length + 1));
    }
  }
  return { datasets, rejected };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  mkdirSync("assets/manifests", { recursive: true });
  writeFileSync(
    "assets/manifests/schema.json",
    JSON.stringify(z.toJSONSchema(manifest), null, 2),
  );
  if (process.argv[2]) {
    const { metadata, sig, bytes, data } = inspect(process.argv[2]);
    mkdirSync(root, { recursive: true });
    const target = resolve(root, data.sha256);
    mkdirSync(target);
    for (const [name, buf] of Object.entries({
      "manifest.json": metadata,
      "review.sig": sig,
      "model.glb": bytes,
    }))
      writeFileSync(resolve(target, name), buf, { flag: "wx" });
  }
  const state = inventory();
  console.log(
    "Installed",
    state.datasets.length,
    "Rejected",
    state.rejected.length,
  );
  if (state.rejected.length) process.exitCode = 1;
}
