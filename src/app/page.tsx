import Link from "next/link";
import Header from "../components/Header";
import MatchCentre from "../components/MatchCentre";

export default function Home() {
	return (
		<>
			<Header />
			<section className="hero">
				<div className="hero-inner">
					<div className="hero-copy">
						<p className="hero-kicker"><span className="live-dot" /> THE CROWD. THE CRICKET. RIGHT NOW.</p>
						<h1>Every ball has<br /><span>a bigger story.</span></h1>
						<p className="hero-description">Live scores, sharp insights and a stand full of fans — all in one place.</p>
						<div className="hero-actions">
							<a className="button button-lime" href="#match-centre">Follow the live match <span aria-hidden="true">↓</span></a>
							<Link className="hero-secondary" href="/signup">Join the fan stand <span aria-hidden="true">→</span></Link>
						</div>
						<div className="hero-proof"><span className="proof-avatars" aria-hidden="true"><i>S</i><i>A</i><i>R</i></span><span>Made for fans who never miss a ball</span></div>
					</div>
					<div className="hero-art" aria-hidden="true">
						<div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
						<div className="hero-ball"><span>LIVE</span></div>
						<div className="hero-stat hero-stat-top"><span>LIVE NOW</span><strong>Every ball</strong><i /></div>
						<div className="hero-stat hero-stat-bottom"><span>BUILT FOR THE CROWD</span><strong>Stay in the game.</strong></div>
					</div>
				</div>
			</section>
			<MatchCentre matchId="demo" />
			<footer className="site-footer">
				<Link className="brand" href="/"><span className="brand-mark">K</span><span>KRIKBUZZ <span className="brand-light">LIVE</span></span></Link>
				<p>Cricket is better together.</p>
			</footer>
		</>
	);
}
