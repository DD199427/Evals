import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CopyButton } from "../common/CopyButton";
import { rowsToCsv } from "../../utils/toCsv";
import type { LineChartResult } from "../../api/types";

const SERIES_COLORS = ["#257de0", "#f47230"];

export function LineChartView({ result }: { result: LineChartResult }) {
  return (
    <div className="result-block">
      <div className="chart-container">
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={result.data} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
            <CartesianGrid stroke="#e7e7e7" vertical={false} />
            <XAxis dataKey={result.xKey} tick={{ fill: "#666666", fontSize: 12 }} />
            <YAxis tick={{ fill: "#666666", fontSize: 12 }} />
            <Tooltip />
            {result.series.length > 1 && <Legend />}
            {result.series.map((s, i) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
                strokeWidth={2}
                dot={{ r: 3 }}
              />
            ))}
          </LineChart>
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
