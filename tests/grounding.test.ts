import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isGroundedAnswer } from "../server/src/services/grounding";

describe("grounded match answers", () => {
	const facts = { topScorer: "Arjun Mehta", runs: 23, innings: 1 };

	it("allows names and numbers present in stored facts", () => {
		assert.equal(isGroundedAnswer("Top scorer is Arjun Mehta with 23 runs.", facts), true);
	});

	it("rejects invented statistics and players", () => {
		assert.equal(isGroundedAnswer("Top scorer is Arjun Mehta with 230 runs.", facts), false);
		assert.equal(isGroundedAnswer("Top scorer is Rohit Sharma with 23 runs.", facts), false);
	});
});
