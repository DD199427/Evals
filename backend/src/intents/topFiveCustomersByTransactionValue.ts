import type Database from "better-sqlite3";
import type { TopCustomersParams } from "../validation/schemas.js";
import type { AskResultPayload } from "../types/api.js";

interface Row {
  customer: string;
  segment: string;
  total: number;
}

const BASE_QUERY = `
  SELECT c.name AS customer, c.segment AS segment, SUM(t.amount) AS total
  FROM transactions t
  JOIN customers c ON c.id = t.customer_id
`;

const SEGMENT_FILTERED_QUERY = `${BASE_QUERY}
  WHERE c.segment = ?
  GROUP BY c.id
  ORDER BY total DESC
  LIMIT ?
`;

const UNFILTERED_QUERY = `${BASE_QUERY}
  GROUP BY c.id
  ORDER BY total DESC
  LIMIT ?
`;

export function run(db: Database.Database, params: TopCustomersParams): AskResultPayload {
  // Both branches use a fixed, pre-written SQL string with only bound parameters —
  // the optional segment filter never changes the query text dynamically per request.
  const rows = params.segment
    ? (db.prepare(SEGMENT_FILTERED_QUERY).all(params.segment, params.topN) as Row[])
    : (db.prepare(UNFILTERED_QUERY).all(params.topN) as Row[]);

  const scope = params.segment ? ` among ${params.segment} customers` : "";

  return {
    summary: `Top ${params.topN} customers by transaction value${scope}.`,
    results: [
      {
        type: "table",
        columns: ["customer", "segment", "total"],
        rows: rows.map((r) => ({ customer: r.customer, segment: r.segment, total: r.total })),
      },
      {
        type: "bar-chart",
        xKey: "customer",
        series: [{ key: "total", label: "Transaction value" }],
        data: rows.map((r) => ({ customer: r.customer, total: r.total })),
      },
    ],
  };
}
