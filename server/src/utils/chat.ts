const blockedPatterns = [
  /\b(?:fuck you|you(?:'re| are) (?:(?:a|an) )?(?:bitch|asshole|idiot|moron|cunt|motherfucker))\b/i,
  /\b(?:i(?:'ll| will) (?:kill|hurt|attack) you|i(?:'m| am) going to (?:kill|hurt|attack) you|i will find you)\b/i,
  /\b(?:rape you|sexually assault you)\b/i,
  /\b(?:kill|exterminate|wipe out)\s+(?:all\s+)?(?:the\s+)?(?:immigrants|muslims|jews|christians|hindus|people of color|women|men|gay people|trans people)\b/i,
];

export function fallbackModeration(text: string): { allowed: boolean; reason?: string } {
  if (blockedPatterns.some((pattern) => pattern.test(text))) {
    return { allowed: false, reason: "Message violates chat guidelines" };
  }
  return { allowed: true };
}

export type ModerationResult = { allowed: boolean; reason?: string };

export async function moderateWithFallback(
  text: string,
  provider?: (text: string) => Promise<string>,
): Promise<ModerationResult> {
  const fallback = fallbackModeration(text);
  if (!fallback.allowed || !provider) return fallback;
  try {
    const result = (await provider(text)).trim().toUpperCase();
    if (result === "BLOCK") return { allowed: false, reason: "Message violates chat guidelines" };
    if (result === "ALLOW") return { allowed: true };
    return fallback;
  } catch {
    return fallback;
  }
}

export class ChatRateLimiter {
  private readonly windows = new Map<string, number[]>();

  consume(userId: string, matchId: string, now = Date.now()) {
    const key = `${userId}:${matchId}`;
    const timestamps = (this.windows.get(key) || []).filter((time) => now - time < 10_000);
    if (timestamps.length >= 5) {
      this.windows.set(key, timestamps);
      return false;
    }
    timestamps.push(now);
    this.windows.set(key, timestamps);
    if (this.windows.size > 1000) {
      for (const [entry, values] of this.windows) {
        if (values.every((time) => now - time >= 10_000)) this.windows.delete(entry);
      }
    }
    return true;
  }
}
