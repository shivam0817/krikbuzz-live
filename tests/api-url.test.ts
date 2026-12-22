import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeApiUrl } from "../src/lib/api";

describe("API URL configuration", () => {
	it("adds HTTPS to hostnames supplied by deployment service references", () => {
		assert.equal(normalizeApiUrl("krikbuzz-api.onrender.com"), "https://krikbuzz-api.onrender.com");
	});

	it("preserves explicit protocols and removes trailing slashes", () => {
		assert.equal(normalizeApiUrl("http://localhost:4000/"), "http://localhost:4000");
	});

	it("defaults to the local API when no URL is configured", () => {
		assert.equal(normalizeApiUrl("  "), "http://localhost:4000");
	});
});
