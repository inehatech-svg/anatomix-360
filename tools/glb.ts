import { z } from "zod";
import { name } from "../packages/core.ts";
import { manifest } from "../packages/atlas.ts";
import { digest } from "../apps/api/db.ts";
const index = z.int().nonnegative(),
  positive = z.int().positive();
const graph = z.strictObject({
  asset: z.strictObject({
    version: z.literal("2.0"),
    generator: z.string().optional(),
    copyright: z.string().optional(),
  }),
  scene: z.literal(0),
  scenes: z
    .array(z.strictObject({ nodes: z.array(index), name: name.optional() }))
    .length(1),
  nodes: z.array(z.strictObject({ name, mesh: index })),
  meshes: z.array(
    z.strictObject({
      name: name.optional(),
      primitives: z
        .array(
          z.strictObject({
            mode: z.literal(4).optional(),
            attributes: z.strictObject({ POSITION: index, NORMAL: index }),
            indices: index,
            material: index.optional(),
          }),
        )
        .length(1),
    }),
  ),
  buffers: z.array(z.strictObject({ byteLength: positive })).length(1),
  bufferViews: z.array(
    z.strictObject({
      buffer: z.literal(0),
      byteOffset: index.optional(),
      byteLength: positive,
      target: z.literal([34962, 34963]).optional(),
    }),
  ),
  accessors: z.array(
    z.strictObject({
      bufferView: index,
      byteOffset: index.optional(),
      componentType: index,
      count: positive,
      type: z.enum(["VEC3", "SCALAR"]),
      min: z.array(z.number()).optional(),
      max: z.array(z.number()).optional(),
    }),
  ),
  materials: z
    .array(
      z.strictObject({
        name: name.optional(),
        pbrMetallicRoughness: z.strictObject({
          baseColorFactor: z.array(z.number().min(0).max(1)).length(4),
          roughnessFactor: z.number().optional(),
          metallicFactor: z.number().optional(),
        }),
      }),
    )
    .optional(),
});
function requireValid(ok: unknown) {
  if (!ok) throw Error("Invalid mesh, geometry bounds or mapping");
}
function permutation(a: number[], len: number) {
  requireValid(
    a.length === len && new Set(a).size === len && a.every((i) => i < len),
  );
}
export const budget =
  Math.min(128, Number(process.env.ASSET_LIMIT_MB || 40)) * 1048576;
export function validate(raw: unknown, b: Buffer) {
  const d = manifest.parse(raw);
  requireValid(
    !!d.pathologyOf === !!d.condition && d.pathologyOf !== d.datasetVersion,
  );
  const layers = new Map<string, string>();
  for (const s of d.structures) {
    requireValid(!layers.has(s.layer) || layers.get(s.layer) === s.systemId);
    layers.set(s.layer, s.systemId);
  }
  const ids = new Set(d.structures.map((s) => s.id));
  for (const s of d.structures)
    requireValid(
      (!s.parentId || ids.has(s.parentId)) &&
        s.edges.every((e) => ids.has(e.target)),
    );
  checkGeometry(d, b);
  return d;
}
export function checkGeometry(
  d: { sha256: string; structures: { id: string; nodes: string[] }[] },
  b: Buffer,
) {
  requireValid(
    b.length <= budget &&
      d.sha256 === digest(b) &&
      b.toString("ascii", 0, 4) === "glTF" &&
      b.readUInt32LE(4) === 2 &&
      b.readUInt32LE(8) === b.length &&
      b.readUInt32LE(16) === 0x4e4f534a,
  );
  const end = 20 + b.readUInt32LE(12);
  requireValid(
    end % 4 === 0 &&
      end <= 4000000 &&
      b.readUInt32LE(end + 4) === 0x004e4942 &&
      end + 8 + b.readUInt32LE(end) === b.length,
  );
  const g = graph.parse(JSON.parse(b.toString("utf8", 20, end))),
    bin = b.subarray(end + 8);
  requireValid(
    bin.length >= g.buffers[0].byteLength &&
      bin.length - g.buffers[0].byteLength < 4,
  );
  const ids = new Set(d.structures.map((s) => s.id)),
    nodes = d.structures.flatMap((s) => s.nodes);
  requireValid(
    ids.size === d.structures.length &&
      new Set(nodes).size === nodes.length &&
      new Set(g.nodes.map((n) => n.name)).size === g.nodes.length &&
      nodes.length === g.nodes.length &&
      g.nodes.every((n) => nodes.includes(n.name)),
  );

  permutation(g.scenes[0].nodes, g.nodes.length);
  permutation(
    g.nodes.map((n) => n.mesh),
    g.meshes.length,
  );
  let processed = 0;
  function read(i: number, scalar = false) {
    const a = g.accessors[i],
      v = g.bufferViews[a.bufferView],
      bytes = a.componentType === 5123 ? 2 : 4,
      start = (v.byteOffset || 0) + (a.byteOffset || 0),
      count = a.count * (scalar ? 1 : 3);
    processed += count * bytes;
    requireValid(
      processed <= budget &&
        (scalar
          ? a.type === "SCALAR" && [5123, 5125].includes(a.componentType)
          : a.type === "VEC3" && a.componentType === 5126) &&
        start % bytes === 0 &&
        (a.byteOffset || 0) + count * bytes <= v.byteLength &&
        (v.byteOffset || 0) + v.byteLength <= g.buffers[0].byteLength,
    );
    return {
      count: a.count,
      get: (n: number) =>
        scalar
          ? bytes === 2
            ? bin.readUInt16LE(start + n * 2)
            : bin.readUInt32LE(start + n * 4)
          : bin.readFloatLE(start + n * 4),
    };
  }
  for (const m of g.meshes) {
    const p = m.primitives[0],
      pos = read(p.attributes.POSITION),
      norm = read(p.attributes.NORMAL),
      idx = read(p.indices, true);
    requireValid(
      norm.count === pos.count &&
        idx.count % 3 === 0 &&
        (p.material === undefined || g.materials?.[p.material]),
    );
    const min = [Infinity, Infinity, Infinity],
      max = min.map(() => -Infinity);
    for (let i = 0; i < pos.count * 3; i++) {
      const x = pos.get(i),
        j = i % 3;
      requireValid(
        Math.abs(x) <= 3 &&
          (j !== 1 || x >= -0.05) &&
          Math.abs(norm.get(i)) <= 1.001,
      );
      min[j] = Math.min(min[j], x);
      max[j] = Math.max(max[j], x);
    }
    const a = g.accessors[p.attributes.POSITION];
    requireValid(
      min.every(
        (v, i) =>
          Math.abs(v - (a.min?.[i] ?? NaN)) < 1e-5 &&
          Math.abs(max[i] - (a.max?.[i] ?? NaN)) < 1e-5,
      ) && max.some((v, i) => v > min[i]),
    );
    for (let i = 0; i < idx.count; i++) requireValid(idx.get(i) < pos.count);
  }
  return d;
}
