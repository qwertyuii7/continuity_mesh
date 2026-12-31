import json
import re
import time
from typing import Any, TypeVar

from pydantic import BaseModel, ValidationError

from app.core.config import get_settings

T = TypeVar("T", bound=BaseModel)

_SECRET_PATTERN = re.compile(
    r"(?i)(api[_-]?key|token|secret|password|authorization|bearer\s+[a-z0-9._-]+)"
)


def redact_sensitive_text(text: str) -> str:
    return _SECRET_PATTERN.sub("[REDACTED]", text)


class LLMCallResult:
    def __init__(
        self,
        *,
        parsed: BaseModel,
        mode: str,
        model_id: str,
        latency_ms: int,
    ) -> None:
        self.parsed = parsed
        self.mode = mode  # "demo_reasoning" | "gemini"
        self.model_id = model_id
        self.latency_ms = latency_ms


class LLMProvider:
    """Provider adapter with Gemini structured output and deterministic Demo reasoning fallback."""

    def __init__(self) -> None:
        self.settings = get_settings()

    @property
    def active_mode(self) -> str:
        return "gemini" if self.settings.is_gemini_configured else "demo_reasoning"

    async def generate_structured(
        self,
        *,
        system_prompt: str,
        user_payload: dict[str, Any],
        output_schema: type[T],
        fallback_factory: Any,
    ) -> LLMCallResult:
        started = time.perf_counter()

        if not self.settings.is_gemini_configured:
            parsed = fallback_factory()
            elapsed = int((time.perf_counter() - started) * 1000)
            return LLMCallResult(
                parsed=parsed,
                mode="demo_reasoning",
                model_id="demo-reasoning-v1",
                latency_ms=elapsed,
            )

        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=self.settings.gemini_api_key)
            sanitized_json = redact_sensitive_text(json.dumps(user_payload, default=str))
            response = client.models.generate_content(
                model=self.settings.gemini_model,
                contents=sanitized_json,
                config=types.GenerateContentConfig(
                    system_instruction=system_prompt,
                    response_mime_type="application/json",
                    response_schema=output_schema,
                    temperature=0.1,
                ),
            )
            raw_text = response.text or "{}"
            parsed = output_schema.model_validate_json(raw_text)
            elapsed = int((time.perf_counter() - started) * 1000)
            return LLMCallResult(
                parsed=parsed,
                mode="gemini",
                model_id=self.settings.gemini_model,
                latency_ms=elapsed,
            )
        except (ValidationError, Exception):
            # Bounded safe fallback to deterministic demo reasoning if provider fails or returns invalid schema
            parsed = fallback_factory()
            elapsed = int((time.perf_counter() - started) * 1000)
            return LLMCallResult(
                parsed=parsed,
                mode="demo_reasoning",
                model_id="demo-reasoning-fallback",
                latency_ms=elapsed,
            )
