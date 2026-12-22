import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/database";
import { generateGroundedText } from "../services/ai";
import { isGroundedAnswer } from "../services/grounding";

export const askRouter = Router({ mergeParams: true });

askRouter.post("/", async (req, res, next) => {
  const parsed = z.object({ question: z.string().trim().min(1).max(500) }).strict().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "A question is required" });
    return;
  }
  const matchId = String((req.params as Record<string, string>).id);
  try {
    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }
    const question = parsed.data.question.toLowerCase();
    const asksTopScorer = /\b(top scorer|highest scorer|most runs)\b/.test(question);
    const asksScorecard = /\b(score|run rate|runs|wickets|overs?)\b/.test(question);
    let facts: Record<string, unknown>;
    let safeAnswer: string;
    if (asksTopScorer) {
      const scorers = await prisma.ball.groupBy({
        by: ["batsman"], where: { matchId, innings: match.currentInnings },
        _sum: { runs: true }, orderBy: { _sum: { runs: "desc" } }, take: 1,
      });
      if (!scorers[0]) {
        res.json({ answer: "I cannot verify a top scorer because no batting data is available yet." });
        return;
      }
      facts = { topScorer: scorers[0].batsman, runs: scorers[0]._sum.runs ?? 0, innings: match.currentInnings };
      safeAnswer = `Top scorer is ${scorers[0].batsman} with ${scorers[0]._sum.runs ?? 0} runs.`;
    } else if (asksScorecard) {
      const overs = `${Math.floor(match.legalBalls / 6)}.${match.legalBalls % 6}`;
      const runRate = match.legalBalls === 0 ? 0 : Number(((match.totalRuns * 6) / match.legalBalls).toFixed(2));
      facts = {
        teamA: match.teamA, teamB: match.teamB, innings: match.currentInnings,
        runs: match.totalRuns, wickets: match.wickets,
        overs, runRate,
      };
      safeAnswer = `${match.teamA} ${match.totalRuns}/${match.wickets} after ${overs} overs (run rate ${runRate}).`;
    } else {
      res.json({ answer: "I can only answer questions supported by this match's stored score and batting data." });
      return;
    }
    try {
      const answer = await generateGroundedText(
        "Answer the user's question concisely using only these verified match facts.",
        { question: parsed.data.question, facts },
      );
      res.json({ answer: answer && isGroundedAnswer(answer, facts) ? answer : safeAnswer });
    } catch (error) {
      console.error("Ask-match generation failed; returning verified facts:", error);
      res.json({ answer: safeAnswer });
    }
  } catch (error) {
    next(error);
  }
});
