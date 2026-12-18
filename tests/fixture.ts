import { digest } from "../apps/api/db.ts";
// Nonclinical test triangle. Never written to the package store.
export function fixture() {
  const json = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: "fixture", mesh: 0 }],
    meshes: [
      { primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2 }] },
    ],
    buffers: [{ byteLength: 78 }],
    bufferViews: [
      { buffer: 0, byteLength: 36 },
      { buffer: 0, byteOffset: 36, byteLength: 36 },
      { buffer: 0, byteOffset: 72, byteLength: 6 },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: "VEC3",
        min: [0, 0, 0],
        max: [1, 1, 0],
      },
      { bufferView: 1, componentType: 5126, count: 3, type: "VEC3" },
      { bufferView: 2, componentType: 5123, count: 3, type: "SCALAR" },
    ],
  };
  const s = JSON.stringify(json),
    j = Buffer.from(s.padEnd(Math.ceil(s.length / 4) * 4)),
    b = Buffer.alloc(j.length + 108);
  [0x46546c67, 2, b.length, j.length, 0x4e4f534a].forEach((n, i) =>
    b.writeUInt32LE(n, i * 4),
  );
  j.copy(b, 20);
  b.writeUInt32LE(80, 20 + j.length);
  b.writeUInt32LE(0x004e4942, 24 + j.length);
  [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1].forEach((n, i) =>
    b.writeFloatLE(n, b.length - 80 + i * 4),
  );
  b.writeUInt16LE(1, b.length - 6);
  b.writeUInt16LE(2, b.length - 4);
  const data = {
    org: "lab",
    datasetVersion: "nonclinical",
    source: "test",
    sourceVersion: "test",
    grant: "test",
    attribution: "test",
    redistribution: "none",
    commercialUse: "none",
    allowedDeployment: "local-education",
    variant: "adult_male_reference",
    sha256: digest(b),
    lod: 0,
    units: "m",
    frame: "feet-centre +X-left +Y-superior +Z-anterior",
    reviewer: "test-only",
    reviewDate: new Date().toISOString(),
    alignmentApproved: true,
    structures: [
      {
        id: "test",
        revision: 1,
        canonicalName: "Triangle",
        localizedNames: { en: "Triangle", ur: "test" },
        synonyms: ["polygon"],
        systemId: "test",
        layer: "a",
        depth: 0,
        regionIds: ["test"],
        laterality: "unknown",
        terminologyMappings: [],
        nodes: ["fixture"],
        edges: [],
        geometryReview: "approved",
      },
    ],
  };
  return { data, b };
}
