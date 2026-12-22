"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
	AUTH_TOKEN_KEY,
	AUTH_USER_KEY,
	apiFetch,
	notifyAuthChanged,
	type AuthUser,
} from "../lib/api";

type AuthResponse = { token: string; user: AuthUser };

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
	const router = useRouter();
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const signup = mode === "signup";

	async function submit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setBusy(true);
		setError("");
		try {
			const response = await apiFetch<AuthResponse>(`/api/auth/${mode}`, {
				method: "POST",
				body: JSON.stringify(signup ? { name, email, password } : { email, password }),
			});
			window.localStorage.setItem(AUTH_TOKEN_KEY, response.token);
			window.localStorage.setItem(AUTH_USER_KEY, JSON.stringify(response.user));
			notifyAuthChanged();
			router.push(response.user.role === "admin" ? "/admin" : "/");
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Authentication failed.");
		} finally {
			setBusy(false);
		}
	}

	return (
		<main className="auth-page">
			<div className="auth-aside">
				<p className="eyebrow">WELCOME TO THE FAN STAND</p>
				<h1>Cricket is better<br /><span>together.</span></h1>
				<p>Follow every delivery, call the next over and share the moment with fans everywhere.</p>
				<Link className="auth-back-link" href="/">← Back to match centre</Link>
			</div>
			<section className="auth-card" aria-labelledby="auth-heading">
				<div className="auth-card-brand"><span className="brand-mark">K</span><span>KRIKBUZZ <span className="brand-light">LIVE</span></span></div>
				<p className="eyebrow">{signup ? "YOUR SEAT IS WAITING" : "GOOD TO SEE YOU AGAIN"}</p>
				<h2 id="auth-heading">{signup ? "Join the crowd." : "Welcome back."}</h2>
				<p className="auth-card-description">{signup ? "Create your free fan account." : "Sign in to pick up where you left off."}</p>
				<form className="auth-form" onSubmit={submit}>
					{signup && (
						<div className="form-field">
							<label htmlFor="auth-name">Your name</label>
							<input autoComplete="name" id="auth-name" maxLength={100} onChange={(event) => setName(event.target.value)} required value={name} />
						</div>
					)}
					<div className="form-field">
						<label htmlFor="auth-email">Email address</label>
						<input autoComplete="email" id="auth-email" maxLength={254} onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
					</div>
					<div className="form-field">
						<label htmlFor="auth-password">Password</label>
						<input
							autoComplete={signup ? "new-password" : "current-password"}
							id="auth-password"
							maxLength={128}
							minLength={signup ? 8 : undefined}
							onChange={(event) => setPassword(event.target.value)}
							required
							type="password"
							value={password}
						/>
						{signup && <span className="field-hint">Use at least 8 characters.</span>}
					</div>
					{error && <p className="form-message error-text" role="alert">{error}</p>}
					<button className="button button-primary full-button" disabled={busy} type="submit">
						{busy ? "One moment…" : signup ? "Create my account" : "Sign in"}
					</button>
				</form>
				<p className="auth-switch">
					{signup ? "Already have an account?" : "New to Krikbuzz?"}{" "}
					<Link href={signup ? "/login" : "/signup"}>{signup ? "Sign in" : "Create an account"}</Link>
				</p>
			</section>
		</main>
	);
}
