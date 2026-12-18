import { z } from "zod";
import { name, id, date, version, str } from "./core.ts";
import { side, xyz, body } from "./atlas.ts";
export const demographics = z
  .strictObject({
    displayName: str,
    birthDate: z.iso.date().optional(),
    estimatedAge: z.int().nonnegative().optional(),
    sex: str,
    contact: str.optional(),
    emergencyContact: str.optional(),
    communication: str.optional(),
    consent: z.enum(["unknown", "granted", "declined"]),
    fictional: z.literal(true),
  })
  .refine(
    (d) =>
      !(d.birthDate && d.estimatedAge !== undefined) &&
      (!d.birthDate || Date.parse(d.birthDate) <= Date.now()),
  );
export const registration = z.strictObject({
  demographics,
  duplicateReviewed: z.boolean(),
});
export const person = z.object({
  id,
  display_id: z.coerce.string(),
  demographics,
});
export type Person = z.infer<typeof person>;
export const encounter = z.strictObject({
  patient: id,
  kind: str,
  location: str,
  complaint: str,
  attending: name,
  team: z.array(name).max(15),
  arrival: date,
  identityConfirmed: z.literal(true),
});
export const units = {
  systolic: ["mmHg"],
  diastolic: ["mmHg"],
  pulse: ["beats/min"],
  respiratoryRate: ["breaths/min"],
  temperature: ["°C", "°F"],
  SpO2: ["%"],
  oxygen: ["L/min"],
  glucose: ["mg/dL", "mmol/L"],
  height: ["cm", "m"],
  weight: ["kg", "g"],
  pain: ["score"],
  GCSeye: ["score"],
  GCSverbal: ["score"],
  GCSmotor: ["score"],
  AVPU: ["category"],
  capillaryRefill: ["s"],
} as const;
export const codes = Object.keys(units) as [
  keyof typeof units,
  ...(keyof typeof units)[],
];
export const observation = z
  .strictObject({
    type: z.literal("observation"),
    concept: z.enum(codes),
    value: z.union([z.number(), z.enum(["A", "V", "P", "U"])]).optional(),
    unit: str,
    measuredAt: date,
    source: z.literal("manual"),
    method: str,
    context: str,
    caveat: str.optional(),
    quality: z.enum(["recorded", "invalid", "unverified", "absent"]),
    absent: z
      .enum(["unknown", "not_measured", "declined", "unavailable"])
      .optional(),
  })
  .refine((o) => {
    if (
      !(units[o.concept] as readonly string[]).includes(o.unit) ||
      Date.parse(o.measuredAt) > Date.now()
    )
      return false;
    if (o.quality === "absent") return !!o.absent && o.value === undefined;
    if (o.absent || o.value === undefined) return false;
    if (o.concept === "AVPU") return typeof o.value === "string";
    if (typeof o.value !== "number") return false;
    return (
      o.quality === "invalid" ||
      ((o.concept === "temperature" || o.value >= 0) &&
        (o.concept !== "SpO2" || o.value <= 100))
    );
  });
export const symptomFields = [
  "symptom",
  "region",
  "spread",
  "onset",
  "course",
  "severity",
  "character",
  "frequency",
  "triggers",
  "relief",
  "associated",
  "history",
  "reporter",
  "uncertainty",
] as const;
const fields = Object.fromEntries(symptomFields.map((x) => [x, str])) as Record<
  (typeof symptomFields)[number],
  typeof str
>;
const symptom = z
  .strictObject({
    type: z.literal("symptom"),
    ...fields,
    laterality: side,
    precision: z.enum([
      "reported_general_location",
      "surface_region",
      "reference_structure",
    ]),
    dataset: name.optional(),
    variant: body.optional(),
    structure: name.optional(),
    point: xyz.optional(),
  })
  .refine((s) =>
    s.precision === "reported_general_location"
      ? !s.structure && !s.point && !s.dataset && !s.variant
      : !!s.structure && !!s.dataset && !!s.variant,
  );
const note = z.strictObject({
  type: z.enum([
    "history",
    "allergy",
    "medication",
    "family",
    "surgery",
    "chronic",
    "pregnancy",
    "finding",
    "test",
    "hypothesis",
    "nursing",
    "management",
  ]),
  text: str,
  source: str,
  certainty: z.enum([
    "reported",
    "observed",
    "unknown",
    "declined",
    "not_assessed",
    "no",
  ]),
});
const sign = z.strictObject({
  type: z.literal("sign"),
  diagnosis: str,
  management: str,
  confirmed: z.literal(true),
});
const nursing = z.strictObject({
  type: z.literal("nursing_sign"),
  text: str,
  confirmed: z.literal(true),
});
const amend = z.strictObject({
  type: z.literal("amendment"),
  prior: id,
  reason: str,
  correction: str,
  replacement: observation.optional(),
  confirmed: z.literal(true),
});
const transition = z.strictObject({
  type: z.literal("transition"),
  to: z.enum(["ASSESSING", "AWAITING_REVIEW", "CLOSED"]),
});
export const payload = z.union([
  observation,
  symptom,
  note,
  sign,
  nursing,
  amend,
  transition,
  z.strictObject({
    type: z.literal("triage"),
    result: z.literal("unavailable"),
  }),
]);
export const event = z.object({
  id,
  actor: name,
  role: name,
  at: z.coerce.date(),
  revision: version,
  payload,
});
export const summary = z.object({
  id,
  display_id: z.coerce.string(),
  patient: id,
  attending: name,
  complaint: str,
  location: str,
  kind: str,
  status: z.enum([
    "OPEN",
    "ASSESSING",
    "AWAITING_REVIEW",
    "REVIEWED",
    "CLOSED",
  ]),
  version,
  arrival: z.coerce.date(),
  updated: z.coerce.date(),
  author: name,
  displayName: str,
});
export const chart = summary.extend({
  person,
  events: z.array(event),
  team: z.array(name),
});
export type Chart = z.infer<typeof chart>;
export type Summary = z.infer<typeof summary>;
export type Observation = z.infer<typeof observation>;
export const write = z.strictObject({ id, version, payload });
export function convert(n: number, from: string, to: string) {
  if (from === to) return n;
  if (from === "°F" && to === "°C") return ((n - 32) * 5) / 9;
  if (from === "°C" && to === "°F") return (n * 9) / 5 + 32;
  if (from === "cm" && to === "m") return n / 100;
  if (from === "m" && to === "cm") return n * 100;
  if (from === "g" && to === "kg") return n / 1000;
  if (from === "kg" && to === "g") return n * 1000;
  throw Error("Unsupported conversion");
}
