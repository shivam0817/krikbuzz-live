import Link from "next/link";
import Header from "../../../components/Header";
import MatchCentre from "../../../components/MatchCentre";

export default async function MatchPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;

	return (
		<>
			<Header />
			<MatchCentre matchId={id} />
			<footer className="site-footer">
				<Link className="brand" href="/"><span className="brand-mark">K</span><span>KRIKBUZZ <span className="brand-light">LIVE</span></span></Link>
				<p>Cricket is better together.</p>
			</footer>
		</>
	);
}
