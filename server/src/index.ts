import cors from "cors";
import express from "express";
import { createServer } from "node:http";
import { port } from "./config";
import { prisma } from "./config/database";
import { askRouter } from "./routes/ask";
import { authRouter } from "./routes/auth";
import { chatRouter } from "./routes/chat";
import { matchesRouter } from "./routes/matches";
import { leaderboardRouter, predictionsRouter } from "./routes/predictions";
import { simulatorRouter } from "./routes/simulator";
import { startDemoSimulator } from "./services/simulator";
import { attachWebSocketServer } from "./services/websocket";

export const app = express();
app.use(cors());
app.use(express.json({ limit: "32kb" }));

app.get("/api/health", (_req, res) => {
	res.json({ status: "ok" });
});

app.use("/api/auth", authRouter);
app.use("/api/matches", matchesRouter);
app.use("/api/matches/:id/predictions", predictionsRouter);
app.use("/api/matches/:id/leaderboard", leaderboardRouter);
app.use("/api/matches/:id/chat", chatRouter);
app.use("/api/matches/:id/ask", askRouter);
app.use("/api/matches/:id/simulate", simulatorRouter);

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
	if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
		res.status(409).json({ error: "A record with these unique values already exists" });
		return;
	}
	console.error(error);
	res.status(500).json({ error: "Internal server error" });
});

const server = createServer(app);
attachWebSocketServer(server);

if (require.main === module) {
	server.listen(port, () => {
		console.log(`Krikbuzz API listening on port ${port}`);
		if (process.env.SIMULATOR_ENABLED !== "false") startDemoSimulator();
	});
	const shutdown = async () => {
		server.close();
		await prisma.$disconnect();
	};
	process.on("SIGINT", () => void shutdown());
	process.on("SIGTERM", () => void shutdown());
}
