import type Database from "better-sqlite3";
import type { MonthsBackParams } from "../validation/schemas.js";
import type { AskResultPayload, ChartSeries } from "../types/api.js";

interface Row {
  month: string;
  segment: string;
  count: number;
}

export function run(db: Database.Database, params: MonthsBackParams): AskResultPayload {
  const rows = db
    .prepare(
      `SELECT strftime('%Y-%m', submitted_at) AS month, segment, COUNT(*) AS count
       FROM onboarding_applications
       WHERE submitted_at >= date('now', '-' || ? || ' months')
       GROUP BY month, segment
       ORDER BY month ASC`,
    )
    .all(params.monthsBack) as Row[];

  const months = Array.from(new Set(rows.map((r) => r.month))).sort();
  const data: ChartSeries[] = months.map((month) => {
    const entry: ChartSeries = { month };
    for (const segment of ["retail", "SME"]) {
      const match = rows.find((r) => r.month === month && r.segment === segment);
      entry[segment] = match ? match.count : 0;
    }
    return entry;
  });

  return {
    summary: `Monthly onboarding applications by customer segment over the last ${params.monthsBack} months.`,
    results: [
      {
        type: "line-chart",
        xKey: "month",
        series: [
          { key: "retail", label: "Retail" },
          { key: "SME", label: "SME" },
        ],
        data,
      },
      {
        type: "table",
        columns: ["month", "segment", "count"],
        rows: rows.map((r) => ({ month: r.month, segment: r.segment, count: r.count })),
      },
    ],
  };
}
