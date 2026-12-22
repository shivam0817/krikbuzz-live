"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AskMatch from "./AskMatch";
import BallFeed from "./BallFeed";
import FanChat from "./FanChat";
import Leaderboard from "./Leaderboard";
import MatchStats from "./MatchStats";
import PredictionPanel from "./PredictionPanel";
import Scoreboard from "./Scoreboard";
import { useMatch } from "../hooks/useMatch";
import { useAuthUser } from "../hooks/useAuth";
import { useSocket, type MatchSocketMessage } from "../hooks/useSocket";
import { apiFetch, type ChatMessage } from "../lib/api";

function fetchChatHistory(matchId: string) {
	return apiFetch<ChatMessage[]>(`/api/matches/${encodeURIComponent(matchId)}/chat`);
}

export default function MatchCentre({ matchId }: { matchId: string }) {
	const { match, balls, loading, error, refresh, addBall, addCommentary } = useMatch(matchId);
	const user = useAuthUser();
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [chatError, setChatError] = useState("");
	const [refreshKey, setRefreshKey] = useState(0);
	const latestSeq = balls.length ? balls[balls.length - 1].seq : 0;

	const mergeMessages = useCallback((incoming: ChatMessage[]) => {
		setMessages((current) => {
			const byId = new Map(current.map((message) => [message.id, message]));
			for (const message of incoming) byId.set(message.id, message);
			return [...byId.values()]
				.sort((left, right) => left.createdAt.localeCompare(right.createdAt))
				.slice(-50);
		});
	}, []);

	useEffect(() => {
		let cancelled = false;
		void fetchChatHistory(matchId)
			.then((items) => {
				if (!cancelled) {
					mergeMessages(items);
					setChatError("");
				}
			})
			.catch((cause: unknown) => {
				if (!cancelled) setChatError(cause instanceof Error ? cause.message : "Chat history is unavailable.");
			});
		return () => { cancelled = true; };
	}, [matchId, mergeMessages]);

	const receiveMessage = useCallback((message: MatchSocketMessage) => {
		if (message.type === "ball") {
			addBall(message);
			if (message.legal && message.ball === 6) setRefreshKey((key) => key + 1);
		} else if (message.type === "commentary") {
			addCommentary(message.seq, message.text);
		} else if (message.type === "chat") {
			mergeMessages([message.message]);
		}
	}, [addBall, addCommentary, mergeMessages]);

	const connection = useSocket(match && match.id === matchId && !loading && !error ? matchId : "", latestSeq, receiveMessage);

	useEffect(() => {
		if (connection !== "live") return;
		let cancelled = false;
		void fetchChatHistory(matchId)
			.then((items) => {
				if (!cancelled) {
					mergeMessages(items);
					setChatError("");
				}
			})
			.catch((cause: unknown) => {
				if (!cancelled) setChatError(cause instanceof Error ? cause.message : "Chat history is unavailable.");
			});
		return () => { cancelled = true; };
	}, [connection, matchId, mergeMessages]);

	if (loading) {
		return <main className="page-shell"><div className="loading-card" role="status">Loading the live match centre…</div></main>;
	}

	if (error || !match) {
		return (
			<main className="page-shell">
				<div className="error-card">
					<p className="eyebrow">MATCH CENTRE</p>
					<h1>We can’t load this match right now.</h1>
					<p>{error ?? "This match could not be found."}</p>
					<div className="error-actions">
						<button className="button button-primary" onClick={() => void refresh()}>Try again</button>
						<Link className="button button-quiet" href="/">Back to home</Link>
					</div>
				</div>
			</main>
		);
	}

	return (
		<main className="page-shell" id="match-centre">
			<div className="section-intro">
				<div><p className="eyebrow">THE GAME, AS IT HAPPENS</p><h1>Match centre</h1></div>
				<p>Every ball. Every fan. In the moment.</p>
			</div>
			<Scoreboard connection={connection} match={match} />
			<div className="content-grid">
				<div className="content-main">
					<BallFeed balls={balls} />
					<AskMatch matchId={matchId} />
				</div>
				<aside className="content-side" aria-label="Fan features">
					<PredictionPanel
						balls={balls}
						isAuthenticated={Boolean(user)}
						match={match}
					/>
					<Leaderboard matchId={matchId} refreshKey={refreshKey} />
					<MatchStats match={match} />
					<FanChat
						isAuthenticated={Boolean(user)}
						matchId={matchId}
						messages={messages}
						onSent={(message) => mergeMessages([message])}
					/>
					{chatError && <p className="error-text" role="status">{chatError}</p>}
				</aside>
			</div>
		</main>
	);
}
