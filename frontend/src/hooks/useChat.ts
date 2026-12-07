import { useCallback, useState } from "react";
import { askQuestion } from "../api/client";
import type { ApiResponse, AskResultPayload } from "../api/types";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  question?: string;
  status: "pending" | "done";
  response?: ApiResponse<AskResultPayload>;
}

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const sendQuestion = useCallback(async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed) return;

    const userMessage: ChatMessage = {
      id: makeId(),
      role: "user",
      question: trimmed,
      status: "done",
    };
    const assistantMessage: ChatMessage = {
      id: makeId(),
      role: "assistant",
      status: "pending",
    };

    setMessages((prev) => [...prev, userMessage, assistantMessage]);
    setIsLoading(true);

    let response: ApiResponse<AskResultPayload>;
    try {
      response = await askQuestion(trimmed);
    } catch {
      response = {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Could not reach the server." },
      };
    }

    setMessages((prev) =>
      prev.map((m) => (m.id === assistantMessage.id ? { ...m, status: "done", response } : m)),
    );
    setIsLoading(false);
  }, []);

  return { messages, isLoading, sendQuestion };
}
