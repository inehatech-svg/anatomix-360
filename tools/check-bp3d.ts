import { readFileSync } from "node:fs";
import { stageCatalog, stageHra } from "../apps/api/intake.ts";
import { checkGeometry } from "./glb.ts";
const report = process.argv.includes("--hra") ? stageHra() : stageCatalog();
if (!report)
  throw Error(
    "No unreviewed packages. Run the offline preparation step first.",
  );
const stats: Record<
  string,
  { selections: number; meshes: number; triangles: number; bytes: number }
> = {};
for (const b of report.batches) {
  const binary = readFileSync(".local/anatomy/quarantine/" + b.sha256 + ".glb");
  checkGeometry(b, binary);
  for (const key of [b.layer, "Total"]) {
    const r = (stats[key] ??= {
      selections: 0,
      meshes: 0,
      triangles: 0,
      bytes: 0,
    });
    r.selections += b.structures.length;
    r.bytes += binary.length;
    for (const s of b.structures) {
      r.meshes += s.nodes.length;
      r.triangles += s.triangles;
    }
  }
}
console.table(stats);
console.log(
  "Unreviewed. Excluded items",
  report.rejected.length,
  "missingElements" in report
    ? "Missing elements " + report.missingElements.length
    : "Distinct crosswalk codes " +
        new Set(
          report.batches.flatMap((b) =>
            b.structures.map((s) => s.representation),
          ),
        ).size,
);
