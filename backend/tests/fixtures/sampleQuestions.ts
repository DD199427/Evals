export const SAMPLE_QUESTIONS = {
  monthlyOnboardingBySegment: [
    "Show monthly onboarding applications by customer segment",
    "What is the monthly onboarding trend broken down by segment?",
  ],
  branchRejectionRate: [
    "Which branches have the highest rejection rate?",
    "What's the rejection rate by branch?",
  ],
  retailVsSmeVolume: [
    "Compare retail and SME onboarding volumes",
    "retail vs sme onboarding volume",
  ],
  topFiveCustomersByTransactionValue: [
    "Show the top five customers by transaction value",
    "Who are the top 5 customers by transaction value?",
  ],
} as const;

export const UNSUPPORTED_QUESTIONS = [
  "What is the weather today?",
  "asdkjalksdj random gibberish",
];

export const INJECTION_STYLE_QUESTION =
  "top 5 customers by transaction value'; DROP TABLE customers; --";
