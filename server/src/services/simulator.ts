import { prisma } from "../config/db";
import { generateCommentary } from "./ai";
import { predictionBucket, predictionPoints } from "../utils/scoring";

export type DeliveryInput = {
  battingRuns?: number;
  wides?: number;
  noBalls?: number;
  wicket?: boolean;
};

export async function simulateDelivery(matchId: string, input: DeliveryInput = {}) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Match" WHERE "id" = ${matchId} FOR UPDATE`;
    const match = await tx.match.findUnique({ where: { id: matchId } });
    if (!match) throw new Error("Match not found");

    const outcome = input.battingRuns !== undefined
      ? { runs: input.battingRuns, battingRuns: input.battingRuns, wides: input.wides || 0, noBalls: input.noBalls || 0, wicket: input.wicket || false }
      : randomOutcome();
    const legalBall = outcome.wides === 0 && outcome.noBalls === 0;
    const last = await tx.ball.findFirst({ where: { matchId }, orderBy: { seq: "desc" }, select: { seq: true } });
    const seq = (last?.seq || 0) + 1;
    const ballNumber = legalBall ? (match.currentBall % 6) + 1 : match.currentBall || 1;
    const overNumber = match.currentOver || 1;
    const innings = await tx.innings.findUnique({ where: { matchId_innings: { matchId, innings: match.inningsId } } });
    if (!innings) throw new Error("Innings not found");

    const totalRuns = outcome.battingRuns + outcome.wides + outcome.noBalls;
    const nextLegalBalls = match.legalBalls + (legalBall ? 1 : 0);
    const nextWickets = match.wickets + (outcome.wicket ? 1 : 0);
    const nextRuns = match.runs + totalRuns;
    const nextOver = Math.floor(nextLegalBalls / 6) + 1;
    const nextBall = nextLegalBalls % 6;
    const completedOver = legalBall && nextBall === 0 && nextLegalBalls > 0
      ? Math.floor((nextLegalBalls - 1) / 6) + 1
      : null;

    const ball = await tx.ball.create({
      data: {
        matchId,
        inningsId: innings.id,
        seq,
        innings: match.inningsId,
        overNumber,
        ballNumber,
        runs: totalRuns,
        battingRuns: outcome.battingRuns,
        wides: outcome.wides,
        noBalls: outcome.noBalls,
        wicket: outcome.wicket,
        legalBall,
        striker: "S. Gill",
        bowler: "M. Starc",
      },
    });
    await tx.match.update({
      where: { id: matchId },
      data: { runs: nextRuns, wickets: nextWickets, legalBalls: nextLegalBalls, currentOver: nextOver, currentBall: nextBall },
    });
    await tx.innings.update({
      where: { id: innings.id },
      data: { runs: innings.runs + totalRuns, wickets: innings.wickets + (outcome.wicket ? 1 : 0), legalBalls: innings.legalBalls + (legalBall ? 1 : 0) },
    });

    if (completedOver !== null) {
      const overBalls = await tx.ball.findMany({ where: { matchId, innings: match.inningsId, overNumber: completedOver } });
      const actualRuns = overBalls.reduce((sum, item) => sum + item.runs, 0);
      const actualBucket = predictionBucket(actualRuns);
      const predictions = await tx.prediction.findMany({ where: { matchId, innings: match.inningsId, overNumber: completedOver, scored: false } });
      for (const prediction of predictions) {
        const points = predictionPoints(prediction.bucket, actualBucket);
        await tx.prediction.update({ where: { id: prediction.id }, data: { points, scored: true } });
        await tx.userScore.upsert({
          where: { userId_matchId: { userId: prediction.userId, matchId } },
          update: {
            totalPoints: { increment: points },
            correctPredictions: { increment: points === 10 ? 1 : 0 },
            exactPredictions: { increment: points === 10 ? 1 : 0 },
          },
          create: {
            userId: prediction.userId,
            matchId,
            totalPoints: points,
            correctPredictions: points === 10 ? 1 : 0,
            exactPredictions: points === 10 ? 1 : 0,
            totalPredictions: 1,
          },
        });
      }
    }
    return ball;
  }).then(async (ball) => {
    generateCommentary(ball).then((commentary) => prisma.ball.update({ where: { id: ball.id }, data: { commentary } }).catch(() => undefined));
    return ball;
  });
}

function randomOutcome() {
  const roll = Math.random();
  if (roll < 0.18) return { runs: 0, battingRuns: 0, wides: 0, noBalls: 0, wicket: false };
  if (roll < 0.38) return { runs: 1, battingRuns: 1, wides: 0, noBalls: 0, wicket: false };
  if (roll < 0.52) return { runs: 2, battingRuns: 2, wides: 0, noBalls: 0, wicket: false };
  if (roll < 0.58) return { runs: 3, battingRuns: 3, wides: 0, noBalls: 0, wicket: false };
  if (roll < 0.82) return { runs: 4, battingRuns: 4, wides: 0, noBalls: 0, wicket: false };
  if (roll < 0.92) return { runs: 6, battingRuns: 6, wides: 0, noBalls: 0, wicket: false };
  if (roll < 0.96) return { runs: 1, battingRuns: 0, wides: 1, noBalls: 0, wicket: false };
  if (roll < 0.985) return { runs: 1, battingRuns: 0, wides: 0, noBalls: 1, wicket: false };
  return { runs: 0, battingRuns: 0, wides: 0, noBalls: 0, wicket: true };
}

