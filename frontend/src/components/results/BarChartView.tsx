import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CopyButton } from "../common/CopyButton";
import { rowsToCsv } from "../../utils/toCsv";
import type { BarChartResult } from "../../api/types";

const SERIES_COLORS = ["#257de0", "#f47230"];

export function BarChartView({ result }: { result: BarChartResult }) {
  return (
    <div className="result-block">
      <div className="chart-container">
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={result.data} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
            <CartesianGrid stroke="#e7e7e7" vertical={false} />
            <XAxis dataKey={result.xKey} tick={{ fill: "#666666", fontSize: 12 }} />
            <YAxis tick={{ fill: "#666666", fontSize: 12 }} />
            <Tooltip />
            {result.series.length > 1 && <Legend />}
            {result.series.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                fill={SERIES_COLORS[i % SERIES_COLORS.length]}
                radius={[4, 4, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <CopyButton
        label="Copy chart data as CSV"
        getText={() =>
          rowsToCsv(
            [result.xKey, ...result.series.map((s) => s.key)],
            result.data as Record<string, string | number>[],
          )
        }
      />
    </div>
  );
}
