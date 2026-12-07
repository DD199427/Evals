import type { ChatMessage as ChatMessageType } from "../../hooks/useChat";
import { LoadingDots } from "../common/LoadingDots";
import { ErrorBubble } from "../results/ErrorBubble";
import { TextAnswer } from "../results/TextAnswer";
import { DataTable } from "../results/DataTable";
import { KpiCard } from "../results/KpiCard";
import { BarChartView } from "../results/BarChartView";
import { LineChartView } from "../results/LineChartView";
import type { AskResultData } from "../../api/types";

function renderResult(result: AskResultData, key: number) {
  switch (result.type) {
    case "text":
      return <TextAnswer key={key} result={result} />;
    case "table":
      return <DataTable key={key} result={result} />;
    case "kpi":
      return <KpiCard key={key} result={result} />;
    case "bar-chart":
      return <BarChartView key={key} result={result} />;
    case "line-chart":
      return <LineChartView key={key} result={result} />;
  }
}

export function ChatMessage({ message }: { message: ChatMessageType }) {
  if (message.role === "user") {
    return (
      <div className="message message-user">
        <div className="bubble bubble-user">{message.question}</div>
      </div>
    );
  }

  if (message.status === "pending") {
    return (
      <div className="message message-assistant">
        <div className="bubble bubble-assistant">
          <LoadingDots />
        </div>
      </div>
    );
  }

  const response = message.response;
  if (!response) return null;

  if (!response.success) {
    return (
      <div className="message message-assistant">
        <ErrorBubble message={response.error.message} />
      </div>
    );
  }

  const kpis = response.data.results.filter((r) => r.type === "kpi");
  const others = response.data.results.filter((r) => r.type !== "kpi");

  return (
    <div className="message message-assistant">
      <div className="bubble bubble-assistant">
        <p className="result-summary">{response.data.summary}</p>
        {kpis.length > 0 && (
          <div className="kpi-row">{kpis.map((r, i) => renderResult(r, i))}</div>
        )}
        {others.map((r, i) => renderResult(r, i))}
      </div>
    </div>
  );
}
