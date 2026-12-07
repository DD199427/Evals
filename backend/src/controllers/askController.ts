import type { Request, Response, NextFunction } from "express";
import { AskRequestSchema } from "../validation/schemas.js";
import type { AskService } from "../services/askService.js";

export function createAskController(askService: AskService) {
  return async function askController(req: Request, res: Response, next: NextFunction) {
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

      const result = await askService.ask(parsed.data.question);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}
