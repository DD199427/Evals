import type Database from "better-sqlite3";
import type { AiProvider } from "../ai/AiProvider.js";
import { isKnownIntent, registry } from "../intents/registry.js";
import type { ApiResponse, AskResultPayload } from "../types/api.js";

export class AskService {
  constructor(
    private readonly db: Database.Database,
    private readonly aiProvider: AiProvider,
  ) {}

  async ask(question: string): Promise<ApiResponse<AskResultPayload>> {
    const classification = await this.aiProvider.classify(question);

    if (!classification.matched) {
      return {
        success: false,
        error: {
          code: "UNSUPPORTED_QUESTION",
          message:
            "I couldn't match that question to a supported report. Try asking about " +
            "monthly onboarding by segment, branch rejection rates, retail vs SME volume, " +
            "or top customers by transaction value.",
        },
      };
    }

    // Defensive: the classifier's IntentId type already restricts this, but we
    // re-check against the whitelist before any DB access in case that invariant
    // is ever violated (e.g. a future provider implementation).
    if (!isKnownIntent(classification.intentId)) {
      return {
        success: false,
        error: {
          code: "UNSUPPORTED_QUESTION",
          message: "I couldn't match that question to a supported report.",
        },
      };
    }

    const intentDef = registry[classification.intentId];
    const parseResult = intentDef.paramsSchema.safeParse(classification.params);
    if (!parseResult.success) {
      return {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Extracted parameters for this question were invalid.",
        },
      };
    }

    const data = intentDef.run(this.db, parseResult.data);
    return { success: true, data, meta: { intent: classification.intentId } };
  }
}
