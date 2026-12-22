import type { Server } from "node:http";
import type { IncomingMessage } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import { prisma } from "../config/database";
import { drainContiguousEvents } from "./sequence";

type BallEvent = {
	type: "ball";
	seq: number;
	matchId: string;
	innings: number;
	over: number;
	ball: number;
	runs: number;
	wicket: boolean;
	legal: boolean;
	dismissalType?: string | null;
};

type ClientState = {
	socket: WebSocket;
	lastSeq: number;
	replaying: boolean;
	buffer: Map<number, BallEvent>;
	pendingMessages: Record<string, unknown>[];
};

const subscriptions = new Map<string, Set<ClientState>>();
const replayQueries = new Map<string, Promise<BallEvent[]>>();

function toBallEvent(ball: {
	seq: number;
	matchId: string;
	innings: number;
	overNumber: number;
	ballNumber: number;
	runs: number;
	extras: number;
	wicket: boolean;
	isLegal: boolean;
	dismissalType: string | null;
}): BallEvent {
	return {
		type: "ball",
		seq: ball.seq,
		matchId: ball.matchId,
		innings: ball.innings,
		over: ball.overNumber,
		ball: ball.ballNumber,
		runs: ball.runs + ball.extras,
		wicket: ball.wicket,
		legal: ball.isLegal,
		dismissalType: ball.dismissalType,
	};
}

function loadReplay(matchId: string, since: number): Promise<BallEvent[]> {
	const key = `${matchId}:${since}`;
	const pending = replayQueries.get(key);
	if (pending) return pending;

	const query = prisma.ball.findMany({
		where: { matchId, seq: { gt: since } },
		orderBy: { seq: "asc" },
		select: {
			seq: true, matchId: true, innings: true, overNumber: true,
			ballNumber: true, runs: true, extras: true, wicket: true,
			isLegal: true, dismissalType: true,
		},
	}).then((balls) => balls.map(toBallEvent));
	replayQueries.set(key, query);
	void query.then(
		() => { if (replayQueries.get(key) === query) replayQueries.delete(key); },
		() => { if (replayQueries.get(key) === query) replayQueries.delete(key); },
	);
	return query;
}

function flush(state: ClientState) {
	for (const event of drainContiguousEvents(state.lastSeq, state.buffer)) {
		if (state.socket.readyState !== WebSocket.OPEN) return;
		state.socket.send(JSON.stringify(event));
		state.lastSeq = event.seq;
	}
	if (state.replaying) return;

	for (let index = 0; index < state.pendingMessages.length;) {
		const message = state.pendingMessages[index];
		const seq = typeof message.seq === "number" ? message.seq : null;
		if (seq !== null && seq > state.lastSeq) {
			index += 1;
			continue;
		}
		if (state.socket.readyState !== WebSocket.OPEN) return;
		state.socket.send(JSON.stringify(message));
		state.pendingMessages.splice(index, 1);
	}
}

export function broadcastBall(ball: Parameters<typeof toBallEvent>[0]) {
	const event = toBallEvent(ball);
	for (const state of subscriptions.get(event.matchId) ?? []) {
		if (event.seq > state.lastSeq) state.buffer.set(event.seq, event);
		if (!state.replaying) flush(state);
	}
}

export function broadcastMatchMessage(matchId: string, message: Record<string, unknown>) {
	for (const state of subscriptions.get(matchId) ?? []) {
		state.pendingMessages.push(message);
		if (!state.replaying) flush(state);
	}
}

export function attachWebSocketServer(server: Server) {
	const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });

	server.on("upgrade", (request, socket, head) => {
		const url = new URL(request.url ?? "/", "http://localhost");
		if (url.pathname !== "/ws") {
			socket.destroy();
			return;
		}

		wss.handleUpgrade(request, socket, head, (client) => {
			wss.emit("connection", client, request);
		});
	});

	wss.on("connection", async (socket: WebSocket, request: IncomingMessage) => {
		const url = new URL(request.url ?? "/", "http://localhost");
		const matchId = url.searchParams.get("matchId");
		const sinceValue = url.searchParams.get("since") ?? "0";
		const since = Number(sinceValue);
		if (!matchId || !Number.isSafeInteger(since) || since < 0) {
			socket.close(1008, "Valid matchId and since are required");
			return;
		}

		const state: ClientState = {
			socket,
			lastSeq: since,
			replaying: true,
			buffer: new Map(),
			pendingMessages: [],
		};
		const clients = subscriptions.get(matchId) ?? new Set<ClientState>();
		clients.add(state);
		subscriptions.set(matchId, clients);

		try {
			const missed = await loadReplay(matchId, since);
			for (const event of missed) {
				if (event.seq > state.lastSeq) state.buffer.set(event.seq, event);
			}
			state.replaying = false;
			flush(state);
		} catch {
			socket.close(1011, "Unable to replay match events");
		}

		socket.on("close", () => {
			clients.delete(state);
			if (clients.size === 0) subscriptions.delete(matchId);
		});
	});

	return wss;
}
