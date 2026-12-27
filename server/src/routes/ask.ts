import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/db";
import { GoogleGenerativeAI } from "@google/generative-ai";

export const askRouter = Router();

askRouter.post("/:id/ask", async (req, res) => {
  const matchId = String(req.params.id);
  const parsed = z.object({ question: z.string().trim().min(3).max(300) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Question must be 3-300 characters" });
  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match) return res.status(404).json({ error: "Match not found" });
  const innings = await prisma.innings.findUnique({ where: { matchId_innings: { matchId: match.id, innings: match.inningsId } } });
  const balls = await prisma.ball.findMany({ where: { matchId: match.id, innings: match.inningsId } });
  const top = new Map<string, number>();
  for (const ball of balls) top.set(ball.striker, (top.get(ball.striker) || 0) + ball.battingRuns);
  const topScorer = [...top.entries()].sort((a, b) => b[1] - a[1])[0];
  const sixes = balls.filter((b) => b.battingRuns === 6).length;
  const overs = `${Math.floor(match.legalBalls / 6)}.${match.legalBalls % 6}`;
  const rr = match.legalBalls ? ((match.runs / match.legalBalls) * 6).toFixed(2) : "0.00";
  const question = parsed.data.question.toLowerCase();
  let answer: string | null = null;
  if (/wicket|fallen/.test(question)) answer = `${match.wickets} wicket${match.wickets === 1 ? "" : "s"} have fallen.`;
  if (/run rate|rate/.test(question)) answer = `The current run rate is ${rr}.`;
  if (/current score|score/.test(question)) answer = `${innings?.battingTeam || match.teamA} are ${match.runs}/${match.wickets} in ${overs} overs.`;
  if (/top scorer|most runs|highest scorer/.test(question)) answer = topScorer ? `${topScorer[0]} is the top scorer with ${topScorer[1]} runs.` : "I don't have enough match data to answer that question.";
  if (/six/.test(question)) answer = `${sixes} six${sixes === 1 ? "" : "es"} have been scored.`;
  if (/overs|completed/.test(question)) answer = `${Math.floor(match.legalBalls / 6)} overs are completed.`;
  if (!answer) answer = "I don't have enough match data to answer that question.";
  res.json({ answer });
});
