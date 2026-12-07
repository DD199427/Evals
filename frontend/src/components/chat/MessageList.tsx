import { useEffect, useRef } from "react";
import type { ChatMessage as ChatMessageType } from "../../hooks/useChat";
import { ChatMessage } from "./ChatMessage";

export function MessageList({ messages }: { messages: ChatMessageType[] }) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="message-list message-list-empty">
        <p>Ask a question like "Show the top five customers by transaction value".</p>
      </div>
    );
  }

  return (
    <div className="message-list">
      {messages.map((m) => (
        <ChatMessage key={m.id} message={m} />
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
