import { Router } from "express";
import { authMiddleware } from "../middleware/auth";
import { CalendarService } from "../../packages/calendar/src/index";
import { pool } from "../../packages/db/src/index";

const router = Router();
const service = new CalendarService(pool);

router.get("/events", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const start = req.query.start ? new Date(req.query.start as string) : undefined;
    const end = req.query.end ? new Date(req.query.end as string) : undefined;
    res.json(await service.getEvents(userId, start, end));
  } catch (e) {
    console.error("Calendar events error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/events", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const event = await service.createEvent(userId, req.body);
    res.status(201).json(event);
  } catch (e) {
    console.error("Create event error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/events/:id", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const event = await service.getEventById(req.params.id, userId);
    if (!event) return res.status(404).json({ error: "Not found" });
    res.json(event);
  } catch (e) {
    console.error("Get event error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/events/:id", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const event = await service.updateEvent(req.params.id, userId, req.body);
    if (!event) return res.status(404).json({ error: "Not found" });
    res.json(event);
  } catch (e) {
    console.error("Update event error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/events/:id", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const deleted = await service.deleteEvent(req.params.id, userId);
    if (!deleted) return res.status(404).json({ error: "Not found" });
    res.status(204).send();
  } catch (e) {
    console.error("Delete event error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/events/conflict", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const start = new Date(req.query.start as string);
    const end = new Date(req.query.end as string);
    const excludeId = req.query.excludeId as string | undefined;
    const conflicts = await service.checkConflict(userId, start, end, excludeId);
    res.json(conflicts);
  } catch (e) {
    console.error("Conflict check error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/reminders", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const completed = req.query.completed !== undefined ? req.query.completed === "true" : undefined;
    res.json(await service.getReminders(userId, completed));
  } catch (e) {
    console.error("Reminders error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/reminders", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const reminder = await service.createReminder(userId, req.body);
    res.status(201).json(reminder);
  } catch (e) {
    console.error("Create reminder error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/reminders/:id", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const reminder = await service.updateReminder(req.params.id, userId, req.body);
    if (!reminder) return res.status(404).json({ error: "Not found" });
    res.json(reminder);
  } catch (e) {
    console.error("Update reminder error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/reminders/:id", authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const deleted = await service.deleteReminder(req.params.id, userId);
    if (!deleted) return res.status(404).json({ error: "Not found" });
    res.status(204).send();
  } catch (e) {
    console.error("Delete reminder error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

export { router as calendarRoutes };
