import { Router, Request, Response } from "express";
import { pool } from "@ai-personal-assistant/db";
import { authMiddleware } from "../middleware/auth";

const router = Router();

router.get("/", authMiddleware, async (req: Request, res: Response): Promise<void> => {
  const result = await pool.query(
    "SELECT id, title, created_at, updated_at FROM conversations WHERE user_id = $1 ORDER BY updated_at DESC",
    [req.user!.id]
  );
  res.json(result.rows);
});

router.post("/", authMiddleware, async (req: Request, res: Response): Promise<void> => {
  const { title } = req.body ?? {};
  const result = await pool.query(
    "INSERT INTO conversations (user_id, title) VALUES ($1, $2) RETURNING id, title, created_at",
    [req.user!.id, title ?? "New Chat"]
  );
  res.status(201).json(result.rows[0]);
});

router.get("/:id", authMiddleware, async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  const convResult = await pool.query(
    "SELECT id, title, created_at, updated_at FROM conversations WHERE id = $1 AND user_id = $2",
    [id, req.user!.id]
  );
  if (convResult.rows.length === 0) {
    res.status(404).json({ error: "Conversation not found", code: "NOT_FOUND" });
    return;
  }

  const messagesResult = await pool.query(
    "SELECT id, role, content, tool_calls, created_at FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC",
    [id]
  );

  res.json({ ...convResult.rows[0], messages: messagesResult.rows });
});

router.delete("/:id", authMiddleware, async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  const result = await pool.query(
    "DELETE FROM conversations WHERE id = $1 AND user_id = $2 RETURNING id",
    [id, req.user!.id]
  );
  if (result.rows.length === 0) {
    res.status(404).json({ error: "Conversation not found", code: "NOT_FOUND" });
    return;
  }
  res.json({ ok: true });
});

export { router as conversationRoutes };
