"use client";

import Link from "next/link";
import { useState } from "react";
import { apiFetch, type BallEvent } from "../lib/api";
import { useAuthUser } from "../hooks/useAuth";

export default function AdminPanel() {
	const user = useAuthUser();
	const [runs, setRuns] = useState(0);
	const [wicket, setWicket] = useState(false);
	const [error, setError] = useState("");
	const [result, setResult] = useState<BallEvent | null>(null);
	const [busy, setBusy] = useState(false);

	async function simulate(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setBusy(true);
		setError("");
		setResult(null);
		try {
			const ball = await apiFetch<BallEvent>(
				"/api/matches/demo/simulate",
				{
					method: "POST",
					body: JSON.stringify({
						runs,
						extras: 0,
						wicket,
						...(wicket ? { dismissalType: "CAUGHT", fielder: "Long-on" } : {}),
						batsman: "Admin batter",
						bowler: "Admin bowler",
					}),
				},
				true,
			);
			setResult(ball);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "The delivery could not be recorded.");
		} finally {
			setBusy(false);
		}
	}

	return (
		<main className="admin-page">
			<div className="admin-heading">
				<p className="eyebrow">MATCH CONTROL</p>
				<h1>Admin console</h1>
				<p>Record a verified delivery for the live demo match.</p>
			</div>
			{user?.role !== "admin" ? (
				<section className="error-card">
					<h2>Admin access required</h2>
					<p>Sign in with an administrator account to record deliveries.</p>
					<Link className="button button-primary" href="/login">Sign in</Link>
				</section>
			) : (
				<section className="panel admin-form-panel">
					<div className="panel-heading"><div><p className="eyebrow">LIVE MATCH</p><h2>Submit a delivery</h2></div><span className="over-pill">DEMO</span></div>
					<form className="admin-form" onSubmit={simulate}>
						<label htmlFor="admin-runs">Batter runs</label>
						<select id="admin-runs" onChange={(event) => setRuns(Number(event.target.value))} value={runs}>
							{[0, 1, 2, 3, 4, 6].map((value) => <option key={value} value={value}>{value} {value === 1 ? "run" : "runs"}</option>)}
						</select>
						<label className="checkbox-field"><input checked={wicket} onChange={(event) => setWicket(event.target.checked)} type="checkbox" /> Wicket (caught)</label>
						<button className="button button-primary" disabled={busy} type="submit">{busy ? "Recording…" : "Record delivery"}</button>
					</form>
					{result && <p className="form-message success-text" role="status">Recorded ball {result.over}.{result.ball} — sequence {result.seq}.</p>}
					{error && <p className="form-message error-text" role="alert">{error}</p>}
				</section>
			)}
		</main>
	);
}
