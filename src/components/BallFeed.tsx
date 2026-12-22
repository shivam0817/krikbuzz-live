import type { MatchBall } from "../hooks/useMatch";

export default function BallFeed({ balls }: { balls: MatchBall[] }) {
	const recent = [...balls].reverse().slice(0, 12);

	return (
		<section className="panel" aria-labelledby="feed-title">
			<div className="panel-heading">
				<div>
					<p className="eyebrow">EVERY DELIVERY</p>
					<h2 id="feed-title">Ball-by-ball</h2>
				</div>
				<span className="feed-count">{balls.length} events</span>
			</div>
			{recent.length === 0 ? (
				<div className="empty-state compact-empty">
					<span className="empty-icon" aria-hidden="true">◎</span>
					<p>First ball is just around the corner.</p>
				</div>
			) : (
				<ol className="ball-feed">
					{recent.map((ball) => (
						<li className="feed-item" key={ball.seq}>
							<div className="feed-over">{ball.over}.{ball.ball}</div>
							<div className={`feed-result ${ball.wicket ? "result-wicket" : ball.runs >= 4 ? "result-boundary" : ""}`}>
								{ball.wicket ? "W" : ball.runs === 0 ? "·" : `+${ball.runs}`}
							</div>
							<div className="feed-copy">
								<p>{ball.commentary ?? (ball.wicket ? "Wicket falls." : `${ball.runs} run${ball.runs === 1 ? "" : "s"} from the delivery.`)}</p>
								<span>{ball.batsman ? `${ball.batsman} · ` : ""}{ball.legal ? "Legal delivery" : "Extra delivery"}{ball.bowler ? ` · ${ball.bowler}` : ""}</span>
							</div>
						</li>
					))}
				</ol>
			)}
		</section>
	);
}
