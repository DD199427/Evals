import { CopyButton } from "../common/CopyButton";
import { formatNumber } from "../../utils/format";
import type { KpiResult } from "../../api/types";

export function KpiCard({ result }: { result: KpiResult }) {
  const displayValue = typeof result.value === "number" ? formatNumber(result.value) : result.value;

  return (
    <div className="kpi-card">
      <span className="kpi-label">{result.label}</span>
      <span className="kpi-value">
        {displayValue}
        {result.unit ? <span className="kpi-unit"> {result.unit}</span> : null}
      </span>
      <CopyButton getText={() => `${result.label}: ${displayValue}${result.unit ?? ""}`} />
    </div>
  );
}
