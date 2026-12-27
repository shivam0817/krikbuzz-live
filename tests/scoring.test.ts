import test from "node:test";
import assert from "node:assert/strict";

import { adjacent, predictionBucket, predictionPoints, rankScores } from "../server/src/utils/scoring";

test("prediction buckets cover low, medium, and high over totals", () => {
  assert.equal(predictionBucket(5), "0-5");
  assert.equal(predictionBucket(6), "6-10");
  assert.equal(predictionBucket(10), "6-10");
  assert.equal(predictionBucket(11), "11+");
});

test("prediction buckets are adjacent only to their neighbours", () => {
  assert.equal(adjacent("0-5", "6-10"), true);
  assert.equal(adjacent("6-10", "11+"), true);
  assert.equal(adjacent("0-5", "11+"), false);
  assert.equal(adjacent("6-10", "6-10"), false);
});

test("exact predictions earn 10 points", () => {
  assert.equal(predictionPoints("6-10", "6-10"), 10);
});

test("adjacent predictions earn 3 points", () => {
  assert.equal(predictionPoints("0-5", "6-10"), 3);
  assert.equal(predictionPoints("11+", "6-10"), 3);
});

test("non-adjacent predictions earn 0 points", () => {
  assert.equal(predictionPoints("0-5", "11+"), 0);
  assert.equal(predictionPoints("11+", "0-5"), 0);
});

test("leaderboard uses deterministic tie-breakers", () => {
  const ranked = rankScores([
    { id: "b", name: "Bravo", totalPoints: 10, exactPredictions: 0, correctPredictions: 1 },
    { id: "a", name: "Alpha", totalPoints: 10, exactPredictions: 0, correctPredictions: 1 },
  ]);
  assert.equal(ranked[0].name, "Alpha");
});
