import { CopyButton } from "../common/CopyButton";
import { rowsToCsv } from "../../utils/toCsv";
import { formatNumber } from "../../utils/format";
import type { TableResult } from "../../api/types";

export function DataTable({ result }: { result: TableResult }) {
  return (
    <div className="result-block">
      <table className="data-table">
        <thead>
          <tr>
            {result.columns.map((col) => (
              <th key={col}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {result.rows.map((row, i) => (
            <tr key={i}>
              {result.columns.map((col) => {
                const value = row[col] ?? "";
                return (
                  <td key={col}>{typeof value === "number" ? formatNumber(value) : value}</td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <CopyButton
        label="Copy as CSV"
        getText={() => rowsToCsv(result.columns, result.rows)}
      />
    </div>
  );
}
