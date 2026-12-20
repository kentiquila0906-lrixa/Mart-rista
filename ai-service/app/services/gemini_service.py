from __future__ import annotations

import json
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from google import genai
from google.genai import errors, types

ENV_PATH = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(dotenv_path=ENV_PATH)

EMBEDDING_DIM = 768
EMBEDDING_MODEL = os.getenv("GEMINI_EMBEDDING_MODEL", "gemini-embedding-001")
FLASH_MODEL = os.getenv("GEMINI_FLASH_MODEL", "gemini-3.5-flash-lite")
ANOMALY_FLAG_THRESHOLD = float(os.getenv("ANOMALY_FLAG_THRESHOLD", "0.70"))


class GeminiRateLimitError(Exception):
    """Raised when the free-tier Gemini API returns HTTP 429 / RESOURCE_EXHAUSTED."""


class GeminiServiceError(Exception):
    """Raised on non-rate-limit Gemini API failures."""


@dataclass
class AnomalyScreeningResult:
    anomaly_score: float
    is_flagged: bool
    anomaly_reason: Optional[str]


_client: Optional[genai.Client] = None


def _get_client() -> genai.Client:
    global _client
    if _client is None:
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if not api_key:
            raise RuntimeError("GEMINI_API_KEY is not set in ai-service/.env")
        _client = genai.Client(api_key=api_key)
    return _client


def _handle_genai_error(exc: Exception) -> None:
    if isinstance(exc, errors.APIError):
        status_code = getattr(exc, "code", None)
        message = str(exc)
        if status_code == 429 or "429" in message or "RESOURCE_EXHAUSTED" in message:
            raise GeminiRateLimitError(
                "Gemini API free-tier rate limit reached. Please retry shortly."
            ) from exc
        raise GeminiServiceError(f"Gemini API error ({status_code}): {message}") from exc
    raise GeminiServiceError(f"Unexpected Gemini error: {exc}") from exc


def generate_embedding(text: str, *, is_query: bool = False) -> list[float]:
    """Generate a 768-dimensional semantic embedding via Google Gemini API.

    Privacy: Caller must only pass listing title/description/course_code or search query.
    Never pass student PII (emails, full names, phone numbers).
    """
    cleaned = text.strip()
    if not cleaned:
        raise ValueError("Cannot embed empty text.")

    task_type = "RETRIEVAL_QUERY" if is_query else "RETRIEVAL_DOCUMENT"

    try:
        client = _get_client()
        response = client.models.embed_content(
            model=EMBEDDING_MODEL,
            contents=cleaned,
            config=types.EmbedContentConfig(
                output_dimensionality=EMBEDDING_DIM,
                task_type=task_type,
            ),
        )
    except Exception as exc:
        _handle_genai_error(exc)

    if not response.embeddings or not response.embeddings[0].values:
        raise GeminiServiceError("Gemini returned an empty embedding vector.")

    vector = [float(v) for v in response.embeddings[0].values]
    if len(vector) != EMBEDDING_DIM:
        raise GeminiServiceError(
            f"Expected {EMBEDDING_DIM}-D embedding from Gemini, received {len(vector)}-D."
        )
    return vector


def screen_listing_anomaly(
    *,
    title: str,
    description: str,
    price: float,
    condition_tag: str,
    course_code: Optional[str] = None,
) -> AnomalyScreeningResult:
    """Screen listing text for prohibited, counterfeit, or deceptive content via Gemini Flash.

    Privacy: Only non-PII listing fields are sent to Gemini.
    """
    prompt = (
        "You are a safety moderator for the Notre Dame of Marbel University (NDMU) "
        "closed-loop student community marketplace (course materials and everyday campus items). "
        "Evaluate the following listing ONLY for:\n"
        "1. Prohibited campus items (weapons, drugs, alcohol, vapes, exam answer leaks, "
        "academic cheating services, pirated software/PDFs).\n"
        "2. Counterfeit or scam indicators.\n"
        "3. Deceptive or absurdly anomalous pricing for a student item (PHP currency).\n\n"
        "Legitimate textbooks, lab coats, calculators, drafting tools, uniforms, study kits, "
        "as well as everyday student community items (campus snacks/food, dorm essentials, "
        "gadgets, accessories, student merch) should receive a low anomaly_score (0.00 to 0.25).\n\n"
        "Return strict JSON with exactly two keys:\n"
        '  "anomaly_score": number between 0.00 and 1.00,\n'
        '  "anomaly_reason": short string if anomaly_score >= 0.40 else null\n\n'
        f"Title: {title}\n"
        f"Course Code: {course_code or 'None'}\n"
        f"Condition: {condition_tag}\n"
        f"Price (PHP): {price:.2f}\n"
        f"Description: {description}\n"
    )

    try:
        client = _get_client()
        response = client.models.generate_content(
            model=FLASH_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.0,
            ),
        )
    except Exception as exc:
        _handle_genai_error(exc)

    raw_text = (response.text or "").strip()
    try:
        parsed = json.loads(raw_text)
        score = float(parsed.get("anomaly_score", 0.0))
        score = max(0.0, min(1.0, round(score, 3)))
        reason = parsed.get("anomaly_reason")
        if reason is not None:
            reason = str(reason).strip() or None
    except (json.JSONDecodeError, TypeError, ValueError) as exc:
        raise GeminiServiceError(f"Failed to parse Gemini anomaly JSON: {raw_text}") from exc

    return AnomalyScreeningResult(
        anomaly_score=score,
        is_flagged=score >= ANOMALY_FLAG_THRESHOLD,
        anomaly_reason=reason,
    )
