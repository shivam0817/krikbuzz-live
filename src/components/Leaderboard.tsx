"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";

type Leader = { userId: string; name: string; points: number; predictions: number };

export default function Leaderboard({ matchId, refreshKey }: { matchId: string; refreshKey: number }) {
	const [leaders, setLeaders] = useState<Leader[]>([]);
	const [error, setError] = useState("");
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		let cancelled = false;
		void apiFetch<Leader[]>(`/api/matches/${encodeURIComponent(matchId)}/leaderboard`)
			.then((data) => {
				if (!cancelled) {
					setLeaders(data);
					setError("");
				}
			})
			.catch((cause: unknown) => {
				if (!cancelled) setError(cause instanceof Error ? cause.message : "Leaderboard unavailable.");
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => { cancelled = true; };
	}, [matchId, refreshKey]);

	return (
		<section className="panel" aria-labelledby="leaderboard-title">
			<div className="panel-heading">
				<div><p className="eyebrow">FAN STANDINGS</p><h2 id="leaderboard-title">Leaderboard</h2></div>
				<span className="trophy-mark" aria-hidden="true">TOP</span>
			</div>
			{loading ? <p className="state-text">Loading standings…</p> : error ? (
				<p className="error-text" role="status">{error}</p>
			) : leaders.length === 0 ? (
				<div className="empty-state compact-empty"><p>No predictions scored yet. Be the first to play.</p></div>
			) : (
				<ol className="leader-list">
					{leaders.slice(0, 8).map((leader, index) => (
						<li key={leader.userId}>
							<span className={`leader-rank ${index < 3 ? "leader-podium" : ""}`}>{String(index + 1).padStart(2, "0")}</span>
							<span className="leader-avatar" aria-hidden="true">{leader.name.trim().charAt(0).toUpperCase()}</span>
							<span className="leader-name">{leader.name}</span>
							<span className="leader-points">{leader.points}<small> pts</small></span>
						</li>
					))}
				</ol>
			)}
			<p className="leaderboard-footnote">10 points exact · 3 points one bucket away</p>
		</section>
	);
}
