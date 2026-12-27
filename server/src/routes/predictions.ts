import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/db";
import { auth, type AuthRequest } from "../middleware/auth";
import { rankScores } from "../utils/scoring";

export const predictionRouter = Router();

predictionRouter.get("/:id/leaderboard", async (req, res) => {
  const matchId = String(req.params.id);
  const scores = await prisma.userScore.findMany({
    where: { matchId },
    include: { user: { select: { id: true, name: true } } },
  });
  const ranked = rankScores(scores.map((score) => ({
    id: score.user.id,
    name: score.user.name,
    totalPoints: score.totalPoints,
    exactPredictions: score.exactPredictions,
    correctPredictions: score.correctPredictions,
    totalPredictions: score.totalPredictions,
  })));
  res.json({
    leaderboard: ranked.map((score, index) => ({
      rank: index + 1,
      name: score.name,
      totalPoints: score.totalPoints,
      correctPredictions: score.correctPredictions,
      exactPredictions: score.exactPredictions,
      totalPredictions: score.totalPredictions,
    })),
  });
});

predictionRouter.post("/:id/predictions", auth(), async (req: AuthRequest, res) => {
  const matchId = String(req.params.id);
  const parsed = z.object({
    innings: z.number().int().positive(),
    over: z.number().int().nonnegative(),
    bucket: z.enum(["0-5", "6-10", "11+"]),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid prediction" });
  try {
    const prediction = await prisma.$transaction(async (tx) => {
      const match = await tx.match.findUnique({ where: { id: matchId } });
      if (!match) throw Object.assign(new Error("Match not found"), { status: 404 });
      if (match.status !== "LIVE") throw Object.assign(new Error("Match is not accepting predictions"), { status: 409 });
      if (parsed.data.innings !== match.inningsId) throw Object.assign(new Error("Prediction must be for the current innings"), { status: 409 });
      if (parsed.data.over < match.currentOver) throw Object.assign(new Error("Prediction is locked for a past over"), { status: 409 });
      if (parsed.data.over !== match.currentOver) throw Object.assign(new Error("Only the upcoming over can accept predictions"), { status: 409 });
      const lockSeq = await tx.ball.count({
        where: { matchId: match.id, innings: parsed.data.innings, overNumber: parsed.data.over },
      });
      if (lockSeq > 0) throw Object.assign(new Error("Prediction is locked"), { status: 409 });
      const existing = await tx.prediction.findUnique({
        where: { userId_matchId_innings_overNumber: { userId: req.user!.id, matchId: match.id, innings: parsed.data.innings, overNumber: parsed.data.over } },
      });
      if (existing) throw Object.assign(new Error("Prediction already submitted"), { status: 409 });
      const prediction = await tx.prediction.create({
        data: { userId: req.user!.id, matchId: match.id, innings: parsed.data.innings, overNumber: parsed.data.over, bucket: parsed.data.bucket },
      });
      await tx.userScore.upsert({
        where: { userId_matchId: { userId: req.user!.id, matchId } },
        update: { totalPredictions: { increment: 1 } },
        create: { userId: req.user!.id, matchId, totalPredictions: 1 },
      });
      return prediction;
    });
    res.status(201).json({ prediction });
  } catch (error: any) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    if (error.code === "P2002") return res.status(409).json({ error: "Prediction already submitted" });
    res.status(500).json({ error: "Could not save prediction" });
  }
});
