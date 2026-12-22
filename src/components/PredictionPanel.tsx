"use client";

import Link from "next/link";
import { useState } from "react";
import { apiFetch, type MatchSummary } from "../lib/api";
import type { MatchBall } from "../hooks/useMatch";

const buckets = [
	{ value: "0-5", label: "0 — 5", detail: "A quiet over" },
	{ value: "6-10", label: "6 — 10", detail: "Keep it ticking" },
	{ value: "11+", label: "11+", detail: "Big over" },
] as const;

export default function PredictionPanel({
	match,
	balls,
	isAuthenticated,
}: {
	match: MatchSummary;
	balls: MatchBall[];
	isAuthenticated: boolean;
}) {
	const [bucket, setBucket] = useState<(typeof buckets)[number]["value"]>("6-10");
	const [message, setMessage] = useState("");
	const [busy, setBusy] = useState(false);
	const over = Math.floor(match.legalBalls / 6) + 1;
	const overStarted = balls.some((ball) => ball.innings === match.currentInnings && ball.over === over);
	const open = match.status === "LIVE" && match.legalBalls % 6 === 0 && !overStarted;

	async function submitPrediction(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setBusy(true);
		setMessage("");
		try {
			await apiFetch(
				`/api/matches/${encodeURIComponent(match.id)}/predictions`,
				{ method: "POST", body: JSON.stringify({ innings: match.currentInnings, over, bucket }) },
				true,
			);
			setMessage("Locked in. Good luck!");
		} catch (error) {
			setMessage(error instanceof Error ? error.message : "Could not save your prediction.");
		} finally {
			setBusy(false);
		}
	}

	return (
		<section className="panel" aria-labelledby="prediction-title">
			<div className="panel-heading">
				<div><p className="eyebrow">PLAY ALONG</p><h2 id="prediction-title">Predict the over</h2></div>
				<span className="over-pill">OVER {over}</span>
			</div>
			{open ? (
				<>
					<p className="panel-description">How many runs will {match.currentInnings % 2 === 1 ? match.teamA : match.teamB} score this over?</p>
					{isAuthenticated ? (
						<form onSubmit={submitPrediction}>
							<div className="bucket-options" role="group" aria-label="Choose a runs prediction">
								{buckets.map((option) => (
									<button
										aria-pressed={bucket === option.value}
										className={`bucket-option ${bucket === option.value ? "bucket-selected" : ""}`}
										key={option.value}
										onClick={() => setBucket(option.value)}
										type="button"
									>
										<strong>{option.label}</strong><span>{option.detail}</span>
									</button>
								))}
							</div>
							<button className="button button-primary full-button" disabled={busy} type="submit">
								{busy ? "Saving…" : "Lock my prediction"}
							</button>
						</form>
					) : (
						<div className="inline-notice">Log in to make your call. <Link href="/login">Sign in</Link></div>
					)}
				</>
			) : (
				<div className="locked-state">
					<span className="locked-badge">LOCKED</span>
					<p>{match.status === "LIVE" ? "Predictions lock as soon as the over begins." : "Predictions open when the match goes live."}</p>
				</div>
			)}
			{message && <p className="form-message" role="status">{message}</p>}
		</section>
	);
}
