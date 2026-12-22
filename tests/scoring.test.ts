import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateScore,
  formatOvers,
  isLegalDelivery,
  prepareDelivery,
} from "../server/src/services/scoring";

describe("scoring", () => {
  it("calculates overs and run rate from legal balls", () => {
    const deliveries = Array.from({ length: 36 }, (_, index) => ({
      runs: index < 9 ? 5 : 0,
      extras: 0,
    }));

    assert.deepEqual(calculateScore(deliveries), {
      totalRuns: 45,
      wickets: 0,
      legalBalls: 36,
      overs: "6.0",
      runRate: 7.5,
    });
  });

  it("counts wide and no-ball extras without counting legal balls", () => {
    const score = calculateScore([
      { runs: 0, extras: 1, extraType: "WIDE" },
      { runs: 1, extras: 1, extraType: "NO_BALL" },
      { runs: 1, extras: 0 },
    ]);

    assert.equal(score.totalRuns, 4);
    assert.equal(score.legalBalls, 1);
    assert.equal(score.overs, "0.1");
    assert.equal(isLegalDelivery("WIDE"), false);
    assert.equal(isLegalDelivery("NO_BALL"), false);
    assert.equal(isLegalDelivery("BYE"), true);
    assert.equal(prepareDelivery({ runs: 0, extras: 1, extraType: "WIDE" }).isLegal, false);
  });

  it("formats completed overs from the legal-ball count", () => {
    assert.equal(formatOvers(36), "6.0");
    assert.equal(formatOvers(38), "6.2");
  });
});
