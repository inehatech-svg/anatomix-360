import test from "node:test";
import assert from "node:assert/strict";
import { boot } from "./helpers.ts";
test("AT-035 editorial approval, author separation and retirement", async (t) => {
  const a = await boot();
  t.after(a.close);
  const author = await a.login("instructor"),
    review = await a.login("reviewer"),
    student = await a.login("student");
  const { id } = (
    await author("review/draft", {
      record: {
        kind: "anatomy",
        language: "en",
        level: "student",
        title: "Nonmedical test",
        text: "No clinical assertions",
        structures: [],
        steps: [],
        limitations: "Test only",
        source: {
          title: "This test",
          edition: "1",
          location: "tests/knowledge.test.ts",
          published: "2026-12-17",
          accessed: "2026-12-17",
        },
      },
    })
  ).json();
  assert.ok(id);
  await author("review/advance", { id, state: "draft" });
  assert.equal(
    (await author("review/advance", { id, state: "in_review" })).statusCode,
    403,
  );
  for (const state of ["in_review", "approved"])
    assert.equal(
      (await review("review/advance", { id, state })).statusCode,
      200,
    );
  assert.equal((await review("review")).json()[0].state, "published");
  assert.equal((await student("library")).json().length, 0);
  await review("review/advance", { id, state: "published" });
  assert.equal((await review("review")).json()[0].state, "retired");
  assert.equal((await student("library")).json().length, 0);
});
