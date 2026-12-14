import assert from "node:assert/strict";
import test from "node:test";
import { createContinuousVoiceCycle } from "../../lib/voice/continuous.ts";

test("modo continuo requiere activación y reabre una sola vez por audio terminado", () => {
  const cycle = createContinuousVoiceCycle();
  assert.equal(cycle.waitForAudio(), null);
  cycle.enable();
  for (let turn = 0; turn < 3; turn++) {
    const ticket = cycle.waitForAudio();
    assert.notEqual(ticket, null);
    assert.equal(cycle.waitForAudio(), null);
    assert.equal(cycle.finish(ticket, true), "resume");
    assert.equal(cycle.finish(ticket, true), "stale");
  }
});

test("sin audio final, permiso, visibilidad o conexión se invalida la reactivación", () => {
  const cycle = createContinuousVoiceCycle();
  cycle.enable();
  const interrupted = cycle.waitForAudio();
  assert.equal(cycle.finish(interrupted, false), "stop");
  assert.equal(cycle.waitForAudio(), null);
  cycle.enable();
  const old = cycle.waitForAudio();
  cycle.stop();
  cycle.enable();
  const current = cycle.waitForAudio();
  assert.equal(cycle.finish(old, true), "stale");
  assert.equal(cycle.finish(current, true), "resume");
});
