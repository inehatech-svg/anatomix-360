import test from "node:test";
import assert from "node:assert/strict";
import { capture } from "../apps/api/adapter.ts";
test("AT-028 stub device rejects unbound, duplicate and reports stale metadata", async () => {
  const device = crypto.randomUUID(),
    seen = new Set<string>();
  const adapter = {
    authenticatedDevice: device,
    validateAssociation: async () => true,
    receive: async () => ({
      device,
      patient: crypto.randomUUID(),
      encounter: crypto.randomUUID(),
      externalEvent: "fixture",
      concept: "test",
      value: 1,
      unit: "fixture",
      measuredAt: "2020-01-01T00:00:00Z",
    }),
  };
  await assert.rejects(capture(adapter, [], seen, 1));
  assert.equal((await capture(adapter, [device], seen, 1)).status, "stale");
  await assert.rejects(capture(adapter, [device], seen, 1));
});
