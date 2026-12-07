import type { AiProvider } from "./AiProvider.js";
import { INTENT_PATTERNS, MATCH_THRESHOLD } from "./patterns/intentPatterns.js";
import { INTENT_IDS, type ClassificationResult, type IntentId } from "../types/intents.js";
import { extractMonthsBack, extractSegmentFilter, extractTopN } from "./paramExtraction.js";

function scoreIntent(question: string, intentId: IntentId): number {
  const patterns = INTENT_PATTERNS[intentId];
  return patterns.reduce((sum, { regex, weight }) => (regex.test(question) ? sum + weight : sum), 0);
}

function extractParams(intentId: IntentId, question: string): Record<string, unknown> {
  switch (intentId) {
    case "monthlyOnboardingBySegment":
      return { monthsBack: extractMonthsBack(question, 12) };
    case "branchRejectionRate":
      return { monthsBack: extractMonthsBack(question, 12) };
    case "retailVsSmeVolume":
      return { monthsBack: extractMonthsBack(question, 12) };
    case "topFiveCustomersByTransactionValue":
      return {
        topN: extractTopN(question, 5),
        segment: extractSegmentFilter(question),
      };
  }
}

export class MockRuleBasedAiProvider implements AiProvider {
  async classify(question: string): Promise<ClassificationResult> {
    const trimmed = question.trim();
    if (trimmed.length === 0) {
      return { matched: false, reason: "Empty question." };
    }

    let bestIntent: IntentId | null = null;
    let bestScore = 0;

    for (const intentId of INTENT_IDS) {
      const score = scoreIntent(trimmed, intentId);
      if (score > bestScore) {
        bestScore = score;
        bestIntent = intentId;
      }
    }

    if (!bestIntent || bestScore < MATCH_THRESHOLD) {
      return {
        matched: false,
        reason: "Could not confidently match this question to a supported query.",
      };
    }

    return {
      matched: true,
      intentId: bestIntent,
      params: extractParams(bestIntent, trimmed),
      confidence: bestScore,
    };
  }
}
