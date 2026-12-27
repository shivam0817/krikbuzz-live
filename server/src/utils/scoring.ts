export function predictionBucket(runs: number) {
  return runs <= 5 ? "0-5" : runs <= 10 ? "6-10" : "11+";
}

export function adjacent(a: string, b: string) {
  const buckets = ["0-5", "6-10", "11+"];
  return Math.abs(buckets.indexOf(a) - buckets.indexOf(b)) === 1;
}

export function predictionPoints(predicted: string, actual: string) {
  if (predicted === actual) return 10;
  if (adjacent(predicted, actual)) return 3;
  return 0;
}

export function rankScores<T extends {
  totalPoints: number;
  exactPredictions: number;
  correctPredictions: number;
  name: string;
  id: string;
}>(scores: T[]) {
  return [...scores].sort((a, b) =>
    b.totalPoints - a.totalPoints ||
    b.exactPredictions - a.exactPredictions ||
    b.correctPredictions - a.correctPredictions ||
    a.name.localeCompare(b.name) ||
    a.id.localeCompare(b.id)
  );
}
