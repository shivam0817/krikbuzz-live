import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { drainContiguousEvents } from "../server/src/services/sequence";

describe("match replay", () => {
  it("buffers out-of-order events and drains them once gaps are filled", () => {
    const buffered = new Map([[27, { seq: 27 }], [26, { seq: 26 }], [29, { seq: 29 }]]);
    assert.deepEqual(drainContiguousEvents(25, buffered), [{ seq: 26 }, { seq: 27 }]);
    assert.deepEqual([...buffered.keys()], [29]);
    buffered.set(28, { seq: 28 });
    assert.deepEqual(drainContiguousEvents(27, buffered), [{ seq: 28 }, { seq: 29 }]);
    assert.equal(buffered.size, 0);
  });
});
