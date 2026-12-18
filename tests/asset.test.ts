import test from "node:test";
import assert from "node:assert/strict";
import { validate } from "../tools/glb.ts";
import { digest } from "../apps/api/db.ts";
import { change, initial, search } from "../packages/atlas.ts";
import { fixture } from "./fixture.ts";
import { hraIntake } from "../packages/intake.ts";
import { readFileSync } from "node:fs";
test("AT-008 nonclinical GLB mapping, missing license, duplicate ID, checksum, bounds", () => {
  const { data, b } = fixture();
  const d = validate(data, b);
  assert.equal(search(d, "Polygon")[0].id, "test");
  const v = change(initial(d), { hidden: ["test"], clipping: "axial" });
  assert.deepEqual(v.history[0].hidden, []);
  for (const bad of [
    { grant: "" },
    { sha256: "f".repeat(64) },
    { units: "cm" },
    { structures: data.structures.concat(data.structures) },
  ])
    assert.throws(() => validate({ ...data, ...bad }, b));
  b.writeUInt16LE(4, b.length - 4);
  assert.throws(() => validate({ ...data, sha256: digest(b) }, b));
});
test("Technical HRA schema rejects duplicate and unmapped nodes, changes to review status and untrusted links", () => {
  // Metadata-only synthetic fixture. Never included in either registry.
  const node = {
    id: "VH_F_fixture",
    nodes: ["VH_F_fixture"],
    canonicalName: "Test only",
    laterality: "unknown",
    mapping: ["crosswalk"],
    representation: "FMA:0",
    triangles: 1,
  };
  const pins = JSON.parse(readFileSync("tools/hra-pins.json", "utf8"));
  const batch = {
    layer: "Test",
    package: "test",
    version: "v1.0",
    doi: pins.packages["pelvis-female"].doi,
    bytes: 1,
    sha256: "a".repeat(64),
    structures: [node],
  };
  const report = {
    archive: "https://github.com/hubmapconsortium/hra-kg",
    commit: "a".repeat(40),
    credit: "Test only",
    license: "https://creativecommons.org/licenses/by/4.0/",
    changes: "Test only",
    status: "unreviewed",
    sourceHashes: { test: "a".repeat(64) },
    sourceFiles: 1,
    sourceMeshes: 1,
    rejected: [],
    batches: [batch],
  };
  assert.ok(hraIntake.safeParse(report).success);
  for (const bad of [
    { status: "approved" },
    { license: "" },
    { sourceMeshes: 2 },
    { batches: [{ ...batch, doi: "https://example.com" }] },
    {
      batches: [{ ...batch, structures: [{ ...node, nodes: ["VH_F_other"] }] }],
    },
    { sourceMeshes: 2, batches: [{ ...batch, structures: [node, node] }] },
  ])
    assert.equal(hraIntake.safeParse({ ...report, ...bad }).success, false);
});
