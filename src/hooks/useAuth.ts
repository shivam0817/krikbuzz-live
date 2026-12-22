"use client";

import { useSyncExternalStore } from "react";
import {
	AUTH_CHANGED_EVENT,
	AUTH_USER_KEY,
	parseStoredUser,
	type AuthUser,
} from "../lib/api";

function subscribe(callback: () => void) {
	window.addEventListener("storage", callback);
	window.addEventListener(AUTH_CHANGED_EVENT, callback);
	return () => {
		window.removeEventListener("storage", callback);
		window.removeEventListener(AUTH_CHANGED_EVENT, callback);
	};
}

function getSnapshot() {
	return window.localStorage.getItem(AUTH_USER_KEY);
}

export function useAuthUser(): AuthUser | null {
	const serialized = useSyncExternalStore(subscribe, getSnapshot, () => null);
	return parseStoredUser(serialized);
}
