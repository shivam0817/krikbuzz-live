import type { MatchSummary } from "../lib/api";

export default function MatchStats({ match }: { match: MatchSummary }) {
	return (
		<section className="panel stats-panel" aria-labelledby="stats-title">
			<div className="panel-heading">
				<div><p className="eyebrow">ON THE FIELD</p><h2 id="stats-title">Match details</h2></div>
			</div>
			<div className="stats-list">
				<div><span>Current batter</span><strong>{match.currentBatsman || "Awaiting delivery"}</strong></div>
				<div><span>Current bowler</span><strong>{match.currentBowler || "Awaiting delivery"}</strong></div>
				<div><span>Innings</span><strong>{match.currentInnings}</strong></div>
				<div><span>Score</span><strong>{match.totalRuns}/{match.wickets}</strong></div>
			</div>
		</section>
	);
}
