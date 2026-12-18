import { randomBytes, randomInt } from "node:crypto";
import { z } from "zod";
import { name, id, str, version, ok, empty } from "../../packages/core.ts";
import {
  creation,
  summary,
  student,
  room,
  roomState,
  elapsed,
  session,
  practice,
  type Room,
  type Practice,
} from "../../packages/education.ts";
import type { Context, Router } from "./router.ts";
import { fail, one, rows } from "./db.ts";
const byId = z.strictObject({ id }),
  done = { ok: true as const },
  teaching = ["instructor", "student"] as const;
const code = () => randomBytes(5).toString("hex").toUpperCase();
async function read(c: Context, key: string, joining = false) {
  c.entity = key;
  return one<Room>(
    c.tx,
    `SELECT * FROM classroom WHERE org=$1 AND id=$2 AND (($3='instructor' AND owner=$4) OR ($3='student' AND EXISTS(SELECT 1 FROM participant WHERE org=$1 AND room=$2 AND actor=$4 AND ($5 OR joined IS NOT NULL)))) FOR UPDATE`,
    c.org,
    key,
    c.role,
    c.actor,
    joining,
  );
}
export function education({ route }: Router) {
  route(
    "roster",
    ["instructor"],
    empty,
    z.array(z.object({ username: name })),
    (c) =>
      rows<{ username: string }>(
        c.tx,
        "SELECT username FROM member WHERE org=$1 AND enabled AND 'student'=ANY(roles) ORDER BY username",
        c.org,
      ),
  );
  route(
    "classrooms/create",
    ["instructor"],
    creation,
    byId,
    async (c, b) => {
      const { lesson: l, roster, answer } = b;
      if (
        new Set(roster).size !== roster.length ||
        (l.mode === "choice" &&
          (!l.options.includes(answer) ||
            new Set(l.options).size !== l.options.length ||
            l.options.length < 2))
      )
        fail(400);
      for (let i = l.options.length - 1; i > 0; i--) {
        const j = randomInt(i + 1);
        [l.options[i], l.options[j]] = [l.options[j], l.options[i]];
      }
      const r = await one<{ id: string }>(
        c.tx,
        "INSERT INTO classroom(org,owner,lesson,answer,code,expires,state) VALUES($1,$2,$3,$4,$5,now()+interval '15 minutes',$6) RETURNING id",
        c.org,
        c.actor,
        l,
        answer,
        code(),
        {
          caption: l.objective,
          allowExplore: false,
          open: false,
          elapsed: 0,
          runningSince: null,
          ended: false,
        },
      );
      for (const u of roster) {
        await one(
          c.tx,
          "SELECT 1 FROM member WHERE org=$1 AND username=$2 AND enabled AND 'student'=ANY(roles)",
          c.org,
          u,
        );
        await c.tx.query(
          "INSERT INTO participant(org,room,actor) VALUES($1,$2,$3)",
          [c.org, r.id, u],
        );
      }
      c.entity = r.id;
      return r;
    },
    true,
  );
  route("classrooms", teaching, empty, z.array(summary), (c) =>
    rows<z.infer<typeof summary>>(
      c.tx,
      `SELECT id,lesson->>'title' AS title,lesson->>'scheduled' AS scheduled,(p.joined IS NOT NULL OR owner=$2) AS joined,(state->>'ended')::boolean AS ended FROM classroom a LEFT JOIN participant p ON p.org=a.org AND p.room=a.id AND p.actor=$2 WHERE a.org=$1 AND (($3='instructor' AND owner=$2) OR ($3='student' AND p.actor=$2)) ORDER BY scheduled DESC LIMIT 100`,
      c.org,
      c.actor,
      c.role,
    ),
  );
  route(
    "classrooms/join",
    ["student"],
    byId.extend({ code: str }),
    ok,
    async (c, b) => {
      const r = await read(c, b.id, true);
      if (
        r.code !== b.code ||
        !r.expires ||
        r.expires.getTime() < Date.now() ||
        r.state.ended
      )
        fail();
      await c.tx.query(
        "UPDATE participant SET joined=coalesce(joined,now()) WHERE org=$1 AND room=$2 AND actor=$3",
        [c.org, b.id, c.actor],
      );
      return done;
    },
    true,
  );
  route(
    "classrooms/code",
    ["instructor"],
    byId,
    ok,
    async (c, b) => {
      await read(c, b.id);
      await c.tx.query(
        "UPDATE classroom SET code=$1,expires=now()+interval '15 minutes' WHERE org=$2 AND id=$3",
        [code(), c.org, b.id],
      );
      return done;
    },
    true,
  );
  async function snapshot(c: Context, b: { id: string }) {
    const r = await read(c, b.id);
    const teacher = c.role === "instructor";
    const participants = await rows<z.infer<typeof student>>(
      c.tx,
      "SELECT actor,joined,submission FROM participant WHERE org=$1 AND room=$2 AND ($3 OR actor=$4) ORDER BY actor",
      c.org,
      b.id,
      teacher,
      c.actor,
    );
    if (!teacher) {
      delete r.code;
      delete r.expires;
      delete r.answer;
      if (!participants[0].submission)
        r.lesson.rubric = "Available after submission";
    }
    return { ...r, participants, now: new Date().toISOString() };
  }
  route("classrooms/state", teaching, byId, room, snapshot, false, false);
  route("classrooms/report", teaching, byId, room, snapshot);
  route(
    "classrooms/update",
    ["instructor"],
    byId.extend({
      revision: version,
      patch: roomState
        .pick({ caption: true, scene: true, allowExplore: true, open: true })
        .partial(),
      clock: z.enum(["start", "pause", "reset", "end"]).optional(),
    }),
    ok,
    async (c, b) => {
      const r = await read(c, b.id);
      if (r.revision !== b.revision || r.state.ended) fail(409);
      const state = { ...r.state, ...b.patch };
      if (b.clock) {
        const now = new Date().toISOString();
        state.elapsed = b.clock === "reset" ? 0 : elapsed(r.state, now);
        state.runningSince = b.clock === "start" ? now : null;
        if (b.clock === "end") {
          state.ended = true;
          state.open = false;
        }
      }
      await c.tx.query(
        "UPDATE classroom SET revision=revision+1,state=$1 WHERE org=$2 AND id=$3",
        [state, c.org, b.id],
      );
      await c.tx.query(
        "INSERT INTO teaching_event(org,room,revision,state) VALUES($1,$2,$3,$4)",
        [c.org, b.id, b.revision + 1, state],
      );
      return done;
    },
    true,
  );
  route(
    "classrooms/submit",
    ["student"],
    byId.extend({ response: str }),
    ok,
    async (c, b) => {
      const r = await read(c, b.id);
      if (!r.state.open || r.state.ended) fail();
      const auto = r.lesson.mode === "choice";
      if (auto && !r.lesson.options.includes(b.response)) fail(400);
      const result = {
        response: b.response,
        submitted: new Date().toISOString(),
        score: auto ? Number(b.response === r.answer) : null,
        feedback: "",
        rubricVersion: 1,
      };
      const q = await rows(
        c.tx,
        "UPDATE participant SET submission=$1 WHERE org=$2 AND room=$3 AND actor=$4 AND submission IS NULL RETURNING actor",
        result,
        c.org,
        b.id,
        c.actor,
      );
      if (!q.length) fail(409);
      return done;
    },
    true,
  );
  route(
    "classrooms/grade",
    ["instructor"],
    byId.extend({
      actor: name,
      score: z.number().min(0).max(1),
      feedback: str,
    }),
    ok,
    async (c, b) => {
      await read(c, b.id);
      await one(
        c.tx,
        "UPDATE participant SET submission=submission || $1::jsonb WHERE org=$2 AND room=$3 AND actor=$4 AND submission IS NOT NULL RETURNING actor",
        JSON.stringify({ score: b.score, feedback: b.feedback }),
        c.org,
        b.id,
        b.actor,
      );
      return done;
    },
    true,
  );
  const learners = [
    "doctor",
    "nurse",
    "student",
    "instructor",
    "reviewer",
  ] as const;
  route("simulations", learners, empty, z.array(session), (c) =>
    rows<Practice>(
      c.tx,
      "SELECT * FROM practice WHERE org=$1 AND actor=$2 ORDER BY started DESC LIMIT 50",
      c.org,
      c.actor,
    ),
  );
  route("simulations/report", learners, byId, session, practiceReport);
  async function practiceReport(c: Context, b: { id: string }) {
    c.entity = b.id;
    return one<Practice>(
      c.tx,
      "SELECT * FROM practice WHERE org=$1 AND actor=$2 AND id=$3 AND reasoning IS NOT NULL",
      c.org,
      c.actor,
      b.id,
    );
  }
  route(
    "simulations/start",
    learners,
    z.strictObject({ room: id.optional() }),
    byId,
    async (c, b) => {
      if (c.role === "student" && !b.room) fail();
      if (b.room) {
        const r = await read(c, b.room);
        if (!r.lesson.scenario || r.state.ended) fail();
      }
      return one<{ id: string }>(
        c.tx,
        "INSERT INTO practice(org,actor,case_id,room) VALUES ($1,$2,'A-v1',$3) RETURNING id",
        c.org,
        c.actor,
        b.room || null,
      );
    },
    true,
  );
  route(
    "simulations/submit",
    learners,
    byId.extend({ reasoning: practice }),
    ok,
    async (c, b) => {
      await one(
        c.tx,
        "UPDATE practice SET reasoning=$1 WHERE org=$2 AND actor=$3 AND id=$4 AND reasoning IS NULL RETURNING id",
        b.reasoning,
        c.org,
        c.actor,
        b.id,
      );
      c.entity = b.id;
      return done;
    },
    true,
  );
}
