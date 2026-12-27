import test from "node:test";
import assert from "node:assert/strict";
import { ChatRateLimiter, fallbackModeration, moderateWithFallback } from "../server/src/utils/chat";

test("fallback moderation allows ordinary cricket chat and harmless banter", () => {
  assert.equal(fallbackModeration("Great six! What a finish.").allowed, true);
  assert.equal(fallbackModeration("That was a terrible over, the bowler needs a better plan.").allowed, true);
});

test("fallback moderation blocks targeted abuse and threats", () => {
  assert.equal(fallbackModeration("You are an idiot").allowed, false);
  assert.equal(fallbackModeration("I will hurt you").allowed, false);
});

test("moderation provider failures fall back without taking down chat", async () => {
  const result = await moderateWithFallback("Brilliant boundary!", async () => {
    throw new Error("provider unavailable");
  });
  assert.deepEqual(result, { allowed: true });
});

test("provider block decisions reject and allow decisions pass", async () => {
  assert.equal((await moderateWithFallback("message", async () => "BLOCK")).allowed, false);
  assert.equal((await moderateWithFallback("message", async () => "ALLOW")).allowed, true);
});

test("chat rate limit allows five messages per ten seconds per match", () => {
  const limiter = new ChatRateLimiter();
  for (let i = 0; i < 5; i++) assert.equal(limiter.consume("fan-a", "demo", 1000 + i), true);
  assert.equal(limiter.consume("fan-a", "demo", 1005), false);
  assert.equal(limiter.consume("fan-b", "demo", 1005), true);
  assert.equal(limiter.consume("fan-a", "other-match", 1005), true);
  assert.equal(limiter.consume("fan-a", "demo", 11_001), true);
});
