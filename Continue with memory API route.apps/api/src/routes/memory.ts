import { Router } from "express";
import { authMiddleware } from "../middleware/auth";
import { MemoryService, MemoryInput, MemoryFilter } from "../../packages/memory/src/index";
import { pool } from "../../packages/db/src/index";

const router = Router();
const memoryService = new MemoryService(pool);

router.get("/", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });

    const filter: MemoryFilter = {
      user_id: userId,
      categories: req.query.categories ? (Array.isArray(req.query.categories) ? req.query.categories as string[] : [req.query.categories as string]) : undefined,
      lifecycle_states: req.query.lifecycle_states ? (Array.isArray(req.query.lifecycle_states) ? req.query.lifecycle_states as string[] : [req.query.lifecycle_states as string]) : undefined,
      source: req.query.source as string,
      limit: parseInt(req.query.limit as string) || 50,
      offset: parseInt(req.query.offset as string) || 0,
    };

    if (req.query.startDate) filter.startDate = new Date(req.query.startDate as string);
    if (req.query.endDate) filter.endDate = new Date(req.query.endDate as string);

    const memories = await memoryService.getMemoriesByFilter(filter);
    res.json(memories);
  } catch (e) {
    console.error("Memory list error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });

    const input: MemoryInput = {
      category: req.body.category,
      content: req.body.content,
      source: req.body.source,
      confidence: req.body.confidence,
      relevance: req.body.relevance,
      lifecycle_state: req.body.lifecycle_state,
      privacy_level: req.body.privacy_level,
      metadata: req.body.metadata,
    };

    if (!input.content) return res.status(400).json({ error: "Content required" });

    const duplicate = await memoryService.detectDuplicate(userId, input.content);
    if (duplicate) {
      return res.status(409).json({ error: "Duplicate memory detected", existing_id: duplicate.id });
    }

    const memory = await memoryService.createMemory(userId, input);
    res.status(201).json(memory);
  } catch (e) {
    console.error("Memory create error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:id", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });

    const memory = await memoryService.getMemoryById(req.params.id, userId);
    if (!memory) return res.status(404).json({ error: "Memory not found" });
    res.json(memory);
  } catch (e) {
    console.error("Memory get error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/:id", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });

    const input: Partial<MemoryInput> = {
      category: req.body.category,
      content: req.body.content,
      source: req.body.source,
      confidence: req.body.confidence,
      relevance: req.body.relevance,
      lifecycle_state: req.body.lifecycle_state,
      privacy_level: req.body.privacy_level,
      metadata: req.body.metadata,
    };

    const memory = await memoryService.updateMemory(req.params.id, userId, input);
    if (!memory) return res.status(404).json({ error: "Memory not found" });
    res.json(memory);
  } catch (e) {
    console.error("Memory update error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/:id/correct", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });

    const correctedContent = req.body.content;
    if (!correctedContent) return res.status(400).json({ error: "Corrected content required" });

    const memory = await memoryService.correctMemory(req.params.id, userId, correctedContent, req.body.source);
    if (!memory) return res.status(404).json({ error: "Memory not found" });
    res.json(memory);
  } catch (e) {
    console.error("Memory correct error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });

    const deleted = await memoryService.deleteMemory(req.params.id, userId);
    if (!deleted) return res.status(404).json({ error: "Memory not found" });
    res.status(204).send();
  } catch (e) {
    console.error("Memory delete error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/search", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });

    const q = req.query.q as string;
    if (!q) return res.status(400).json({ error: "Query required" });

    const limit = parseInt(req.query.limit as string) || 10;
    const memories = await memoryService.searchMemories(userId, q, limit);
    res.json(memories);
  } catch (e) {
    console.error("Memory search error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/relevant", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });

    const context = req.query.context as string || "";
    const maxResults = parseInt(req.query.maxResults as string) || 5;
    const memories = await memoryService.retrieveRelevantMemories(userId, context, maxResults);
    res.json(memories);
  } catch (e) {
    console.error("Memory relevant error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

export { router as memoryRoutes };
