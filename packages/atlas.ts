import { z } from "zod";
import { name, str, version, date } from "./core.ts";
export const body = z.enum(["adult_male_reference", "adult_female_reference"]);
export const xyz = z.tuple([z.number(), z.number(), z.number()]);
export const side = z.enum([
  "left",
  "right",
  "bilateral",
  "midline",
  "not_applicable",
  "unknown",
]);
export const structure = z.strictObject({
  id: name,
  revision: version,
  canonicalName: str,
  latinName: str.optional(),
  localizedNames: z.strictObject({ en: str, ur: str }),
  synonyms: z.array(str),
  systemId: name,
  layer: name,
  depth: z.int().nonnegative(),
  regionIds: z.array(name).min(1),
  laterality: side,
  parentId: name.optional(),
  terminologyMappings: z.array(
    z.strictObject({ system: str, code: str, version: str }),
  ),
  nodes: z.array(name).min(1),
  pair: name.optional(),
  edges: z.array(
    z.strictObject({
      type: z.enum([
        "part_of",
        "located_in",
        "articulates_with",
        "attaches_to",
        "supplies",
        "drains",
        "innervates",
        "branches_from",
        "connects_to",
      ]),
      target: name,
    }),
  ),
  geometryReview: z.literal("approved"),
});
export const manifest = z.strictObject({
  datasetVersion: name,
  pathologyOf: name.optional(),
  condition: str.optional(),
  org: name,
  variant: body,
  source: str,
  sourceVersion: str,
  grant: str,
  attribution: str,
  redistribution: str,
  commercialUse: str,
  allowedDeployment: z.literal("local-education"),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  lod: z.int().nonnegative(),
  units: z.literal("m"),
  frame: z.literal("feet-centre +X-left +Y-superior +Z-anterior"),
  reviewer: str,
  reviewDate: date,
  alignmentApproved: z.literal(true),
  structures: z.array(structure).min(1).max(5000),
});
export type Dataset = z.infer<typeof manifest>;
export type Structure = z.infer<typeof structure>;
export const layerState = z.strictObject({
  hidden: z.array(name),
  isolated: z.array(name),
  opacity: z.record(name, z.number().min(0).max(1)),
  dim: z.boolean(),
  clipping: z.enum(["off", "axial", "coronal", "sagittal"]),
  offset: z.number().min(-3).max(3),
});
export const view = z.strictObject({
  ...layerState.shape,
  datasetVersion: name,
  variant: body,
  selected: name.optional(),
  camera: z.strictObject({ position: xyz, target: xyz }),
  annotations: z.array(z.strictObject({ structure: name, text: str })).max(50),
  history: z.array(layerState).max(30),
  animation: z
    .strictObject({
      revision: z.uuid(),
      time: z.number().nonnegative(),
      speed: z.number().positive().max(4),
      playing: z.boolean(),
    })
    .optional(),
});
export type View = z.infer<typeof view>;
export function initial(d: Pick<Dataset, "datasetVersion" | "variant">): View {
  return {
    datasetVersion: d.datasetVersion,
    variant: d.variant,
    camera: { position: [0, 1, 3], target: [0, 1, 0] },
    clipping: "off",
    offset: 0,
    hidden: [],
    isolated: [],
    opacity: {},
    annotations: [],
    history: [],
    dim: false,
  };
}
export function change(v: View, patch: Partial<View>): View {
  return {
    ...v,
    ...patch,
    history: [...v.history, layerState.strip().parse(v)].slice(-30),
  };
}
export function search(d: Dataset, q: string) {
  return d.structures.filter((s) =>
    [
      s.id,
      s.canonicalName,
      s.latinName,
      ...Object.values(s.localizedNames),
      ...s.synonyms,
      ...s.regionIds,
      s.systemId,
      s.laterality,
      s.layer,
      ...s.terminologyMappings.map((t) => t.code),
    ]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase().trim()),
  );
}
export function trace(d: Dataset, id: string) {
  const result = [id];
  for (const key of result)
    for (const s of d.structures)
      if (
        !result.includes(s.id) &&
        s.edges.some(
          (e) =>
            e.target === key &&
            ["branches_from", "drains", "innervates"].includes(e.type),
        )
      )
        result.push(s.id);
  return result;
}
