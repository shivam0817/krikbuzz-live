import { API_URL } from "./api";

export function socketUrl(matchId: string, since: number): string {
	const url = new URL(API_URL);
	url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
	url.pathname = "/ws";
	url.search = new URLSearchParams({ matchId, since: String(since) }).toString();
	return url.toString();
}
