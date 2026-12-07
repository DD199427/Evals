import { describe, expect, it } from "vitest";
import { MockRuleBasedAiProvider } from "../../src/ai/MockRuleBasedAiProvider.js";
import { SAMPLE_QUESTIONS, UNSUPPORTED_QUESTIONS } from "../fixtures/sampleQuestions.js";

const provider = new MockRuleBasedAiProvider();

describe("MockRuleBasedAiProvider.classify", () => {
  for (const [intentId, questions] of Object.entries(SAMPLE_QUESTIONS)) {
    for (const question of questions) {
      it(`classifies "${question}" as ${intentId}`, async () => {
        const result = await provider.classify(question);
        expect(result.matched).toBe(true);
        if (result.matched) {
          expect(result.intentId).toBe(intentId);
        }
      });
    }
  }

  it("extracts topN=5 from 'top five customers by transaction value'", async () => {
    const result = await provider.classify("Show the top five customers by transaction value");
    expect(result.matched).toBe(true);
    if (result.matched) {
      expect(result.params.topN).toBe(5);
    }
  });

  it("extracts topN=3 from a numeric phrasing", async () => {
    const result = await provider.classify("Show me the top 3 customers by transaction value");
    expect(result.matched).toBe(true);
    if (result.matched) {
      expect(result.params.topN).toBe(3);
    }
  });

  for (const question of UNSUPPORTED_QUESTIONS) {
    it(`does not match "${question}"`, async () => {
      const result = await provider.classify(question);
      expect(result.matched).toBe(false);
    });
  }

  it("does not match an empty question", async () => {
    const result = await provider.classify("   ");
    expect(result.matched).toBe(false);
  });
});
