import { Router } from "express";
import { healthCheck } from "./health";
import { authRoutes } from "./auth";
import { profileRoutes } from "./profile";

export function createRoutes(): Router {
  const router = Router();
  router.get("/health", healthCheck);
  router.use("/auth", authRoutes);
  router.use("/profile", profileRoutes);
  return router;
}
