import { Router } from "express";
import { authMiddleware } from "../middleware/auth";
import { ProductivityService } from "../../packages/productivity/src/index";
import { pool } from "../../packages/db/src/index";

const router = Router();
const service = new ProductivityService(pool);

router.get("/tasks", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const status = req.query.status as string | undefined;
    const tasks = await service.getTasks(userId, status);
    res.json(tasks);
  } catch (e) {
    console.error("Tasks error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/tasks", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const task = await service.createTask(userId, req.body);
    res.status(201).json(task);
  } catch (e) {
    console.error("Create task error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/tasks/:id", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const task = await service.updateTask(req.params.id, userId, req.body);
    if (!task) return res.status(404).json({ error: "Not found" });
    res.json(task);
  } catch (e) {
    console.error("Update task error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/tasks/:id", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const deleted = await service.deleteTask(req.params.id, userId);
    if (!deleted) return res.status(404).json({ error: "Not found" });
    res.status(204).send();
  } catch (e) {
    console.error("Delete task error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/goals", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    res.json(await service.getGoals(userId));
  } catch (e) {
    console.error("Goals error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/goals", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const goal = await service.createGoal(userId, req.body);
    res.status(201).json(goal);
  } catch (e) {
    console.error("Create goal error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/goals/:id", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const goal = await service.updateGoal(req.params.id, userId, req.body);
    if (!goal) return res.status(404).json({ error: "Not found" });
    res.json(goal);
  } catch (e) {
    console.error("Update goal error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/goals/:id", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const deleted = await service.deleteGoal(req.params.id, userId);
    if (!deleted) return res.status(404).json({ error: "Not found" });
    res.status(204).send();
  } catch (e) {
    console.error("Delete goal error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/habits", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    res.json(await service.getHabits(userId));
  } catch (e) {
    console.error("Habits error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/habits", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const habit = await service.createHabit(userId, req.body);
    res.status(201).json(habit);
  } catch (e) {
    console.error("Create habit error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/habits/:id", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const habit = await service.updateHabit(req.params.id, userId, req.body);
    if (!habit) return res.status(404).json({ error: "Not found" });
    res.json(habit);
  } catch (e) {
    console.error("Update habit error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/habits/:id", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const deleted = await service.deleteHabit(req.params.id, userId);
    if (!deleted) return res.status(404).json({ error: "Not found" });
    res.status(204).send();
  } catch (e) {
    console.error("Delete habit error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

export { router as productivityRoutes };
