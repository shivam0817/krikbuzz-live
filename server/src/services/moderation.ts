import { GoogleGenerativeAI } from "@google/generative-ai";
import { googleAiApiKey } from "../config";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		const timer = setTimeout(() => reject(new Error("AI moderation timed out")), ms);
		promise.then(resolve, reject).finally(() => clearTimeout(timer));
	});
}

export async function isAbusiveMessage(text: string): Promise<boolean> {
	if (!googleAiApiKey) throw new Error("AI moderation is unavailable");
	const model = new GoogleGenerativeAI(googleAiApiKey).getGenerativeModel({
		model: "gemini-3.5-flash-lite",
		generationConfig: { responseMimeType: "application/json", temperature: 0 },
	});
	let lastError: unknown;
	for (let attempt = 0; attempt < 2; attempt += 1) {
		try {
			const result = await withTimeout(model.generateContent(
				`Classify whether this user message contains harassment, hate, threats, or explicit abuse. Return only JSON {"abusive": boolean}. Message: ${JSON.stringify(text)}`,
			), 5000);
			const parsed: unknown = JSON.parse(result.response.text());
			if (parsed && typeof parsed === "object" && "abusive" in parsed && typeof parsed.abusive === "boolean") {
				return parsed.abusive;
			}
			lastError = new Error("AI moderation returned an invalid response");
		} catch (error) {
			lastError = error;
		}
	}
	throw lastError instanceof Error ? lastError : new Error("AI moderation failed");
}
