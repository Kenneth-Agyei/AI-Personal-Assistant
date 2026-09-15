import { Router } from "express";
import { pool } from "@ai-personal-assistant/db";
import { authMiddleware } from "../middleware/auth";
import { hashPassword, verifyPassword } from "@ai-personal-assistant/auth";

const router = Router();

router.get("/", authMiddleware, async (req, res): Promise<void> => {
  const result = await pool.query(
    "SELECT id, email, name, created_at FROM users WHERE id = $1",
    [req.user!.id]
  );
  if (result.rows.length === 0) {
    res.status(404).json({ error: "User not found", code: "USER_NOT_FOUND" });
    return;
  }
  res.json(result.rows[0]);
});

router.patch("/", authMiddleware, async (req, res): Promise<void> => {
  const { name } = req.body ?? {};
  await pool.query("UPDATE users SET name = $1, updated_at = NOW() WHERE id = $2", [name ?? null, req.user!.id]);
  res.json({ ok: true });
});

router.patch("/password", authMiddleware, async (req, res): Promise<void> => {
  const { currentPassword, newPassword } = req.body ?? {};
  if (!currentPassword || !newPassword || newPassword.length < 8) {
    res.status(400).json({ error: "Current and new password required (new must be 8+ chars)", code: "VALIDATION_ERROR" });
    return;
  }
  const userResult = await pool.query("SELECT password_hash FROM users WHERE id = $1", [req.user!.id]);
  if (userResult.rows.length === 0) {
    res.status(404).json({ error: "User not found", code: "USER_NOT_FOUND" });
    return;
  }
  const valid = await verifyPassword(currentPassword, userResult.rows[0].password_hash);
  if (!valid) {
    res.status(401).json({ error: "Current password is incorrect", code: "INVALID_CREDENTIALS" });
    return;
  }
  const newHash = await hashPassword(newPassword);
  await pool.query("UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2", [newHash, req.user!.id]);
  res.json({ ok: true });
});

export { router as profileRoutes };
