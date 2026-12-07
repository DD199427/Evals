import "dotenv/config";
import { z } from "zod";

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  DB_PATH: z.string().default("./data/app.db"),
  AI_PROVIDER: z.enum(["mock"]).default("mock"),
  EVAL_MODE: z.coerce.boolean().default(false),
});

const parsed = EnvSchema.parse(process.env);

export const env = {
  port: parsed.PORT,
  corsOrigin: parsed.CORS_ORIGIN,
  dbPath: parsed.DB_PATH,
  aiProvider: parsed.AI_PROVIDER,
  // Gates eval-only introspection routes (src/routes/internalRoutes.ts). Must
  // stay false in any deployed environment — these routes expose classifier
  // internals and DB row counts with no auth.
  evalMode: parsed.EVAL_MODE,
};
