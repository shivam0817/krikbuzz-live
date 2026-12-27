import type { Server as HttpServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { prisma } from "../config/db";

type Client = WebSocket & { matchId?: string; replaying?: boolean; replayBuffer?: unknown[] };

export function createWsServer(server: HttpServer) {
  const wss = new WebSocketServer({ server, path: "/ws" });
  wss.on("connection", async (socket: Client, req) => {
    const url = new URL(req.url || "", "http://localhost");
    socket.matchId = url.searchParams.get("matchId") || "demo";
    socket.replaying = true;
    socket.replayBuffer = [];
    const since = Number(url.searchParams.get("since") || 0);
    socket.send(JSON.stringify({ type: "connected", matchId: socket.matchId }));
    try {
      const missed = await prisma.ball.findMany({
        where: { matchId: socket.matchId, seq: { gt: since } },
        orderBy: { seq: "asc" },
      });
      const replayed = new Set(missed.map((ball) => ball.seq));
      const replayMessages: Array<Record<string, unknown> & { seq?: number }> = missed.map((ball) => ({
        type: "ball",
        seq: ball.seq,
        matchId: socket.matchId,
        data: ball,
      }));
      for (const message of socket.replayBuffer || []) {
        const buffered = message as Record<string, unknown> & { seq?: number };
        const seq = typeof buffered.seq === "number" ? buffered.seq : undefined;
        if (seq !== undefined && replayed.has(seq)) continue;
        if (seq !== undefined) replayed.add(seq);
        replayMessages.push(buffered);
      }
      replayMessages.sort((a, b) => (a.seq || 0) - (b.seq || 0));
      for (const message of replayMessages) socket.send(JSON.stringify(message));
      socket.replayBuffer = [];
      socket.replaying = false;
    } catch {
      socket.send(JSON.stringify({ type: "error", message: "Replay unavailable" }));
      socket.replaying = false;
    }
  });
  return {
    broadcast(matchId: string, message: unknown) {
      const payload = JSON.stringify(message);
      wss.clients.forEach((client) => {
        const c = client as Client;
        if (c.readyState === WebSocket.OPEN && c.matchId === matchId) {
          if (c.replaying) c.replayBuffer?.push(message);
          else c.send(payload);
        }
      });
    },
  };
}
