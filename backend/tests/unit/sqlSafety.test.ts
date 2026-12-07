import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { AskService } from "../../src/services/askService.js";
import { MockRuleBasedAiProvider } from "../../src/ai/MockRuleBasedAiProvider.js";
import { isKnownIntent, registry } from "../../src/intents/registry.js";
import { INJECTION_STYLE_QUESTION, UNSUPPORTED_QUESTIONS } from "../fixtures/sampleQuestions.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaSql = fs.readFileSync(
  path.join(__dirname, "../../src/db/schema.sql"),
  "utf-8",
);

function createTestDb(): Database.Database {
  const db = new Database(":memory:");
  db.exec(schemaSql);
  db.prepare("INSERT INTO branches (id, name, city, region) VALUES (1, 'Test Branch', 'City', 'Region')").run();
  db.prepare(
    "INSERT INTO customers (id, name, segment, branch_id, created_at) VALUES (1, 'Acme Co', 'SME', 1, '2025-01-01')",
  ).run();
  db.prepare(
    "INSERT INTO transactions (customer_id, amount, transacted_at, channel) VALUES (1, 1000, '2025-06-01', 'online')",
  ).run();
  return db;
}

describe("SQL safety: unsupported questions never reach the database", () => {
  it("does not call db.prepare for an unrecognized question", async () => {
    const db = createTestDb();
    const prepareSpy = vi.spyOn(db, "prepare");
    const service = new AskService(db, new MockRuleBasedAiProvider());

    const result = await service.ask(UNSUPPORTED_QUESTIONS[0]!);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("UNSUPPORTED_QUESTION");
    }
    expect(prepareSpy).not.toHaveBeenCalled();
  });
});

describe("SQL safety: injection-style text never alters the executed query", () => {
  it("runs only the whitelisted parameterized query and leaves the schema intact", async () => {
    const db = createTestDb();
    const service = new AskService(db, new MockRuleBasedAiProvider());

    const result = await service.ask(INJECTION_STYLE_QUESTION);

    // The injection attempt still gets classified as a normal top-customers
    // question (the semicolon/DROP text is just part of the free-text param,
    // never concatenated into SQL), so it returns real data rather than an error.
    expect(result.success).toBe(true);

    // Prove the "DROP TABLE customers" text never executed as SQL.
    const stillThere = db.prepare("SELECT COUNT(*) AS count FROM customers").get() as {
      count: number;
    };
    expect(stillThere.count).toBe(1);
  });
});

describe("SQL safety: whitelist dispatch rejects unknown intents before execution", () => {
  it("does not recognize a fabricated intent id", () => {
    expect(isKnownIntent("dropAllTables")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(registry, "dropAllTables")).toBe(false);
  });

  it("only exposes the 4 approved intents", () => {
    expect(Object.keys(registry).sort()).toEqual(
      [
        "branchRejectionRate",
        "monthlyOnboardingBySegment",
        "retailVsSmeVolume",
        "topFiveCustomersByTransactionValue",
      ].sort(),
    );
  });
});
