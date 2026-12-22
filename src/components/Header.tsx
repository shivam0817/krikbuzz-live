"use client";

import Link from "next/link";
import { AUTH_TOKEN_KEY, AUTH_USER_KEY, notifyAuthChanged } from "../lib/api";
import { useAuthUser } from "../hooks/useAuth";

export default function Header() {
	const user = useAuthUser();

	function signOut() {
		window.localStorage.removeItem(AUTH_TOKEN_KEY);
		window.localStorage.removeItem(AUTH_USER_KEY);
		notifyAuthChanged();
	}

	return (
		<header className="site-header">
			<div className="header-inner">
				<Link className="brand" href="/" aria-label="Krikbuzz Live home">
					<span className="brand-mark" aria-hidden="true">K</span>
					<span>KRIKBUZZ <span className="brand-light">LIVE</span></span>
				</Link>
				<nav className="header-nav" aria-label="Main navigation">
					<Link href="/#match-centre">Live match</Link>
					{user?.role === "admin" && <Link href="/admin">Admin</Link>}
					{user ? (
						<div className="account-menu">
							<span className="user-greeting">Hi, {user.name}</span>
							<button className="button button-quiet button-small" onClick={signOut}>Sign out</button>
						</div>
					) : (
						<div className="account-menu">
							<Link className="button button-quiet button-small" href="/login">Log in</Link>
							<Link className="button button-primary button-small" href="/signup">Join free</Link>
						</div>
					)}
				</nav>
			</div>
		</header>
	);
}
