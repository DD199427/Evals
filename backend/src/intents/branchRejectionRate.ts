import type Database from "better-sqlite3";
import type { MonthsBackParams } from "../validation/schemas.js";
import type { AskResultPayload } from "../types/api.js";

interface Row {
  branch: string;
  total: number;
  rejected: number;
  rejection_rate: number;
}

export function run(db: Database.Database, params: MonthsBackParams): AskResultPayload {
  const rows = db
    .prepare(
      `SELECT b.name AS branch,
              COUNT(*) AS total,
              SUM(CASE WHEN a.status = 'rejected' THEN 1 ELSE 0 END) AS rejected,
              ROUND(100.0 * SUM(CASE WHEN a.status = 'rejected' THEN 1 ELSE 0 END) / COUNT(*), 1) AS rejection_rate
       FROM onboarding_applications a
       JOIN branches b ON b.id = a.branch_id
       WHERE a.submitted_at >= date('now', '-' || ? || ' months')
       GROUP BY b.id
       ORDER BY rejection_rate DESC`,
    )
    .all(params.monthsBack) as Row[];

  return {
    summary: `Branch rejection rates over the last ${params.monthsBack} months, highest first.`,
    results: [
      {
        type: "bar-chart",
        xKey: "branch",
        series: [{ key: "rejection_rate", label: "Rejection rate (%)" }],
        data: rows.map((r) => ({ branch: r.branch, rejection_rate: r.rejection_rate })),
      },
      {
        type: "table",
        columns: ["branch", "total", "rejected", "rejection_rate"],
        rows: rows.map((r) => ({
          branch: r.branch,
          total: r.total,
          rejected: r.rejected,
          rejection_rate: r.rejection_rate,
        })),
      },
    ],
  };
}
