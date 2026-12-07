import type Database from "better-sqlite3";
import type { MonthsBackParams } from "../validation/schemas.js";
import type { AskResultPayload } from "../types/api.js";

interface Row {
  segment: string;
  count: number;
}

export function run(db: Database.Database, params: MonthsBackParams): AskResultPayload {
  const rows = db
    .prepare(
      `SELECT segment, COUNT(*) AS count
       FROM onboarding_applications
       WHERE submitted_at >= date('now', '-' || ? || ' months')
       GROUP BY segment`,
    )
    .all(params.monthsBack) as Row[];

  const retail = rows.find((r) => r.segment === "retail")?.count ?? 0;
  const sme = rows.find((r) => r.segment === "SME")?.count ?? 0;

  return {
    summary: `Retail vs SME onboarding volume over the last ${params.monthsBack} months.`,
    results: [
      {
        type: "kpi",
        label: "Retail applications",
        value: retail,
      },
      {
        type: "kpi",
        label: "SME applications",
        value: sme,
      },
      {
        type: "bar-chart",
        xKey: "segment",
        series: [{ key: "count", label: "Applications" }],
        data: rows.map((r) => ({ segment: r.segment, count: r.count })),
      },
    ],
  };
}
