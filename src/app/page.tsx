import Link from "next/link";
import { Activity, MessageCircle, Sparkles, Trophy } from "lucide-react";

export default function Home() {
  return <main className="shell">
    <nav className="nav"><Link href="/" className="brand">Krikbuzz <span>Live</span></Link><div className="nav-links"><Link className="btn hide-mobile" href="/match/demo">Live match</Link><Link className="btn" href="/login">Log in</Link><Link className="btn btn-primary" href="/signup">Join now</Link></div></nav>
    <section className="hero">
      <div><h1>Every ball.<br/><span>Every moment.</span></h1><p>Follow the demo match live, predict every over, chat with fans, and ask match questions with AI grounded in the live scorecard.</p><Link className="btn btn-primary" href="/match/demo">Enter live match</Link></div>
      <div className="card score-card"><div className="live-row"><span><b className="live">● LIVE</b> 1st Innings</span><span>Match Centre</span></div><div className="teams"><div className="team"><div className="crest">IND</div><small>India</small></div><div><div className="score" id="hero-score">Live</div><div className="overs">Demo match</div></div><div className="team"><div className="crest">AUS</div><small>Australia</small></div></div></div>
    </section>
    <section className="grid-features">
      {[["Live score",Activity,"Ball-by-ball state from the database"],["Predictions",Trophy,"Score points by reading the over"],["Fan chat",MessageCircle,"Talk live with other supporters"],["Match AI",Sparkles,"Ask only verified match questions"]].map(([title,Icon,copy]) => { const I = Icon as typeof Activity; return <article className="card feature" key={title as string}><I color="#17c784"/><h3>{title as string}</h3><p>{copy as string}</p></article>; })}
    </section>
  </main>;
}
