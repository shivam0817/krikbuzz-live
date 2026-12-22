import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/database";
import { requireAuth } from "../middleware/auth";
import { broadcastMatchMessage } from "../services/websocket";
import { isAbusiveMessage } from "../services/moderation";

export const chatRouter = Router({ mergeParams: true });
const recentMessages = new Map<string, number[]>();

chatRouter.get("/", async (req, res, next) => {
  const matchId = String((req.params as Record<string, string>).id);
  try {
    const messages = await prisma.chatMessage.findMany({
      where: { matchId, moderationStatus: "APPROVED" },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { user: { select: { id: true, name: true } } },
    });
    res.json(messages.reverse().map((message) => ({
      id: message.id,
      userId: message.userId,
      matchId: message.matchId,
      name: message.user.name,
      text: message.text,
      createdAt: message.createdAt,
    })));
  } catch (error) {
    next(error);
  }
});

chatRouter.post("/", requireAuth, async (req, res, next) => {
  const parsed = z.object({ text: z.string().trim().min(1).max(500) }).strict().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Message must be between 1 and 500 characters" });
    return;
  }
  const now = Date.now();
  const recent = (recentMessages.get(req.user!.id) ?? []).filter((timestamp) => now - timestamp < 10_000);
  if (recent.length >= 5) {
    res.status(429).json({ error: "Maximum 5 messages per 10 seconds" });
    return;
  }
  recent.push(now);
  recentMessages.set(req.user!.id, recent);
  const matchId = String((req.params as Record<string, string>).id);

  try {
    if (!(await prisma.match.findUnique({ where: { id: matchId }, select: { id: true } }))) {
      res.status(404).json({ error: "Match not found" });
      return;
    }
    let abusive: boolean;
    try {
      abusive = await isAbusiveMessage(parsed.data.text);
    } catch (error) {
      console.error("Chat moderation failed:", error);
      res.status(503).json({ error: "Message moderation is temporarily unavailable" });
      return;
    }
    if (abusive) {
      res.status(422).json({ error: "Message was rejected by moderation" });
      return;
    }
    const message = await prisma.chatMessage.create({
      data: { userId: req.user!.id, matchId, text: parsed.data.text, moderationStatus: "APPROVED" },
      include: { user: { select: { id: true, name: true } } },
    });
    const response = {
      id: message.id, userId: message.userId, matchId: message.matchId,
      name: message.user.name, text: message.text, createdAt: message.createdAt,
    };
    broadcastMatchMessage(message.matchId, { type: "chat", message: response });
    res.status(201).json(response);
  } catch (error) {
    next(error);
  }
});
