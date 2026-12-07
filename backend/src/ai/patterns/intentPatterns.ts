import type { IntentId } from "../../types/intents.js";

interface Pattern {
  regex: RegExp;
  weight: number;
}

export const INTENT_PATTERNS: Record<IntentId, Pattern[]> = {
  monthlyOnboardingBySegment: [
    { regex: /\bmonthly\b/i, weight: 2 },
    { regex: /\bmonth(s)?\b/i, weight: 1 },
    { regex: /\bonboarding\b/i, weight: 2 },
    { regex: /\bapplications?\b/i, weight: 1 },
    { regex: /\bsegment(s)?\b/i, weight: 1 },
  ],
  branchRejectionRate: [
    { regex: /\bbranch(es)?\b/i, weight: 2 },
    { regex: /\brejection(s)?\b/i, weight: 2 },
    { regex: /\breject(ed)?\b/i, weight: 2 },
    { regex: /\brate(s)?\b/i, weight: 1 },
    { regex: /\bhighest\b/i, weight: 1 },
  ],
  retailVsSmeVolume: [
    { regex: /\bretail\b/i, weight: 2 },
    { regex: /\bsme\b/i, weight: 2 },
    { regex: /\bsmall\s*(and|&)?\s*medium\b/i, weight: 2 },
    { regex: /\bcompare\b/i, weight: 2 },
    { regex: /\bvs\.?\b|\bversus\b/i, weight: 2 },
    { regex: /\bvolumes?\b/i, weight: 1 },
  ],
  topFiveCustomersByTransactionValue: [
    { regex: /\btop\b/i, weight: 2 },
    { regex: /\bcustomers?\b/i, weight: 2 },
    { regex: /\btransaction(s)?\b/i, weight: 2 },
    { regex: /\bvalue\b/i, weight: 1 },
    { regex: /\bhighest\b/i, weight: 1 },
  ],
};

export const MATCH_THRESHOLD = 3;
