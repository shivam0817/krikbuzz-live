import type { MatchSummary } from "../lib/api";

export default function Scoreboard({ match, connection }: { match: MatchSummary; connection: string }) {
	const battingTeam = match.currentInnings % 2 === 1 ? match.teamA : match.teamB;
	const bowlingTeam = match.currentInnings % 2 === 1 ? match.teamB : match.teamA;

	return (
		<section className="scoreboard-card" aria-label="Live scoreboard">
			<div className="scoreboard-topline">
				<div className="match-label">
					<span className={match.status === "LIVE" ? "live-dot" : "status-dot"} aria-hidden="true" />
					<span>{match.status === "LIVE" ? "LIVE MATCH" : match.status}</span>
				</div>
				<span className={`connection-state ${connection === "live" ? "is-live" : ""}`}>
					<span aria-hidden="true" /> {connection === "live" ? "Live updates" : "Reconnecting"}
				</span>
			</div>
			<div className="scoreboard-main">
				<div className="team-column">
					<span className="team-code">{battingTeam === match.teamA ? "A" : "B"}</span>
					<div>
						<p className="team-name">{battingTeam}</p>
						<p className="team-caption">Batting · Innings {match.currentInnings}</p>
					</div>
				</div>
				<div className="score-total" aria-live="polite">
					<strong>{match.totalRuns}<span>/</span>{match.wickets}</strong>
					<span>{match.overs} overs</span>
				</div>
				<div className="team-column team-column-away">
					<span className="team-code team-code-away">{bowlingTeam === match.teamA ? "A" : "B"}</span>
					<div>
						<p className="team-name">{bowlingTeam}</p>
						<p className="team-caption">Bowling</p>
					</div>
				</div>
			</div>
			<div className="scoreboard-bottom">
				<div><span>RUN RATE</span><strong>{match.runRate.toFixed(2)}</strong></div>
				<div><span>LEGAL BALLS</span><strong>{match.legalBalls}</strong></div>
				<div><span>LAST SIX</span><div className="recent-balls" aria-label="Last six deliveries">
					{match.lastSixBalls.length
						? match.lastSixBalls.map((ball) => (
							<span className={ball.wicket ? "ball-chip wicket-chip" : "ball-chip"} key={ball.seq}>
								{ball.wicket ? "W" : ball.runs}
							</span>
						))
						: <span className="quiet-text">Waiting for first ball</span>}
				</div></div>
			</div>
		</section>
	);
}
