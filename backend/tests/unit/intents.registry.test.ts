import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";
import { registry } from "../../src/intents/registry.js";
import type { BarChartResult, KpiResult, TableResult } from "../../src/types/api.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaSql = fs.readFileSync(path.join(__dirname, "../../src/db/schema.sql"), "utf-8");

let db: Database.Database;

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

beforeEach(() => {
  db = new Database(":memory:");
  db.exec(schemaSql);

  db.prepare("INSERT INTO branches (id, name, city, region) VALUES (1, 'Branch A', 'City A', 'Region A')").run();
  db.prepare("INSERT INTO branches (id, name, city, region) VALUES (2, 'Branch B', 'City B', 'Region B')").run();

  const insertApp = db.prepare(
    `INSERT INTO onboarding_applications (customer_name, segment, branch_id, status, submitted_at, decided_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const d = today();
  // Branch A: 2 approved, 2 rejected -> 50% rejection rate. Segments: retail, retail, SME, SME.
  insertApp.run("A1", "retail", 1, "approved", d, d);
  insertApp.run("A2", "retail", 1, "rejected", d, d);
  insertApp.run("A3", "SME", 1, "approved", d, d);
  insertApp.run("A4", "SME", 1, "rejected", d, d);
  // Branch B: 3 approved, 1 rejected -> 25% rejection rate. Segments: retail x3, SME x1.
  insertApp.run("B1", "retail", 2, "approved", d, d);
  insertApp.run("B2", "retail", 2, "approved", d, d);
  insertApp.run("B3", "retail", 2, "approved", d, d);
  insertApp.run("B4", "SME", 2, "rejected", d, d);

  db.prepare(
    "INSERT INTO customers (id, name, segment, branch_id, created_at) VALUES (1, 'Customer One', 'retail', 1, ?)",
  ).run(d);
  db.prepare(
    "INSERT INTO customers (id, name, segment, branch_id, created_at) VALUES (2, 'Customer Two', 'SME', 2, ?)",
  ).run(d);
  db.prepare(
    "INSERT INTO customers (id, name, segment, branch_id, created_at) VALUES (3, 'Customer Three', 'retail', 1, ?)",
  ).run(d);

  const insertTxn = db.prepare(
    "INSERT INTO transactions (customer_id, amount, transacted_at, channel) VALUES (?, ?, ?, 'online')",
  );
  insertTxn.run(1, 500, d);
  insertTxn.run(2, 1500, d);
  insertTxn.run(3, 300, d);
});

describe("monthlyOnboardingBySegment", () => {
  it("counts applications by segment for the current month", () => {
    const data = registry.monthlyOnboardingBySegment.run(db, { monthsBack: 12 });
    const table = data.results.find((r) => r.type === "table") as TableResult;
    const retailCount = table.rows
      .filter((r) => r.segment === "retail")
      .reduce((sum, r) => sum + Number(r.count), 0);
    const smeCount = table.rows
      .filter((r) => r.segment === "SME")
      .reduce((sum, r) => sum + Number(r.count), 0);
    expect(retailCount).toBe(5);
    expect(smeCount).toBe(3);
  });
});

describe("branchRejectionRate", () => {
  it("ranks branches by rejection rate, highest first", () => {
    const data = registry.branchRejectionRate.run(db, { monthsBack: 12 });
    const table = data.results.find((r) => r.type === "table") as TableResult;
    expect(table.rows[0]!.branch).toBe("Branch A");
    expect(table.rows[0]!.rejection_rate).toBe(50);
    expect(table.rows[1]!.branch).toBe("Branch B");
    expect(table.rows[1]!.rejection_rate).toBe(25);
  });
});

describe("retailVsSmeVolume", () => {
  it("reports KPI counts matching the fixture totals", () => {
    const data = registry.retailVsSmeVolume.run(db, { monthsBack: 12 });
    const kpis = data.results.filter((r) => r.type === "kpi") as KpiResult[];
    const retailKpi = kpis.find((k) => k.label.includes("Retail"))!;
    const smeKpi = kpis.find((k) => k.label.includes("SME"))!;
    expect(retailKpi.value).toBe(5);
    expect(smeKpi.value).toBe(3);
  });
});

describe("topFiveCustomersByTransactionValue", () => {
  it("ranks customers by total transaction value, highest first", () => {
    const data = registry.topFiveCustomersByTransactionValue.run(db, { topN: 2 });
    const chart = data.results.find((r) => r.type === "bar-chart") as BarChartResult;
    expect(chart.data).toHaveLength(2);
    expect(chart.data[0]!.customer).toBe("Customer Two");
    expect(chart.data[0]!.total).toBe(1500);
    expect(chart.data[1]!.customer).toBe("Customer One");
    expect(chart.data[1]!.total).toBe(500);
  });

  it("filters by segment when requested", () => {
    const data = registry.topFiveCustomersByTransactionValue.run(db, {
      topN: 5,
      segment: "retail",
    });
    const chart = data.results.find((r) => r.type === "bar-chart") as BarChartResult;
    expect(chart.data.map((d) => d.customer)).toEqual(["Customer One", "Customer Three"]);
  });
});
