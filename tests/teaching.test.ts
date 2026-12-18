import { boot } from "./helpers.ts";
import { initial } from "../packages/atlas.ts";
import { trajectory } from "../packages/education.ts";
import test from "node:test";
import assert from "node:assert/strict";
test("AT-023/024/027 two scoped learners, versioning, grading and simulation", async (t) => {
  const a = await boot();
  t.after(a.close);
  const host = await a.login("instructor"),
    s = await a.login("student"),
    s2 = await a.login("student2");
  const { id } = (
    await host("classrooms/create", {
      roster: ["student", "student2"],
      answer: "private",
      lesson: {
        title: "test",
        course: "lab",
        objective: "compare",
        mode: "reasoning",
        options: [],
        question: "Explain",
        rubric: "private",
        scheduled: new Date().toISOString(),
        scenario: true,
      },
    })
  ).json();
  assert.ok(id);
  const { code } = (await host("classrooms/state", { id })).json();
  assert.equal((await s("classrooms/report", { id })).statusCode, 403);
  for (const client of [s, s2])
    assert.equal(
      (await client("classrooms/join", { id, code })).statusCode,
      200,
    );
  const scene = initial({
    variant: "adult_male_reference",
    datasetVersion: "nonclinical",
  });
  assert.equal(
    (
      await host("classrooms/update", {
        id,
        revision: 1,
        patch: { open: true, scene },
        clock: "start",
      })
    ).statusCode,
    200,
  );
  assert.equal(
    (await host("classrooms/update", { id, revision: 1, patch: {} }))
      .statusCode,
    409,
  );
  for (const client of [s, s2]) {
    const page = await client("classrooms/state", { id });
    assert.ok(!page.body.includes("private"));
    assert.deepEqual(page.json().state.scene, scene);
    assert.equal(page.json().participants.length, 1);
  }
  await s("classrooms/submit", { id, response: "review me" });
  await host("classrooms/grade", {
    id,
    actor: "student",
    score: 0.5,
    feedback: "ok",
  });
  assert.equal(
    (await s("classrooms/state", { id })).json().participants[0].submission
      .score,
    0.5,
  );
  assert.equal((await s("simulations/start")).statusCode, 403);
  const practice = (await s("simulations/start", { room: id })).json();
  assert.ok(practice.id);
  assert.equal(
    (
      await s("simulations/submit", {
        ...practice,
        reasoning: {
          history: "unknown",
          location: "unknown",
          observations: "synthetic",
          hypothesis: "uncertain",
          reasoning: "test",
        },
      })
    ).statusCode,
    200,
  );
  assert.equal((await s2("simulations")).json().length, 0);
  assert.equal(trajectory(19).length, 1);
  assert.equal(trajectory(20).length, 2);
});
