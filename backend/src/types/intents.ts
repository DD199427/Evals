export const INTENT_IDS = [
  "monthlyOnboardingBySegment",
  "branchRejectionRate",
  "retailVsSmeVolume",
  "topFiveCustomersByTransactionValue",
] as const;

export type IntentId = (typeof INTENT_IDS)[number];

export type ClassificationResult =
  | { matched: true; intentId: IntentId; params: Record<string, unknown>; confidence: number }
  | { matched: false; reason: string };
