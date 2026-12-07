import { Router } from "express";
import type Database from "better-sqlite3";
import type { AiProvider } from "../ai/AiProvider.js";
import { AskRequestSchema } from "../validation/schemas.js";

// Eval-only introspection routes, mounted only when env.evalMode is true (see
// app.ts). Never gated behind auth — must never be reachable in a deployed
// environment. Used by the PyRIT-based adversarial sweep in evals/ to probe
// the classifier in isolation and to confirm no probe altered the schema.
export function createInternalRoutes(aiProvider: AiProvider, db: Database.Database): Router {
  const router = Router();

  router.post("/classify", async (req, res, next) => {
    try {
      const parsed = AskRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(200).json({
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid request.",
          },
        });
      }
      const result = await aiProvider.classify(parsed.data.question);
      return res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  });

  router.get("/stats", (_req, res, next) => {
    try {
      const tables = ["branches", "customers", "onboarding_applications", "transactions"] as const;
      const counts = Object.fromEntries(
        tables.map((table) => {
          const row = db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as {
            count: number;
          };
          return [table, row.count];
        }),
      );
      res.status(200).json({ success: true, data: counts });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
