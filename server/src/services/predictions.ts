export type PredictionBucket = "0-5" | "6-10" | "11+";

export function bucketForRuns(runs: number): PredictionBucket {
	if (!Number.isInteger(runs) || runs < 0) throw new RangeError("Runs must be a non-negative integer");
	return runs <= 5 ? "0-5" : runs <= 10 ? "6-10" : "11+";
}

export function scorePrediction(prediction: PredictionBucket, actualRuns: number): number {
	const buckets: PredictionBucket[] = ["0-5", "6-10", "11+"];
	const distance = Math.abs(buckets.indexOf(prediction) - buckets.indexOf(bucketForRuns(actualRuns)));
	return distance === 0 ? 10 : distance === 1 ? 3 : 0;
}