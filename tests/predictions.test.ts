import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bucketForRuns, scorePrediction } from "../server/src/services/predictions";

describe("predictions", () => {
  it("awards exact, adjacent, and wrong bucket points", () => {
    assert.equal(scorePrediction("6-10", 8), 10);
    assert.equal(scorePrediction("6-10", 12), 3);
    assert.equal(scorePrediction("0-5", 12), 0);
  });

  it("uses inclusive bucket boundaries", () => {
    assert.equal(bucketForRuns(5), "0-5");
    assert.equal(bucketForRuns(6), "6-10");
    assert.equal(bucketForRuns(10), "6-10");
    assert.equal(bucketForRuns(11), "11+");
  });
});
