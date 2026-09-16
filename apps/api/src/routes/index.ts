import { Router } from "express";
import { healthCheck } from "./health";
import { authRoutes } from "./auth";
import { profileRoutes } from "./profile";
import { assistantRoutes } from "./assistant";
import { conversationRoutes } from "./conversations";
import { modelRoutes } from "./models";
import { memoryRoutes } from "./memory";
import { productivityRoutes } from "./productivity";
import { calendarRoutes } from "./calendar";

export function createRoutes(): Router {
  const router = Router();
  router.get("/health", healthCheck);
  router.use("/auth", authRoutes);
  router.use("/profile", profileRoutes);
  router.use("/assistant", assistantRoutes);
  router.use("/conversations", conversationRoutes);
  router.use("/models", modelRoutes);
  router.use("/memory", memoryRoutes);
  router.use("/productivity", productivityRoutes);
  router.use("/calendar", calendarRoutes);
  return router;
}
