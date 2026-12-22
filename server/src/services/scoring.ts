export type ExtraType = "WIDE" | "NO_BALL" | "BYE" | "LEG_BYE" | "PENALTY";

export type DeliveryInput = {
	runs: number;
	extras: number;
	extraType?: ExtraType | null;
	wicket?: boolean;
};

export type ScoreSummary = {
	totalRuns: number;
	wickets: number;
	legalBalls: number;
	overs: string;
	runRate: number;
};

export type PreparedDelivery = DeliveryInput & { isLegal: boolean };

export function isLegalDelivery(extraType?: ExtraType | null): boolean {
	return extraType !== "WIDE" && extraType !== "NO_BALL";
}

export function prepareDelivery(delivery: DeliveryInput): PreparedDelivery {
	return {
		...delivery,
		isLegal: isLegalDelivery(delivery.extraType),
	};
}

export function formatOvers(legalBalls: number): string {
	if (!Number.isInteger(legalBalls) || legalBalls < 0) {
		throw new RangeError("Legal balls must be a non-negative integer");
	}

	return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function calculateScore(deliveries: readonly DeliveryInput[]): ScoreSummary {
	let totalRuns = 0;
	let wickets = 0;
	let legalBalls = 0;

	for (const delivery of deliveries) {
		if (
			!Number.isInteger(delivery.runs) ||
			delivery.runs < 0 ||
			!Number.isInteger(delivery.extras) ||
			delivery.extras < 0
		) {
			throw new RangeError("Runs and extras must be non-negative integers");
		}

		totalRuns += delivery.runs + delivery.extras;
		wickets += delivery.wicket ? 1 : 0;
		legalBalls += prepareDelivery(delivery).isLegal ? 1 : 0;
	}

	return {
		totalRuns,
		wickets,
		legalBalls,
		overs: formatOvers(legalBalls),
		runRate: legalBalls === 0 ? 0 : Number(((totalRuns * 6) / legalBalls).toFixed(2)),
	};
}
