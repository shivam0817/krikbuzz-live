import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hashPassword, verifyPassword } from "../server/src/services/auth";

describe("authentication", () => {
  it("stores a bcrypt hash and verifies the original password", async () => {
    const password = "demo-password";
    const passwordHash = await hashPassword(password);

    assert.notEqual(passwordHash, password);
    assert.match(passwordHash, /^\$2[aby]\$/);
    assert.equal(await verifyPassword(password, passwordHash), true);
    assert.equal(await verifyPassword("wrong-password", passwordHash), false);
  });
});
