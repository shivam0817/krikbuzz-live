import { GoogleGenerativeAI } from "@google/generative-ai";
import { googleAiApiKey } from "../config";

let commentaryRetryAfter = 0;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		const timer = setTimeout(() => reject(new Error("AI response timed out")), ms);
		promise.then(resolve, reject).finally(() => clearTimeout(timer));
	});
}

export async function generateGroundedText(instruction: string, facts: unknown): Promise<string> {
	if (!googleAiApiKey) throw new Error("AI service is unavailable");
	const model = new GoogleGenerativeAI(googleAiApiKey).getGenerativeModel({
		model: "gemini-3.5-flash-lite",
		generationConfig: { temperature: 0.2 },
	});
	const result = await model.generateContent(
		`Use only the verified facts in the JSON below. Do not infer or invent statistics. ${instruction}\nVerified facts: ${JSON.stringify(facts)}`,
	);
	return result.response.text().trim();
}

export async function generateCommentary(facts: unknown): Promise<string> {
	const data = facts as {
		batsman?: string;
		bowler?: string;
		runs?: number;
		wicket?: boolean;
		overNumber?: number;
		ballNumber?: number;
		extraType?: string | null;
	};
	const safeFallback = data.wicket
		? `${data.batsman ?? "The batter"} is out to ${data.bowler ?? "the bowler"}.`
		: `${data.batsman ?? "The batter"} scores ${data.runs ?? 0} run${data.runs === 1 ? "" : "s"} off ${data.bowler ?? "the bowler"}.`;
	if (!googleAiApiKey || Date.now() < commentaryRetryAfter) return safeFallback;

	try {
		const result = await withTimeout(
			generateGroundedText(
				"Write one concise sentence about only this delivery. Do not add any score, event, or player not present in the facts.",
				facts,
			),
			5000,
		);
		return result || safeFallback;
	} catch (error) {
		commentaryRetryAfter = Date.now() + 60_000;
		const reason = error instanceof Error ? error.message.split("\n")[0].slice(0, 180) : "Unknown AI error";
		console.warn("AI commentary unavailable; using a factual fallback:", reason);
		return safeFallback;
	}
}
