import { Router } from "express";
import { z } from "zod";
import { requireAdmin } from "../middleware/admin";
import { requireAuth } from "../middleware/auth";
import { persistDelivery, publishDelivery } from "../services/simulator";

export const simulatorRouter = Router({ mergeParams: true });

const simulationSchema = z.object({
	runs: z.number().int().min(0).max(6).default(0),
	extras: z.number().int().min(0).max(7).default(0),
	extraType: z.enum(["WIDE", "NO_BALL", "BYE", "LEG_BYE", "PENALTY"]).nullable().optional(),
	wicket: z.boolean().default(false),
	dismissalType: z.string().trim().min(1).max(40).optional(),
	fielder: z.string().trim().max(100).optional(),
	batsman: z.string().trim().min(1).max(100).optional(),
	bowler: z.string().trim().min(1).max(100).optional(),
}).strict().superRefine((value, context) => {
	if ((value.extraType === "WIDE" || value.extraType === "NO_BALL") && value.extras < 1) {
		context.addIssue({ code: "custom", message: "Wides and no-balls must add at least one extra run", path: ["extras"] });
	}
	if (value.wicket && !value.dismissalType) {
		context.addIssue({ code: "custom", message: "dismissalType is required for a wicket", path: ["dismissalType"] });
	}
	if (!value.wicket && value.dismissalType) {
		context.addIssue({ code: "custom", message: "dismissalType requires wicket=true", path: ["dismissalType"] });
	}
});

simulatorRouter.post("/", requireAuth, requireAdmin, async (req, res, next) => {
	const parsed = simulationSchema.safeParse(req.body);
	if (!parsed.success) {
		res.status(400).json({ error: "Invalid delivery", details: parsed.error.flatten() });
		return;
	}

	try {
		const ball = await persistDelivery(String(req.params.id), parsed.data);
		if (!ball) {
			res.status(404).json({ error: "Match not found" });
			return;
		}
		publishDelivery(ball);
		res.status(201).json({
			type: "ball",
			seq: ball.seq,
			matchId: ball.matchId,
			innings: ball.innings,
			over: ball.overNumber,
			ball: ball.ballNumber,
			runs: ball.runs + ball.extras,
			wicket: ball.wicket,
			legal: ball.isLegal,
		});
	} catch (error) {
		if (error instanceof Error && error.message === "MATCH_NOT_LIVE") {
			res.status(409).json({ error: "Match is not live" });
			return;
		}
		next(error);
	}
});
