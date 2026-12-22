"use client";

import Link from "next/link";
import { useState } from "react";
import { apiFetch, type ChatMessage } from "../lib/api";

export default function FanChat({
	matchId,
	messages,
	isAuthenticated,
	onSent,
}: {
	matchId: string;
	messages: ChatMessage[];
	isAuthenticated: boolean;
	onSent: (message: ChatMessage) => void;
}) {
	const [text, setText] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");

	async function sendMessage(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setBusy(true);
		setError("");
		try {
			const message = await apiFetch<ChatMessage>(
				`/api/matches/${encodeURIComponent(matchId)}/chat`,
				{ method: "POST", body: JSON.stringify({ text }) },
				true,
			);
			onSent(message);
			setText("");
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Message could not be sent.");
		} finally {
			setBusy(false);
		}
	}

	return (
		<section className="panel chat-panel" aria-labelledby="chat-title">
			<div className="panel-heading">
				<div><p className="eyebrow">THE FAN STAND</p><h2 id="chat-title">Live chat</h2></div>
				<span className="chat-live-label"><span className="live-dot" /> LIVE</span>
			</div>
			<div className="chat-messages" aria-live="polite" aria-label="Recent fan messages">
				{messages.length === 0 ? (
					<div className="empty-state compact-empty"><p>No messages yet. Start the conversation.</p></div>
				) : messages.slice(-30).map((message) => (
					<article className="chat-message" key={message.id}>
						<span className="chat-avatar" aria-hidden="true">{message.name.trim().charAt(0).toUpperCase()}</span>
						<div><p className="chat-author">{message.name}</p><p className="chat-text">{message.text}</p></div>
					</article>
				))}
			</div>
			{isAuthenticated ? (
				<form className="chat-form" onSubmit={sendMessage}>
					<label className="sr-only" htmlFor="chat-text">Message to match chat</label>
					<input
						id="chat-text"
						maxLength={500}
						onChange={(event) => setText(event.target.value)}
						placeholder="Say something to the fans…"
						value={text}
					/>
					<button className="button button-primary" disabled={busy || !text.trim()} type="submit">{busy ? "…" : "Send"}</button>
				</form>
			) : (
				<p className="inline-notice chat-login">Join the conversation. <Link href="/login">Log in</Link></p>
			)}
			{error && <p className="form-message error-text" role="alert">{error}</p>}
			<p className="chat-footnote">Be kind. Messages are moderated and limited to 5 every 10 seconds.</p>
		</section>
	);
}
