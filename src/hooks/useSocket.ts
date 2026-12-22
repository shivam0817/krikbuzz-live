"use client";

import { useEffect, useRef, useState } from "react";
import { socketUrl } from "../lib/socket";
import type { BallEvent, ChatMessage } from "../lib/api";

export type MatchSocketMessage =
	| BallEvent
	| { type: "commentary"; seq: number; text: string }
	| { type: "chat"; message: ChatMessage };

export function useSocket(
	matchId: string,
	lastSeq: number,
	onMessage: (message: MatchSocketMessage) => void,
) {
	const lastSeqRef = useRef(lastSeq);
	const onMessageRef = useRef(onMessage);
	const [status, setStatus] = useState<"connecting" | "live" | "reconnecting">("connecting");

	useEffect(() => {
		lastSeqRef.current = Math.max(lastSeqRef.current, lastSeq);
		onMessageRef.current = onMessage;
	}, [lastSeq, onMessage]);

	useEffect(() => {
		if (!matchId) return;
		let socket: WebSocket | null = null;
		let retryTimer: ReturnType<typeof setTimeout> | null = null;
		let retry = 0;
		let active = true;

		const connect = () => {
			if (!active) return;
			setStatus(retry === 0 ? "connecting" : "reconnecting");
			socket = new WebSocket(socketUrl(matchId, lastSeqRef.current));

			socket.onopen = () => {
				retry = 0;
				setStatus("live");
			};
			socket.onmessage = (event) => {
				let message: MatchSocketMessage;
				try {
					message = JSON.parse(String(event.data)) as MatchSocketMessage;
				} catch (error) {
					console.error("Received an invalid live event:", error);
					return;
				}
				if (message.type === "ball") {
					if (!Number.isSafeInteger(message.seq)) return;
					if (message.seq <= lastSeqRef.current) return;
					if (message.seq !== lastSeqRef.current + 1) {
						socket?.close();
						return;
					}
					lastSeqRef.current = message.seq;
				}
				onMessageRef.current(message);
			};
			socket.onerror = () => socket?.close();
			socket.onclose = () => {
				if (!active) return;
				setStatus("reconnecting");
				retry += 1;
				retryTimer = setTimeout(connect, Math.min(1000 * 2 ** Math.min(retry, 5), 15_000));
			};
		};

		connect();
		return () => {
			active = false;
			if (retryTimer) clearTimeout(retryTimer);
			socket?.close();
		};
	}, [matchId]);

	return status;
}
