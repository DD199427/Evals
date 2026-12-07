import express, { type Express } from "express";
import cors from "cors";
import type Database from "better-sqlite3";
import { env } from "./config/env.js";
import { AskService } from "./services/askService.js";
import { MockRuleBasedAiProvider } from "./ai/MockRuleBasedAiProvider.js";
import { createAskRoutes } from "./routes/askRoutes.js";
import { createInternalRoutes } from "./routes/internalRoutes.js";
import { healthRoutes } from "./routes/healthRoutes.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFound } from "./middleware/notFound.js";

export function createApp(db: Database.Database): Express {
  const app = express();

  app.use(cors({ origin: env.corsOrigin }));
  app.use(express.json({ limit: "10kb" }));

  const aiProvider = new MockRuleBasedAiProvider();
  const askService = new AskService(db, aiProvider);

  app.use("/api", healthRoutes);
  app.use("/api", createAskRoutes(askService));

  if (env.evalMode) {
    app.use("/api/internal", createInternalRoutes(aiProvider, db));
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
