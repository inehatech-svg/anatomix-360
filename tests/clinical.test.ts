import test from "node:test";
import assert from "node:assert/strict";
import { boot } from "./helpers.ts";
import { convert } from "../packages/clinical.ts";
test("AT-002/012–015/021/022/025 chart boundaries, optimistic concurrency, replay and signed amendments", async (t) => {
  const a = await boot();
  t.after(a.close);
  const doc = await a.login("doctor"),
    nurse = await a.login("nurse"),
    reception = await a.login("reception"),
    student = await a.login("student");
  const info = {
    demographics: {
      displayName: "Synthetic 1",
      sex: "unknown",
      consent: "unknown",
      fictional: true,
    },
    duplicateReviewed: false,
  };
  const person = (await reception("patients", info)).json();
  assert.ok(person.id);
  assert.equal((await reception("patients", info)).statusCode, 409);
  const b = {
    patient: person.id,
    attending: "doctor",
    team: ["nurse"],
    complaint: "test",
    kind: "test",
    location: "lab",
    arrival: new Date().toISOString(),
    identityConfirmed: true,
  };
  const { id } = (await reception("encounters", b)).json();
  assert.ok(id);
  for (const who of [
    student,
    reception,
    await a.login("doctor2"),
    await a.login("doctor", "other"),
    await a.login("admin"),
  ]) {
    for (const path of [
      "encounters/read",
      "encounters/report",
      "encounters/version",
    ])
      assert.equal((await who(path, { id })).statusCode, 403);
    assert.equal(
      (await who("encounters/read", { id: crypto.randomUUID() })).statusCode,
      403,
    );
  }
  const save = (version: number, payload: object, user = nurse, key?: string) =>
    user("encounters/events", { id, version, payload }, key);
  const key = crypto.randomUUID(),
    start = { type: "transition", to: "ASSESSING" };
  assert.equal((await save(1, start, nurse, key)).statusCode, 200);
  assert.equal((await save(1, start, nurse, key)).statusCode, 200);
  assert.equal((await save(1, start, doc)).statusCode, 409);
  const vital = {
    type: "observation",
    concept: "pulse",
    value: 93,
    unit: "beats/min",
    method: "manual",
    context: "fictional",
    quality: "recorded",
    source: "manual",
    measuredAt: new Date().toISOString(),
  };
  for (const invalid of [
    { source: "simulation" },
    { unit: "kg" },
    { quality: "absent" },
    { value: undefined },
    { measuredAt: "bad" },
  ])
    assert.equal((await save(2, { ...vital, ...invalid })).statusCode, 400);
  assert.equal((await save(2, vital)).statusCode, 200);
  assert.equal(
    (
      await save(3, {
        ...vital,
        value: undefined,
        absent: "unknown",
        quality: "absent",
      })
    ).statusCode,
    200,
  );
  const symptom = {
    type: "symptom",
    symptom: "test",
    region: "region",
    spread: "unknown",
    onset: "unknown",
    course: "unknown",
    severity: "not assessed",
    character: "unknown",
    frequency: "unknown",
    triggers: "unknown",
    relief: "unknown",
    associated: "unknown",
    history: "unknown",
    reporter: "fictional",
    uncertainty: "unknown",
    laterality: "left",
    precision: "reported_general_location",
  };
  await save(4, symptom);
  await save(5, { ...symptom, laterality: "right" });
  const second = await a.login("doctor");
  const read = async () => (await second("encounters/read", { id })).json();
  const r = await read();
  assert.equal(r.version, 6);
  assert.equal(r.events[1].payload.value, 93);
  assert.equal(r.events[2].payload.absent, "unknown");
  assert.equal(r.events[4].payload.laterality, "right");
  const sign = {
    type: "sign",
    diagnosis: "Fictional assessment",
    management: "discussion",
    confirmed: true,
  };
  assert.equal((await save(6, sign, doc)).statusCode, 403);
  await save(6, { type: "transition", to: "AWAITING_REVIEW" });
  assert.equal((await save(7, sign)).statusCode, 403);
  assert.equal((await save(7, sign, doc)).statusCode, 200);
  assert.equal((await save(8, vital)).statusCode, 409);
  const prior = (await read()).events.at(-1).id;
  const amendment = {
    type: "amendment",
    confirmed: true,
    reason: "correction",
    prior,
    correction: "amended text",
  };
  assert.equal((await save(8, amendment)).statusCode, 403);
  assert.equal((await save(8, amendment, doc)).statusCode, 200);
  assert.equal((await read()).events.at(-2).id, prior);
  assert.equal((await doc("encounters/report", { id })).statusCode, 200);
  assert.equal(
    (await doc("encounters/safety", { id })).json().triage,
    "unavailable",
  );
  assert.equal((await nurse("hms/queue", { id, version: 9 })).statusCode, 403);
  const job = (await doc("hms/queue", { id, version: 9 })).json();
  assert.equal(job.status, "pending");
  assert.equal(
    (await doc("hms/queue", { id, version: 9 })).json().job,
    job.job,
  );
  for (const action of ["simulate_failure", "deliver", "deliver"]) {
    const x = (await doc("hms/process", { id, job: job.job, action })).json();
    assert.equal(x.status, action === "deliver" ? "confirmed" : "failed");
  }
  assert.equal(
    (await a.db.query("SELECT * FROM synthetic_hms")).rows.length,
    1,
  );
  await assert.rejects(a.db.query("UPDATE chart_event SET revision=0"));
  assert.equal(convert(32, "°F", "°C"), 0);
  assert.throws(() => convert(1, "kg", "mmHg"));
});
