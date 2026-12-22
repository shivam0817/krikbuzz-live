import { Router } from "express";
import { prisma } from "../config/database";
import { formatOvers } from "../services/scoring";

export const matchesRouter = Router();

matchesRouter.get("/", async (_req, res, next) => {
  try {
    const matches = await prisma.match.findMany({
      orderBy: { createdAt: "desc" },
      include: { balls: { orderBy: { seq: "desc" }, take: 6 } },
    });
    res.json(matches.map(({ balls, ...match }) => ({
      ...match,
      overs: formatOvers(match.legalBalls),
      runRate: match.legalBalls === 0 ? 0 : Number(((match.totalRuns * 6) / match.legalBalls).toFixed(2)),
      lastSixBalls: balls.reverse().map((ball) => ({
        seq: ball.seq, over: ball.overNumber, ball: ball.ballNumber,
        runs: ball.runs + ball.extras, wicket: ball.wicket, legal: ball.isLegal,
      })),
    })));
  } catch (error) {
    next(error);
  }
});

matchesRouter.get("/:id", async (req, res, next) => {
  try {
    const match = await prisma.match.findUnique({
      where: { id: String(req.params.id) },
      include: { balls: { orderBy: { seq: "desc" }, take: 6 } },
    });
    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }
    const { balls, ...summary } = match;
    res.json({
      ...summary,
      overs: formatOvers(match.legalBalls),
      runRate: match.legalBalls === 0 ? 0 : Number(((match.totalRuns * 6) / match.legalBalls).toFixed(2)),
      lastSixBalls: balls.reverse().map((ball) => ({
        seq: ball.seq, over: ball.overNumber, ball: ball.ballNumber,
        runs: ball.runs + ball.extras, wicket: ball.wicket, legal: ball.isLegal,
      })),
    });
  } catch (error) {
    next(error);
  }
});

matchesRouter.get("/:id/balls", async (req, res, next) => {
  const matchId = String(req.params.id);
  const since = Number(req.query.since ?? 0);
  if (!Number.isSafeInteger(since) || since < 0) {
    res.status(400).json({ error: "since must be a non-negative integer" });
    return;
  }
  try {
    const balls = await prisma.ball.findMany({
      where: { matchId, seq: { gt: since } },
      orderBy: { seq: "asc" },
      include: {
        commentary: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { text: true },
        },
      },
    });
    res.json({ balls: balls.map((ball) => ({
      type: "ball", seq: ball.seq, matchId: ball.matchId, innings: ball.innings,
      over: ball.overNumber, ball: ball.ballNumber, runs: ball.runs + ball.extras,
      wicket: ball.wicket, legal: ball.isLegal, batsman: ball.batsman,
      bowler: ball.bowler, commentary: ball.commentary[0]?.text ?? null,
    })) });
  } catch (error) {
    next(error);
  }
});
