import { z } from "zod";
import { name, id, str, date, version } from "./core.ts";
import { view } from "./atlas.ts";
export const lesson = z.strictObject({
  title: str,
  course: str,
  objective: str,
  scheduled: date,
  question: str,
  options: z.array(str).max(10),
  rubric: str,
  mode: z.enum(["choice", "reasoning", "structure", "sequence", "function"]),
  scenario: z.boolean(),
});
export const roomState = z.strictObject({
  caption: str,
  scene: view.optional(),
  allowExplore: z.boolean(),
  open: z.boolean(),
  elapsed: z.number().nonnegative(),
  runningSince: date.nullable(),
  ended: z.boolean(),
});
export const creation = z.strictObject({
  lesson,
  roster: z.array(name).min(1).max(100),
  answer: str,
});
export const summary = z.object({
  id,
  title: str,
  scheduled: date,
  joined: z.boolean(),
  ended: z.boolean(),
});
export const submission = z.strictObject({
  response: str,
  submitted: date,
  score: z.number().min(0).max(1).nullable(),
  feedback: z.string(),
  rubricVersion: z.literal(1),
});
export const student = z.object({
  actor: name,
  joined: z.coerce.date().nullable(),
  submission: submission.nullable(),
});
export const room = z.object({
  id,
  owner: name,
  lesson,
  state: roomState,
  revision: version,
  participants: z.array(student),
  code: str.optional(),
  expires: z.coerce.date().optional(),
  answer: str.optional(),
  now: date,
});
export type Room = z.infer<typeof room>;
export type Shared = z.infer<typeof roomState>;
export const practice = z.strictObject({
  history: str,
  location: str,
  observations: str,
  hypothesis: str,
  reasoning: str,
});
export const session = z.object({
  id,
  case_id: str,
  room: id.nullable(),
  started: z.coerce.date(),
  reasoning: practice.nullable(),
  actor: name,
});
export type Practice = z.infer<typeof session>;
export function elapsed(s: Shared, now: string) {
  return (
    s.elapsed +
    (s.runningSince
      ? Math.max(0, (Date.parse(now) - Date.parse(s.runningSince)) / 1000)
      : 0)
  );
}
export function trajectory(seconds: number) {
  return [
    {
      second: 0,
      label:
        "Fictional case A · Adult, age 35 · Reports discomfort after walking. History incomplete.",
      pulse: 94,
    },
    { second: 20, label: "Simulated update · Reports resting.", pulse: 90 },
    {
      second: 50,
      label: "Simulated update · A repeat observation is available.",
      pulse: 88,
    },
  ].filter((s) => s.second <= seconds);
}
