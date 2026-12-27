import "dotenv/config";
import express from "express";
import cors from "cors";
import http from "http";
import { authRouter } from "./routes/auth";
import { matchRouter, setBallBroadcaster } from "./routes/matches";
import { predictionRouter } from "./routes/predictions";
import { chatRouter, setChatBroadcaster } from "./routes/chat";
import { askRouter } from "./routes/ask";
import { prisma } from "./config/db";
import { auth, admin, type AuthRequest } from "./middleware/auth";
import { createWsServer } from "./services/ws";
import { simulateDelivery } from "./services/simulator";

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN?.split(",") || true, credentials: true }));
app.use(express.json({ limit: "100kb" }));

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRouter);
app.use("/api/matches", matchRouter);
app.use("/api/matches", predictionRouter);
app.use("/api/matches", chatRouter);
app.use("/api/matches", askRouter);

app.post("/api/matches/:id/simulate", auth(), admin, async (req: AuthRequest, res) => {
  const matchId = String(req.params.id);
  try {
    if (matchId !== "demo") return res.status(404).json({ error: "Only the demo match can be simulated" });
    const ball = await simulateDelivery(matchId, req.body || {});
    broadcast.broadcast(matchId, { type: "ball", seq: ball.seq, matchId, data: ball });
    res.status(201).json({ ball });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "Simulation failed" });
  }
});

const server = http.createServer(app);
const broadcast = createWsServer(server);
setBallBroadcaster((matchId, message) => broadcast.broadcast(matchId, message));
setChatBroadcaster((matchId, message) => broadcast.broadcast(matchId, message));

if (process.env.SIMULATOR_ENABLED !== "false") {
  let running = false;
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const match = await prisma.match.findUnique({ where: { id: "demo" } });
      if (match) {
        const ball = await simulateDelivery("demo");
        broadcast.broadcast("demo", { type: "ball", seq: ball.seq, matchId: "demo", data: ball });
      }
    } catch (error) {
      console.error("Simulator error", error instanceof Error ? error.message : error);
    } finally {
      running = false;
    }
  }, Number(process.env.SIMULATOR_INTERVAL_MS || 2500)).unref();
}

const port = Number(process.env.PORT || 4000);
server.listen(port, () => console.log(`Krikbuzz API listening on port ${port}`));
