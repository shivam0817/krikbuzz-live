import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/db";
import { auth, admin, type AuthRequest } from "../middleware/auth";
import { generateCommentary, moderateText } from "../services/ai";

export const matchRouter = Router();
export let broadcastBall: ((matchId: string, message: unknown) => void) | undefined;
export function setBallBroadcaster(fn: (matchId: string, message: unknown) => void) {
  broadcastBall = fn;
}

async function scoreCard(matchId: string) {
  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match) return null;
  const innings = await prisma.innings.findUnique({ where: { matchId_innings: { matchId, innings: match.inningsId } } });
  const balls = await prisma.ball.findMany({ where: { matchId }, orderBy: { seq: "desc" }, take: 12 });
  return {
    id: match.id,
    name: match.name,
    teamA: match.teamA,
    teamB: match.teamB,
    status: match.status,
    currentInnings: match.inningsId,
    score: match.runs,
    wickets: match.wickets,
    legalBalls: match.legalBalls,
    overs: `${Math.floor(match.legalBalls / 6)}.${match.legalBalls % 6}`,
    runRate: match.legalBalls ? ((match.runs / match.legalBalls) * 6).toFixed(2) : "0.00",
    currentOver: match.currentOver,
    battingTeam: innings?.battingTeam,
    recentBalls: balls.reverse(),
  };
}

matchRouter.get("/", async (_req, res) => {
  const matches = await prisma.match.findMany({ orderBy: { createdAt: "asc" } });
  res.json({ matches: await Promise.all(matches.map((m) => scoreCard(m.id))) });
});

matchRouter.get("/:id", async (req, res) => {
  const match = await scoreCard(String(req.params.id));
  if (!match) return res.status(404).json({ error: "Match not found" });
  res.json(match);
});

matchRouter.get("/:id/balls", async (req, res) => {
  const matchId = String(req.params.id);
  const since = Number(req.query.since || 0);
  const balls = await prisma.ball.findMany({
    where: { matchId, seq: { gt: Number.isFinite(since) ? since : 0 } },
    orderBy: { seq: "asc" },
  });
  res.json({ balls });
});
