import { Router, Request, Response } from "express";
import { pool } from "@ai-personal-assistant/db";
import { createAIProvider, AIMessage, ToolDefinition, ModelConfig, StreamChunk } from "@ai-personal-assistant/ai";
import { authMiddleware } from "../middleware/auth";

const router = Router();

router.post("/chat", authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    const { conversationId, message } = req.body ?? {};
    const userId = req.user!.id;

    if (!message) {
      res.status(400).json({ error: "Message is required", code: "VALIDATION_ERROR" });
      return;
    }

    // Get or create conversation
    let conversationIdValue = conversationId;
    if (!conversationIdValue) {
      const createResult = await pool.query(
        "INSERT INTO conversations (user_id, title) VALUES ($1, $2) RETURNING id",
        [userId, message.slice(0, 100)]
      );
      conversationIdValue = createResult.rows[0].id;
    } else {
      const checkResult = await pool.query(
        "SELECT id FROM conversations WHERE id = $1 AND user_id = $2",
        [conversationIdValue, userId]
      );
      if (checkResult.rows.length === 0) {
        res.status(404).json({ error: "Conversation not found", code: "NOT_FOUND" });
        return;
      }
    }

    // Save user message
    await pool.query(
      "INSERT INTO messages (conversation_id, role, content) VALUES ($1, 'user', $2)",
      [conversationIdValue, message]
    );

    // Retrieve conversation history
    const historyResult = await pool.query(
      "SELECT role, content, tool_calls FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC LIMIT 20",
      [conversationIdValue]
    );

    // Build message history
    const aiMessages: AIMessage[] = [
      { role: "system", content: "You are a helpful AI assistant." },
      ...historyResult.rows.map((row: any) => ({
        role: row.role,
        content: row.content,
      })),
      { role: "user", content: message },
    ];

    // Get model config
    const configResult = await pool.query(
      "SELECT provider, model, temperature, max_tokens FROM model_config WHERE user_id = $1",
      [userId]
    );

    const modelConfig: ModelConfig = configResult.rows.length > 0
      ? {
          provider: configResult.rows[0].provider,
          model: configResult.rows[0].model,
          temperature: parseFloat(configResult.rows[0].temperature),
          maxTokens: configResult.rows[0].max_tokens,
        }
      : { provider: "openai", model: "gpt-4", temperature: 0.7, maxTokens: 2048 };

    // Set up SSE streaming
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const provider = createAIProvider(modelConfig);
    const stream = provider.stream(aiMessages);

    let fullText = "";

    for await (const chunk of stream) {
      res.write(`data: ${JSON.stringify(chunk)}\n\n`);
      if (chunk.type === "text" && chunk.content) {
        fullText += chunk.content;
      }
    }

    res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
    res.end();

    // Save assistant message after streaming
    await pool.query(
      "INSERT INTO messages (conversation_id, role, content) VALUES ($1, 'assistant', $2)",
      [conversationIdValue, fullText]
    );
  } catch (err: any) {
    if (!res.headersSent) {
      res.status(500).json({ error: "Chat failed", code: "CHAT_ERROR" });
    } else {
      res.write(`data: ${JSON.stringify({ type: "error", content: err.message })}\n\n`);
      res.end();
    }
  }
});

export { router as assistantRoutes };
