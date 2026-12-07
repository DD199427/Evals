import type { ApiResponse, AskResultPayload } from "./types";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000/api";

export async function askQuestion(question: string): Promise<ApiResponse<AskResultPayload>> {
  const response = await fetch(`${API_BASE_URL}/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });

  if (!response.ok) {
    return {
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: `Request failed with status ${response.status}.`,
      },
    };
  }

  return (await response.json()) as ApiResponse<AskResultPayload>;
}
