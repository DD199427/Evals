import type { ClassificationResult } from "../types/intents.js";

export interface AiProvider {
  classify(question: string): Promise<ClassificationResult>;
}
