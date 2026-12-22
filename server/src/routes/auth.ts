import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/database";
import { jwtSecret } from "../config";
import { hashPassword, verifyPassword } from "../services/auth";
import { issueToken } from "../middleware/auth";

export const authRouter = Router();

const signupSchema = z.object({
	name: z.string().trim().min(1).max(100),
	email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
	password: z.string().min(8).max(128),
}).strict();

const loginSchema = z.object({
	email: z.string().trim().email().transform((email) => email.toLowerCase()),
	password: z.string().min(1).max(128),
}).strict();

authRouter.post("/signup", async (req, res, next) => {
	if (!jwtSecret || jwtSecret.length < 32) {
		res.status(503).json({ error: "Authentication requires a JWT_SECRET of at least 32 characters" });
		return;
	}
	const parsed = signupSchema.safeParse(req.body);
	if (!parsed.success) {
		res.status(400).json({ error: "Invalid signup data", details: parsed.error.flatten() });
		return;
	}

	try {
		const user = await prisma.user.create({
			data: {
				name: parsed.data.name,
				email: parsed.data.email,
				passwordHash: await hashPassword(parsed.data.password),
			},
		});
		const role = user.role === "ADMIN" ? "admin" : "fan";
		res.status(201).json({
			token: issueToken({ id: user.id, role }),
			user: { id: user.id, name: user.name, role },
		});
	} catch (error) {
		next(error);
	}
});

authRouter.post("/login", async (req, res, next) => {
	if (!jwtSecret || jwtSecret.length < 32) {
		res.status(503).json({ error: "Authentication requires a JWT_SECRET of at least 32 characters" });
		return;
	}
	const parsed = loginSchema.safeParse(req.body);
	if (!parsed.success) {
		res.status(400).json({ error: "Invalid login data" });
		return;
	}

	try {
		const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
		if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
			res.status(401).json({ error: "Invalid email or password" });
			return;
		}
		const role = user.role === "ADMIN" ? "admin" : "fan";
		res.json({
			token: issueToken({ id: user.id, role }),
			user: { id: user.id, name: user.name, role },
		});
	} catch (error) {
		next(error);
	}
});
