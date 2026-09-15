import { Router, Request, Response } from "express";
import { pool } from "@ai-personal-assistant/db";
import { authMiddleware } from "../middleware/auth";

const router = Router();

const AVAILABLE_MODELS = [
  { provider: "openai", model: "gpt-4", description: "GPT-4" },
  { provider: "openai", model: "gpt-4-turbo", description: "GPT-4 Turbo" },
  { provider: "openai", model: "gpt-3.5-turbo", description: "GPT-3.5 Turbo" },
  { provider: "anthropic", model: "claude-3-opus", description: "Claude 3 Opus" },
  { provider: "anthropic", model: "claude-3-sonnet", description: "Claude 3 Sonnet" },
];

router.get("/", async (_req: Request, res: Response): Promise<void> => {
  res.json(AVAILABLE_MODELS);
});

router.get("/config", authMiddleware, async (req: Request, res: Response): Promise<void> => {
  const result = await pool.query(
    "SELECT provider, model, temperature, max_tokens FROM model_config WHERE user_id = $1",
    [req.user!.id]
  );

  if (result.rows.length === 0) {
    res.json({ provider: "openai", model: "gpt-4", temperature: 0.7, max_tokens: 2048 });
    return;
  }

  res.json(result.rows[0]);
});

router.put("/config", authMiddleware, async (req: Request, res: Response): Promise<void> => {
  const { provider, model, temperature, max_tokens } = req.body ?? {};

  if (!provider || !model) {
    res.status(400).json({ error: "Provider and model are required", code: "VALIDATION_ERROR" });
    return;
  }

  const exists = await pool.query(
    "SELECT id FROM model_config WHERE user_id = $1",
    [req.user!.id]
  );

  if (exists.rows.length > 0) {
    await pool.query(
      "UPDATE model_config SET provider = $1, model = $2, temperature = $3, max_tokens = $4, updated_at = NOW() WHERE user_id = $5",
      [provider, model, temperature ?? 0.7, max_tokens ?? 2048, req.user!.id]
    );
  } else {
    await pool.query(
      "INSERT INTO model_config (user_id, provider, model, temperature, max_tokens) VALUES ($1, $2, $3, $4, $5)",
      [req.user!.id, provider, model, temperature ?? 0.7, max_tokens ?? 2048]
    );
  }

  res.json({ ok: true });
});

export { router as modelRoutes };
