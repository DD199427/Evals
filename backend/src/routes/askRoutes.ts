import { Router } from "express";
import { createAskController } from "../controllers/askController.js";
import type { AskService } from "../services/askService.js";

export function createAskRoutes(askService: AskService): Router {
  const router = Router();
  router.post("/ask", createAskController(askService));
  return router;
}
