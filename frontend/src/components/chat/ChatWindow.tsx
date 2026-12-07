import { useChat } from "../../hooks/useChat";
import { MessageList } from "./MessageList";
import { MessageInput } from "./MessageInput";

const SUGGESTIONS = [
  "Show monthly onboarding applications by customer segment",
  "Which branches have the highest rejection rate?",
  "Compare retail and SME onboarding volumes",
  "Show the top five customers by transaction value",
];

export function ChatWindow() {
  const { messages, isLoading, sendQuestion } = useChat();

  return (
    <div className="chat-window">
      <header className="chat-header">
        <h1>Conversational Data Analyst</h1>
        <p>Ask natural-language questions about banking onboarding and transaction data.</p>
      </header>

      {messages.length === 0 && (
        <div className="suggestions">
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" onClick={() => sendQuestion(s)}>
              {s}
            </button>
          ))}
        </div>
      )}

      <MessageList messages={messages} />
      <MessageInput onSend={sendQuestion} disabled={isLoading} />
    </div>
  );
}
