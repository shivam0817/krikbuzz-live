import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { jwtSecret } from "../config";

export type AuthUser = { id: string; role: "fan" | "admin" };

declare global {
	namespace Express {
		interface Request {
			user?: AuthUser;
		}
	}
}

export function issueToken(user: AuthUser): string {
	if (!jwtSecret || jwtSecret.length < 32) throw new Error("JWT_SECRET must be at least 32 characters");
	return jwt.sign({ role: user.role }, jwtSecret, { subject: user.id, expiresIn: "7d" });
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
	const token = req.header("authorization")?.replace(/^Bearer\s+/i, "");
	if (!token || !jwtSecret || jwtSecret.length < 32) {
		res.status(401).json({ error: "Authentication required" });
		return;
	}

	try {
		const payload = jwt.verify(token, jwtSecret);
		if (typeof payload === "string" || typeof payload.sub !== "string") {
			res.status(401).json({ error: "Invalid token" });
			return;
		}
		req.user = {
			id: payload.sub,
			role: payload.role === "admin" ? "admin" : "fan",
		};
		next();
	} catch {
		res.status(401).json({ error: "Invalid or expired token" });
	}
}
