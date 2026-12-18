import { z } from "zod";
import { str, version, name } from "./core.ts";
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const candidate = z.strictObject({
  id: z.string().regex(/^FMA\d+$/),
  canonicalName: str,
  representation: z.string().regex(/^BP\d+$/),
  laterality: z.enum(["left", "right", "unknown"]),
  nodes: z.array(z.string().regex(/^FJ\d+M?$/)).min(1),
  mapping: z.array(z.enum(["header", "element table"])),
  triangles: version,
});
export const batch = z.strictObject({
  layer: name,
  sha256: hash,
  bytes: version,
  structures: z.array(candidate).min(1).max(3000),
});
const common = z.strictObject({
  status: z.literal("unreviewed"),
  sourceHashes: z.record(str, hash),
  credit: str,
  license: z.literal("https://creativecommons.org/licenses/by/4.0/"),
  changes: str,
  sourceFiles: version,
  rejected: z.array(z.tuple([str, str])),
});
const hraNode = z.string().regex(/^VH_F_[a-zA-Z0-9_]{1,59}$/);
const hraCandidate = candidate
  .extend({
    id: hraNode,
    representation: z.string().regex(/^(UBERON|FMA):\d+$/),
    embeddedId: z
      .string()
      .regex(/^FMA:\d+$/)
      .optional(),
    nodes: z.array(hraNode).length(1),
    mapping: z.array(z.literal("crosswalk")).length(1),
  })
  .refine((s) => s.id === s.nodes[0]);
const hraBatch = batch.extend({
  package: name,
  version: z.string().regex(/^v\d+\.\d+$/),
  doi: z.string().regex(/^https:\/\/doi\.org\/10\.48539\/HBM\d+\.[A-Z]+\.\d+$/),
  structures: z.array(hraCandidate).min(1).max(3000),
});
export type Batch = z.infer<typeof batch> | z.infer<typeof hraBatch>;
function uniqueMappings(r: { batches: Batch[] }) {
  const ids = new Set<string>(),
    nodes = new Set<string>();
  for (const b of r.batches)
    for (const s of b.structures) {
      if (ids.has(s.id) || s.mapping.length !== s.nodes.length) return false;
      ids.add(s.id);
      for (const n of s.nodes) {
        if (nodes.has(n)) return false;
        nodes.add(n);
      }
    }
  return true;
}
export const intake = common
  .extend({
    archive: z.literal(
      "https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/isa_BP3D_4.0_obj_99.zip",
    ),
    missingElements: z.array(str),
    batches: z.array(batch).min(1).max(100),
  })
  .refine(uniqueMappings);
export const hraIntake = common
  .extend({
    archive: z.literal("https://github.com/hubmapconsortium/hra-kg"),
    commit: z.string().regex(/^[a-f0-9]{40}$/),
    sourceMeshes: version,
    batches: z.array(hraBatch).min(1).max(100),
  })
  .refine(uniqueMappings)
  .refine(
    (r) =>
      r.sourceFiles === r.batches.length &&
      new Set(r.batches.map((b) => b.package)).size === r.sourceFiles &&
      r.sourceMeshes ===
        r.rejected.length +
          r.batches.reduce((n, b) => n + b.structures.length, 0),
  );
export type Intake = z.infer<typeof intake> | z.infer<typeof hraIntake>;
