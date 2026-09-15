import { Router } from "express";
import { healthCheck } from "./health";

export function createRoutes(): Router {
  const router = Router();

  router.get("/health", healthCheck);

  return router;
}
