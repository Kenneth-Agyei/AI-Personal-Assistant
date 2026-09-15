import { Request, Response, NextFunction } from "express";
import { verifyToken } from "@ai-personal-assistant/auth";

declare global {
  namespace Express {
    interface Request {
      user?: { id: string };
    }
  }
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized", code: "UNAUTHORIZED" });
    return;
  }
  const token = authHeader.slice(7);
  try {
    const decoded = verifyToken(token) as { sub: string };
    req.user = { id: decoded.sub };
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token", code: "INVALID_TOKEN" });
  }
}
