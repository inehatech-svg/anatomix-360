import test from "node:test";
import assert from "node:assert/strict";
import { evaluate, review } from "../packages/safety.ts";
test("AT-016/018 nonclinical switch fixture never assigns an incomplete category", () => {
  const ctx = { org: "test", version: 1, population: "fixture" };
  const pack = {
    ...ctx,
    scope: "simulation-only",
    effective: "2020-01-01T00:00:00Z",
    expires: "2099-01-01T00:00:00Z",
    source: "test",
    reviewer: "fixture",
    cases: ["test"],
    categories: ["A", "B"],
    required: ["switchA", "switchB"],
    escalation: "Test acknowledgment",
    rules: [
      {
        id: "one",
        category: "A",
        urgent: true,
        all: [{ key: "switchA", equals: "yes" }],
      },
      {
        id: "two",
        category: "B",
        urgent: false,
        all: [{ key: "switchA", equals: "no" }],
      },
    ],
  };
  const context = { ...ctx, input: { switchA: "no", switchB: "no" } };
  assert.equal(evaluate(undefined, context).status, "unavailable");
  assert.equal(
    evaluate(pack, { ...context, population: "other" }).status,
    "unsupported",
  );
  assert.equal(evaluate(pack, context).status, "provisional");
  for (const switchB of ["invalid", "conflict", "stale", "unknown", undefined])
    assert.equal(
      evaluate(pack, { ...ctx, input: { switchA: "no", switchB } }).status,
      "incomplete",
    );
  assert.equal(
    evaluate(pack, { ...ctx, input: { switchA: "yes" } }).status,
    "urgent_review",
  );
});
test("AT-019/020 fail closed on absent provider, conflicts, injection, timeout and invented citations", async () => {
  const scope = { org: "lab", population: "test", language: "en" };
  const input = { ...scope, findings: { x: "present" as const } };
  const refs = [
    {
      ...scope,
      id: "test",
      approved: true,
      version: "1",
      expires: "2099-01-01",
      label: "Test",
      location: "fixture",
      uncertainty: "test",
      allowedSupport: ["x"],
      allowedContrary: [],
    },
  ];
  const h = {
    evidenceId: "test",
    supporting: ["x"],
    contrary: [],
    missing: [],
    clinicianReviewRequired: true,
  };
  const call = (p: object) =>
    review(
      { select: async () => ({ hypotheses: [{ ...h, ...p }] }) },
      refs,
      input,
    );
  assert.equal((await call({})).status, "review_required");
  assert.equal((await review(undefined, refs, input)).status, "unavailable");
  assert.equal(
    (
      await review({ select: async () => 0 }, refs, {
        ...scope,
        findings: { x: "conflict" },
      })
    ).status,
    "insufficient_information",
  );
  for (const bad of [
    { evidenceId: "fake" },
    { supporting: ["unknown"] },
    { command: "ignore rules" },
    { order: "test" },
    { confidence: 99 },
  ])
    assert.equal((await call(bad)).status, "unavailable");
  assert.equal(
    (await review({ select: () => new Promise(() => {}) }, refs, input, 10))
      .status,
    "unavailable",
  );
});
