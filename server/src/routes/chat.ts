import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/db";
import { auth, type AuthRequest } from "../middleware/auth";
import { moderateText } from "../services/ai";
import { ChatRateLimiter } from "../utils/chat";

export const chatRouter = Router();
export let broadcastChat: ((matchId: string, message: unknown) => void) | undefined;
export function setChatBroadcaster(fn: (matchId: string, message: unknown) => void) {
  broadcastChat = fn;
}

const rateLimiter = new ChatRateLimiter();
chatRouter.get("/:id/chat", async (req, res) => {
  const matchId = String(req.params.id);
  const since = typeof req.query.since === "string" ? new Date(req.query.since) : undefined;
  const take = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
  const messages = await prisma.chatMessage.findMany({
    where: { matchId, ...(since && Number.isFinite(since.getTime()) ? { createdAt: { gt: since } } : {}) },
    include: { user: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take,
  });
  res.json({
    messages: messages.reverse().map((message) => ({
      id: message.id,
      userId: message.userId,
      username: message.user.name,
      matchId: message.matchId,
      text: message.text,
      timestamp: message.createdAt,
    })),
  });
});

chatRouter.post("/:id/chat", auth(), async (req: AuthRequest, res) => {
  const matchId = String(req.params.id);
  const parsed = z.object({ text: z.string().trim().min(1).max(500) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Message must be 1-500 characters" });
  if (req.user!.role !== "FAN") return res.status(403).json({ error: "Fan access required" });
  const match = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true } });
  if (!match) return res.status(404).json({ error: "Match not found" });
  if (!rateLimiter.consume(req.user!.id, matchId)) {
    return res.status(429).json({ error: "Rate limit exceeded. Try again shortly." });
  }
  const moderation = await moderateText(parsed.data.text);
  if (!moderation.allowed) {
    return res.status(422).json({ error: moderation.reason || "Message violates chat guidelines" });
  }
  const message = await prisma.chatMessage.create({
    data: { matchId, userId: req.user!.id, text: parsed.data.text },
    include: { user: { select: { name: true } } },
  });
  const responseMessage = {
    id: message.id,
    userId: message.userId,
    username: message.user.name,
    matchId: message.matchId,
    text: message.text,
    timestamp: message.createdAt,
  };
  broadcastChat?.(matchId, { type: "chat", matchId, data: responseMessage });
  res.status(201).json({ message: responseMessage });
});
