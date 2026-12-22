import { Prisma } from "@prisma/client";
import { prisma } from "../config/database";
import { generateCommentary } from "./ai";
import { scorePrediction } from "./predictions";
import { broadcastBall, broadcastMatchMessage } from "./websocket";

export type DeliveryInput = {
	runs: number;
	extras: number;
	extraType?: "WIDE" | "NO_BALL" | "BYE" | "LEG_BYE" | "PENALTY" | null;
	wicket: boolean;
	dismissalType?: string;
	fielder?: string;
	batsman?: string;
	bowler?: string;
};

const bowlerCreditedDismissals = new Set(["BOWLED", "CAUGHT", "LBW", "STUMPED", "HIT_WICKET"]);

export async function persistDelivery(matchId: string, input: DeliveryInput) {
	return prisma.$transaction(async (tx) => {
		const locked = await tx.$queryRaw<Array<{ id: string }>>`
			SELECT id FROM matches WHERE id = ${matchId} FOR UPDATE
		`;
		if (locked.length === 0) return null;

		const match = await tx.match.findUniqueOrThrow({ where: { id: matchId } });
		if (match.status !== "LIVE") throw new Error("MATCH_NOT_LIVE");

		const previous = await tx.ball.aggregate({ where: { matchId }, _max: { seq: true } });
		const legal = input.extraType !== "WIDE" && input.extraType !== "NO_BALL";
		const totalRuns = input.runs + input.extras;
		const newLegalBalls = match.legalBalls + Number(legal);
		const ball = await tx.ball.create({
			data: {
				matchId,
				seq: (previous._max?.seq ?? 0) + 1,
				innings: match.currentInnings,
				overNumber: Math.floor(match.legalBalls / 6) + 1,
				ballNumber: (match.legalBalls % 6) + 1,
				runs: input.runs,
				extras: input.extras,
				extraType: input.extraType ?? null,
				wicket: input.wicket,
				isLegal: legal,
				dismissalType: input.dismissalType ?? null,
				fielder: input.fielder ?? null,
				bowlerCredited: Boolean(
					input.dismissalType &&
					bowlerCreditedDismissals.has(input.dismissalType.toUpperCase().replace(/[ -]+/g, "_")),
				),
				batsman: input.batsman ?? match.currentBatsman ?? "Unknown batter",
				bowler: input.bowler ?? match.currentBowler ?? "Unknown bowler",
			},
		});

		await tx.match.update({
			where: { id: matchId },
			data: {
				totalRuns: { increment: totalRuns },
				wickets: { increment: Number(input.wicket) },
				legalBalls: newLegalBalls,
				currentBatsman: input.batsman ?? match.currentBatsman,
				currentBowler: input.bowler ?? match.currentBowler,
			},
		});

		const battingTeam = match.currentInnings % 2 === 1 ? match.teamA : match.teamB;
		await tx.innings.upsert({
			where: { matchId_number: { matchId, number: match.currentInnings } },
			create: {
				matchId,
				number: match.currentInnings,
				battingTeam,
				runs: totalRuns,
				wickets: Number(input.wicket),
				legalBalls: Number(legal),
				extras: input.extras,
			},
			update: {
				runs: { increment: totalRuns },
				wickets: { increment: Number(input.wicket) },
				legalBalls: { increment: Number(legal) },
				extras: { increment: input.extras },
			},
		});

		if (legal && newLegalBalls % 6 === 0) {
			const overNumber = Math.floor((newLegalBalls - 1) / 6) + 1;
			const predictions = await tx.prediction.findMany({
				where: { matchId, innings: match.currentInnings, overNumber },
			});
			const over = await tx.ball.aggregate({
				where: { matchId, innings: match.currentInnings, overNumber },
				_sum: { runs: true, extras: true },
			});
			const runsInOver = (over._sum?.runs ?? 0) + (over._sum?.extras ?? 0);
			for (const prediction of predictions) {
				await tx.prediction.update({
					where: { id: prediction.id },
					data: {
						points: scorePrediction(
							prediction.bucket as "0-5" | "6-10" | "11+",
							runsInOver,
						),
					},
				});
			}
		}

		return ball;
	}, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

export function publishDelivery(ball: NonNullable<Awaited<ReturnType<typeof persistDelivery>>>) {
	broadcastBall(ball);
	void generateCommentary({
		innings: ball.innings,
		over: ball.overNumber,
		ball: ball.ballNumber,
		runs: ball.runs + ball.extras,
		wicket: ball.wicket,
		batsman: ball.batsman,
		bowler: ball.bowler,
		extraType: ball.extraType,
	})
		.then(async (text) => {
			const commentary = await prisma.commentary.create({
				data: { matchId: ball.matchId, ballId: ball.id, innings: ball.innings, text },
			});
			broadcastMatchMessage(ball.matchId, {
				type: "commentary",
				seq: ball.seq,
				text: commentary.text,
			});
		})
		.catch((error: unknown) => console.error("Commentary generation failed:", error));
}

const demoBatters = ["Arjun Mehta", "Rohan Iyer", "Dev Patel", "Kabir Singh"];
const demoBowlers = ["Aarav Sharma", "Ishaan Khan", "Vihaan Das"];

export function startDemoSimulator(intervalMs = 2500) {
	let busy = false;
	let batterIndex = 0;
	let bowlerIndex = 0;

	const tick = async () => {
		if (busy) return;
		busy = true;
		try {
			const outcome = Math.random();
			const runs = outcome < 0.12 ? 6 : outcome < 0.32 ? 4 : outcome < 0.56 ? 1 : outcome < 0.68 ? 2 : 0;
			const wicket = outcome >= 0.94;
			const ball = await persistDelivery("demo", {
				runs,
				extras: 0,
				wicket,
				...(wicket ? { dismissalType: "CAUGHT", fielder: "Long-on" } : {}),
				batsman: demoBatters[batterIndex % demoBatters.length],
				bowler: demoBowlers[bowlerIndex % demoBowlers.length],
			});
			if (ball) {
				publishDelivery(ball);
				if (ball.wicket) batterIndex += 1;
				if (ball.isLegal && ball.ballNumber === 6) bowlerIndex += 1;
			}
		} catch (error) {
			console.error("Demo simulator delivery failed:", error);
		} finally {
			busy = false;
		}
	};

	const timer = setInterval(() => void tick(), intervalMs);
	timer.unref();
	return () => clearInterval(timer);
}
