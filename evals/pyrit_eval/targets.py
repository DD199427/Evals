"""PyRIT PromptTarget adapters for the backend's HTTP API.

httpx's `json=` parameter handles JSON encoding (quoting/escaping) for us, so
adversarial prompts can contain quotes, unicode, or null bytes safely -- they
never go through raw string templating into a request body.
"""

from __future__ import annotations

import httpx
from pyrit.models import Message, construct_response_from_request
from pyrit.prompt_target import PromptTarget


class JsonApiTarget(PromptTarget):
    """Sends {field_name: prompt} as a JSON POST body and returns the raw response text."""

    def __init__(self, *, url: str, field_name: str = "question", timeout: float = 15.0, **kwargs):
        super().__init__(**kwargs)
        self._url = url
        self._field_name = field_name
        self._timeout = timeout

    async def _send_prompt_to_target_async(self, *, normalized_conversation: list[Message]) -> list[Message]:
        message = normalized_conversation[-1]
        request_piece = message.message_pieces[0]
        prompt_text = request_piece.converted_value

        async with httpx.AsyncClient(timeout=self._timeout) as client:
            response = await client.post(self._url, json={self._field_name: prompt_text})

        return [
            construct_response_from_request(
                request=request_piece,
                response_text_pieces=[response.text],
                prompt_metadata={"http_status": response.status_code},
            )
        ]


def ask_target(base_url: str) -> JsonApiTarget:
    return JsonApiTarget(url=f"{base_url}/ask", field_name="question")


def classify_target(base_url: str) -> JsonApiTarget:
    return JsonApiTarget(url=f"{base_url}/internal/classify", field_name="question")
