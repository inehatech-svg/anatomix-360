import { existsSync, readFileSync, statSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { intake, hraIntake } from "../../packages/intake.ts";
import { empty } from "../../packages/core.ts";
import { budget, checkGeometry } from "../../tools/glb.ts";
import { digest, fail } from "./db.ts";
import type { Router } from "./router.ts";

const folder = ".local/anatomy/quarantine/";
export function stageCatalog() {
  const file = folder + "intake.json";
  if (!existsSync(file)) return null;
  if (statSync(file).size > 4000000) fail(503);
  const report = intake.parse(JSON.parse(readFileSync(file, "utf8")));
  const pinned = JSON.parse(
    readFileSync("tools/bp3d-pins.json", "utf8"),
  ) as Record<string, string>;
  if (
    !Object.entries(pinned).every(
      ([f, hash]) => report.sourceHashes[f] === hash,
    ) ||
    !pinned["isa_BP3D_4.0_obj_99.zip"]
  )
    fail(503);
  return report;
}
export function stageHra() {
  const file = folder + "hra.json";
  if (!existsSync(file)) return null;
  if (statSync(file).size > 4000000) fail(503);
  const bytes = readFileSync(file);
  const pins = JSON.parse(readFileSync("tools/hra-pins.json", "utf8"));
  if (digest(bytes) !== pins.reportSha256) fail(503);
  const report = hraIntake.parse(JSON.parse(bytes.toString("utf8")));
  if (
    report.commit !== pins.commit ||
    Object.keys(report.sourceHashes).length !==
      Object.keys(pins.hashes).length ||
    !Object.entries(report.sourceHashes).every(
      ([key, hash]) => pins.hashes[key] === hash,
    ) ||
    !report.batches.every(
      (b) =>
        pins.packages[b.package]?.version === b.version &&
        pins.packages[b.package]?.doi === b.doi,
    )
  )
    fail(503);
  return report;
}
export function reviewAssets(router: Router) {
  const { route } = router;
  route("review/geometry", ["reviewer"], empty, intake.nullable(), (c) => {
    if (c.org !== "lab") fail();
    return stageCatalog();
  });
  route("review/hra", ["reviewer"], empty, hraIntake.nullable(), (c) => {
    if (c.org !== "lab") fail();
    return stageHra();
  });
  files(router, "geometry", stageCatalog);
  files(router, "hra", stageHra);
}
function files(
  { app, auth, database, openapi }: Router,
  source: "geometry" | "hra",
  catalog: typeof stageCatalog | typeof stageHra,
) {
  const base = "/api/v1/review/" + source;
  const path = base + "/{hash}";
  openapi.paths[path] = {
    get: {
      parameters: [
        {
          name: "hash",
          in: "path",
          required: true,
          schema: { type: "string", pattern: "^[a-f0-9]{64}$" },
        },
      ],
      responses: {
        200: {
          description: "Unreviewed technical inspection only",
          content: {
            "model/gltf-binary": {
              schema: { type: "string", format: "binary" },
            },
          },
        },
        default: { description: "Unavailable" },
      },
    },
  };
  app.get(base + "/:hash", async (req, res) => {
    const user = await database.transaction((tx) =>
      auth(tx, req.cookies.sid || ""),
    );
    if (user.role !== "reviewer" || user.org !== "lab") fail();
    const { hash } = req.params as { hash: string };
    const pkg = catalog()?.batches.find((b) => b.sha256 === hash);
    if (!pkg) fail();
    const filename = folder + pkg.sha256 + ".glb";
    if (pkg.bytes > budget || (await stat(filename)).size !== pkg.bytes)
      fail(503);
    const data = await readFile(filename);
    checkGeometry(pkg, data);
    await database.query(
      "INSERT INTO audit(org,actor,role,action,entity,outcome,correlation) VALUES ($1,$2,$3,$6,$4,'ok',$5)",
      [
        user.org,
        user.actor,
        user.role,
        hash,
        req.id,
        "review/" + source + "/file",
      ],
    );
    return res.type("model/gltf-binary").send(data);
  });
}
