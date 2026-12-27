import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../config/db";

export type AuthUser = { id: string; name: string; email: string; role: "FAN" | "ADMIN" };
export type AuthRequest = Request & { user?: AuthUser };

export function auth(required = true) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
    if (!token) {
      if (!required) return next();
      return res.status(401).json({ error: "Authentication required" });
    }
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET || "development-secret-change-me") as { sub: string };
      const user = await prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user) return res.status(401).json({ error: "Invalid session" });
      req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
      next();
    } catch {
      res.status(401).json({ error: "Invalid or expired token" });
    }
  };
}

export function admin(req: AuthRequest, res: Response, next: NextFunction) {
  if (req.user?.role !== "ADMIN") return res.status(403).json({ error: "Admin access required" });
  next();
}
