import { CopyButton } from "../common/CopyButton";
import type { TextResult } from "../../api/types";

export function TextAnswer({ result }: { result: TextResult }) {
  return (
    <div className="result-block">
      <p className="text-answer">{result.text}</p>
      <CopyButton getText={() => result.text} />
    </div>
  );
}
