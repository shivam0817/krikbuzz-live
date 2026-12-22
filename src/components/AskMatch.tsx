"use client";

import { useState } from "react";
import { apiFetch } from "../lib/api";

export default function AskMatch({ matchId }: { matchId: string }) {
	const [question, setQuestion] = useState("");
	const [answer, setAnswer] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	async function ask(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setBusy(true);
		setAnswer("");
		setError("");
		try {
			const result = await apiFetch<{ answer: string }>(
				`/api/matches/${encodeURIComponent(matchId)}/ask`,
				{ method: "POST", body: JSON.stringify({ question }) },
			);
			setAnswer(result.answer);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "The match assistant is unavailable.");
		} finally {
			setBusy(false);
		}
	}

	return (
		<section className="ask-card" aria-labelledby="ask-title">
			<div className="ask-copy">
				<span className="ask-spark" aria-hidden="true">AI</span>
				<div><p className="eyebrow">YOUR MATCH, EXPLAINED</p><h2 id="ask-title">Ask the match</h2></div>
			</div>
			<p className="ask-description">Get answers grounded in this match’s recorded scorecard.</p>
			<form className="ask-form" onSubmit={ask}>
				<label className="sr-only" htmlFor="match-question">Ask a question about this match</label>
				<input
					id="match-question"
					maxLength={500}
					onChange={(event) => setQuestion(event.target.value)}
					placeholder="Who is the top scorer?"
					value={question}
				/>
				<button className="button button-dark" disabled={busy || !question.trim()} type="submit">
					{busy ? "Thinking…" : "Ask"}
				</button>
			</form>
			{answer && <p className="answer-text" role="status">{answer}</p>}
			{error && <p className="form-message error-text" role="alert">{error}</p>}
			<p className="ask-footnote">Answers use stored match data. If the scorecard can’t verify it, we’ll say so.</p>
		</section>
	);
}
