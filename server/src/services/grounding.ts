export function isGroundedAnswer(answer: string, facts: Record<string, unknown>) {
	const allowedNumbers = new Set(JSON.stringify(facts).match(/\b\d+(?:\.\d+)?\b/g) ?? []);
	const usedNumbers = answer.match(/\b\d+(?:\.\d+)?\b/g) ?? [];
	if (usedNumbers.some((number) => !allowedNumbers.has(number))) return false;

	const entities = Object.values(facts)
		.filter((value): value is string => typeof value === "string")
		.flatMap((value) => value.toLowerCase().split(/\s+/));
	const allowedWords = new Set([
		...entities,
		"current", "score", "run", "rate", "top", "scorer", "overs", "runs",
		"wickets", "innings", "the", "in", "is", "with", "for", "after",
	]);
	const capitalizedWords = answer.match(/\b[A-Z][a-z]+\b/g) ?? [];
	return capitalizedWords.every((word) => allowedWords.has(word.toLowerCase()));
}
