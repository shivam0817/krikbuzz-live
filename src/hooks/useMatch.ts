"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, type BallEvent, type MatchSummary } from "../lib/api";

export type MatchBall = BallEvent & {
	commentary: string | null;
};

async function fetchMatchData(matchId: string) {
	return Promise.all([
		apiFetch<MatchSummary>(`/api/matches/${encodeURIComponent(matchId)}`),
		apiFetch<{ balls: MatchBall[] }>(`/api/matches/${encodeURIComponent(matchId)}/balls?since=0`),
	]);
}

function scoreFromBalls(match: MatchSummary, balls: MatchBall[]): MatchSummary {
	const totalRuns = balls.reduce((total, ball) => total + ball.runs, 0);
	const wickets = balls.reduce((total, ball) => total + Number(ball.wicket), 0);
	const legalBalls = balls.reduce((total, ball) => total + Number(ball.legal), 0);
	return {
		...match,
		totalRuns,
		wickets,
		legalBalls,
		overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
		runRate: legalBalls === 0 ? 0 : Number(((totalRuns * 6) / legalBalls).toFixed(2)),
		lastSixBalls: balls.slice(-6).map((ball) => ({
			seq: ball.seq,
			over: ball.over,
			ball: ball.ball,
			runs: ball.runs,
			wicket: ball.wicket,
			legal: ball.legal,
		})),
	};
}

export function useMatch(matchId: string) {
	const [match, setMatch] = useState<MatchSummary | null>(null);
	const [balls, setBalls] = useState<MatchBall[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		void fetchMatchData(matchId)
			.then(([matchData, ballData]) => {
				if (cancelled) return;
				setMatch(scoreFromBalls(matchData, ballData.balls));
				setBalls(ballData.balls);
			})
			.catch((cause: unknown) => {
				if (!cancelled) setError(cause instanceof Error ? cause.message : "Could not load this match.");
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => { cancelled = true; };
	}, [matchId]);

	const refresh = useCallback(() => {
		setLoading(true);
		setError(null);
		void fetchMatchData(matchId)
			.then(([matchData, ballData]) => {
				setMatch(scoreFromBalls(matchData, ballData.balls));
				setBalls(ballData.balls);
			})
			.catch((cause: unknown) => {
				setError(cause instanceof Error ? cause.message : "Could not load this match.");
			})
			.finally(() => setLoading(false));
	}, [matchId]);

	const addBall = useCallback((event: BallEvent) => {
		setBalls((current) => {
			if (current.some((ball) => ball.seq === event.seq)) return current;
			return [...current, { ...event, commentary: event.commentary ?? null }].slice(-60);
		});
		setMatch((current) => {
			if (!current || event.matchId !== current.id) return current;
			const legalBalls = current.legalBalls + Number(event.legal);
			const totalRuns = current.totalRuns + event.runs;
			const lastSixBalls = [
				...current.lastSixBalls,
				{ seq: event.seq, over: event.over, ball: event.ball, runs: event.runs, wicket: event.wicket, legal: event.legal },
			].slice(-6);
			return {
				...current,
				totalRuns,
				wickets: current.wickets + Number(event.wicket),
				legalBalls,
				overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
				runRate: legalBalls === 0 ? 0 : Number(((totalRuns * 6) / legalBalls).toFixed(2)),
				lastSixBalls,
			};
		});
	}, []);

	const addCommentary = useCallback((seq: number, text: string) => {
		setBalls((current) => current.map((ball) => ball.seq === seq ? { ...ball, commentary: text } : ball));
	}, []);

	return { match, balls, loading, error, refresh, addBall, addCommentary };
}
