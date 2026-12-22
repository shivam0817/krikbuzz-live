import assert from "node:assert/strict";
import { describe, it } from "node:test";
import WebSocket from "ws";

const enabled = process.env.WS_LOAD_TEST === "1";

describe("WebSocket fan-out load", () => {
	it("delivers a new ball to 50 connected clients within one second", { skip: !enabled }, async () => {
		const wsBase = process.env.WS_LOAD_URL ?? "ws://127.0.0.1:4000";
		const token = process.env.WS_LOAD_ADMIN_TOKEN;
		const matchId = process.env.WS_LOAD_MATCH_ID ?? "demo";
		assert.ok(token, "WS_LOAD_ADMIN_TOKEN must contain an admin JWT");
		const apiBase = wsBase.replace(/^ws(s?):/, "http$1:");
		const historyResponse = await fetch(`${apiBase}/api/matches/${encodeURIComponent(matchId)}/balls?since=0`);
		assert.equal(historyResponse.status, 200);
		const history = await historyResponse.json() as { balls: Array<{ seq: number }> };
		const since = Math.max(0, ...history.balls.map((ball) => ball.seq));
		const clients = Array.from({ length: 50 }, () => new WebSocket(
			`${wsBase}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`,
		));

		try {
			await Promise.all(clients.map((client) => new Promise<void>((resolve, reject) => {
				const timer = setTimeout(() => reject(new Error("WebSocket client connection timed out")), 5000);
				client.once("open", () => { clearTimeout(timer); resolve(); });
				client.once("error", (error) => { clearTimeout(timer); reject(error); });
			})));

			const receivedAt = clients.map((client) => new Promise<number>((resolve, reject) => {
				const timer = setTimeout(() => reject(new Error("Client did not receive the simulated ball")), 5000);
				client.once("message", (data) => {
					clearTimeout(timer);
					const event = JSON.parse(data.toString()) as { seq: number; type: string };
					if (event.type !== "ball" || event.seq !== since + 1) {
						reject(new Error(`Unexpected event ${JSON.stringify(event)}`));
						return;
					}
					resolve(performance.now());
				});
			}));
			const startedAt = performance.now();
			const simulateResponse = await fetch(`${apiBase}/api/matches/${encodeURIComponent(matchId)}/simulate`, {
				method: "POST",
				headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
				body: JSON.stringify({ runs: 0, extras: 0, batsman: "Load test batter", bowler: "Load test bowler" }),
			});
			assert.equal(simulateResponse.status, 201);
			const received = await Promise.all(receivedAt);
			assert.ok(Math.max(...received) - startedAt < 1000, "all 50 clients should receive the ball within 1 second");
		} finally {
			for (const client of clients) client.close();
		}
	});
});