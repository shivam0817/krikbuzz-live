export function normalizeApiUrl(configuredUrl?: string): string {
	const url = configuredUrl?.trim() || "http://localhost:4000";
	return (/^https?:\/\//i.test(url) ? url : `https://${url}`).replace(/\/+$/, "");
}

export const API_URL = normalizeApiUrl(process.env.NEXT_PUBLIC_API_URL);
export const AUTH_TOKEN_KEY = "krikbuzz.token";
export const AUTH_USER_KEY = "krikbuzz.user";
export const AUTH_CHANGED_EVENT = "krikbuzz:auth-change";

export type MatchSummary = {
	id: string;
	teamA: string;
	teamB: string;
	status: "SCHEDULED" | "LIVE" | "COMPLETED" | "ABANDONED";
	currentInnings: number;
	totalRuns: number;
	wickets: number;
	legalBalls: number;
	currentBatsman?: string | null;
	currentBowler?: string | null;
	overs: string;
	runRate: number;
	lastSixBalls: Array<{ seq: number; over: number; ball: number; runs: number; wicket: boolean; legal: boolean }>;
};

export type BallEvent = {
	type: "ball";
	seq: number;
	matchId: string;
	innings: number;
	over: number;
	ball: number;
	runs: number;
	wicket: boolean;
	legal: boolean;
	batsman?: string;
	bowler?: string;
	commentary?: string | null;
};

export type ChatMessage = {
	id: string;
	userId: string;
	matchId: string;
	name: string;
	text: string;
	createdAt: string;
};

export type AuthUser = { id: string; name: string; role: "fan" | "admin" };

export async function apiFetch<T>(path: string, init: RequestInit = {}, authenticated = false): Promise<T> {
	const headers = new Headers(init.headers);
	if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
	if (authenticated && typeof window !== "undefined") {
		const token = window.localStorage.getItem(AUTH_TOKEN_KEY);
		if (token) headers.set("authorization", `Bearer ${token}`);
	}

	let response: Response;
	try {
		response = await fetch(`${API_URL}${path}`, { ...init, headers, cache: "no-store" });
	} catch {
		throw new Error("Cannot reach the Krikbuzz API. Check the server connection and API URL.");
	}

	let payload: unknown;
	try {
		payload = await response.json();
	} catch {
		if (response.ok) throw new Error("API returned an invalid response.");
		payload = null;
	}
	if (!response.ok) {
		const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
			? payload.error
			: `Request failed (${response.status})`;
		throw new Error(message);
	}
	return payload as T;
}

export function getStoredUser(): AuthUser | null {
	if (typeof window === "undefined") return null;
	const rawUser = window.localStorage.getItem(AUTH_USER_KEY);
	return parseStoredUser(rawUser);
}

export function parseStoredUser(rawUser: string | null): AuthUser | null {
	if (!rawUser) return null;
	try {
		const user: unknown = JSON.parse(rawUser);
		if (
			user && typeof user === "object" && "id" in user && typeof user.id === "string" &&
			"name" in user && typeof user.name === "string" && "role" in user &&
			(user.role === "fan" || user.role === "admin")
		) {
			return user as AuthUser;
		}
	} catch {
		return null;
	}
	return null;
}

export function notifyAuthChanged() {
	window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
}
