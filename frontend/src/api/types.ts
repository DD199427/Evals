// Mirrors backend/src/types/api.ts. Kept in sync by hand since the two apps
// are independent packages with no shared types module.

export type ChartSeries = Record<string, string | number>;

export interface TextResult {
  type: "text";
  text: string;
}

export interface TableResult {
  type: "table";
  columns: string[];
  rows: Record<string, string | number>[];
}

export interface KpiResult {
  type: "kpi";
  label: string;
  value: string | number;
  unit?: string;
}

export interface BarChartResult {
  type: "bar-chart";
  xKey: string;
  series: { key: string; label: string }[];
  data: ChartSeries[];
}

export interface LineChartResult {
  type: "line-chart";
  xKey: string;
  series: { key: string; label: string }[];
  data: ChartSeries[];
}

export type AskResultData = TextResult | TableResult | KpiResult | BarChartResult | LineChartResult;

export interface AskResultPayload {
  summary: string;
  results: AskResultData[];
}

export type ApiErrorCode = "VALIDATION_ERROR" | "UNSUPPORTED_QUESTION" | "NOT_FOUND" | "INTERNAL_ERROR";

export type ApiResponse<T> =
  | { success: true; data: T; meta?: { intent?: string } }
  | { success: false; error: { code: ApiErrorCode; message: string } };
