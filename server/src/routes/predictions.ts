import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/database";
import { requireAuth } from "../middleware/auth";

export const predictionsRouter = Router({ mergeParams: true });
export const leaderboardRouter = Router({ mergeParams: true });

const predictionSchema = z.object({
  innings: z.number().int().positive().optional(),
  over: z.number().int().positive().optional(),
  overNumber: z.number().int().positive().optional(),
  bucket: z.enum(["0-5", "6-10", "11+"]),
}).strict().refine((value) => value.over !== undefined || value.overNumber !== undefined, {
  message: "over is required",
  path: ["over"],
});

predictionsRouter.post("/", requireAuth, async (req, res, next) => {
  const parsed = predictionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid prediction", details: parsed.error.flatten() });
    return;
  }
  const matchId = String((req.params as Record<string, string>).id);
  try {
    const prediction = await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM matches WHERE id = ${matchId} FOR UPDATE
      `;
      if (locked.length === 0) return { error: "NOT_FOUND" as const };

      const match = await tx.match.findUniqueOrThrow({ where: { id: matchId } });
      if (match.status !== "LIVE") return { error: "NOT_LIVE" as const };

      const innings = parsed.data.innings ?? match.currentInnings;
      const overNumber = parsed.data.over ?? parsed.data.overNumber!;
      const nextOver = Math.floor(match.legalBalls / 6) + 1;
      if (innings !== match.currentInnings || overNumber !== nextOver) {
        return { error: "NOT_NEXT_OVER" as const };
      }

      const deliveriesInOver = await tx.ball.count({ where: { matchId, innings, overNumber } });
      if (deliveriesInOver > 0 || match.legalBalls % 6 !== 0) {
        return { error: "LOCKED" as const };
      }

      const created = await tx.prediction.create({
        data: { userId: req.user!.id, matchId, innings, overNumber, bucket: parsed.data.bucket },
      });
      return { prediction: created };
    });
    if ("error" in prediction) {
      if (prediction.error === "NOT_FOUND") {
        res.status(404).json({ error: "Match not found" });
      } else if (prediction.error === "NOT_LIVE") {
        res.status(409).json({ error: "Predictions are only open during a live match" });
      } else if (prediction.error === "NOT_NEXT_OVER") {
        res.status(409).json({ error: "Prediction must target the next over" });
      } else {
        res.status(409).json({ error: "Predictions lock when the over begins" });
      }
      return;
    }
    res.status(201).json({ prediction: prediction.prediction });
  } catch (error) {
    next(error);
  }
});

leaderboardRouter.get("/", async (req, res, next) => {
  const matchId = String((req.params as Record<string, string>).id);
  try {
    const [match, predictions, overCounts] = await Promise.all([
      prisma.match.findUnique({ where: { id: matchId }, select: { status: true } }),
      prisma.prediction.findMany({
      where: { matchId },
      include: { user: { select: { id: true, name: true } } },
      }),
      prisma.ball.groupBy({
        by: ["innings", "overNumber"],
        where: { matchId, isLegal: true },
        _count: { _all: true },
      }),
    ]);
    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }
    const legalBallsByOver = new Map(overCounts.map((over) => [
      `${over.innings}:${over.overNumber}`,
      over._count._all,
    ]));
    const scores = new Map<string, { userId: string; name: string; points: number; predictions: number }>();
    for (const prediction of predictions) {
      const entry = scores.get(prediction.userId) ?? {
        userId: prediction.userId, name: prediction.user.name, points: 0, predictions: 0,
      };
      const overBallCount = legalBallsByOver.get(`${prediction.innings}:${prediction.overNumber}`) ?? 0;
      if (overBallCount >= 6 || (match.status === "COMPLETED" && overBallCount > 0)) {
        entry.points += prediction.points;
        entry.predictions += 1;
      }
      scores.set(prediction.userId, entry);
    }
    res.json([...scores.values()].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name)));
  } catch (error) {
    next(error);
  }
});
