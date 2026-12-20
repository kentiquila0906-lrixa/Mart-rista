from __future__ import annotations

import os
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

import psycopg
from dotenv import load_dotenv
from psycopg.rows import dict_row

ENV_PATH = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(dotenv_path=ENV_PATH)

EXPECTED_VECTOR_DIM = 768


def get_database_url() -> str:
    url = os.getenv("DATABASE_URL", "").strip()
    if not url:
        raise RuntimeError("DATABASE_URL is not set in ai-service/.env")
    return url


@contextmanager
def get_db_connection() -> Iterator[psycopg.Connection]:
    conn = psycopg.connect(get_database_url(), row_factory=dict_row)
    try:
        yield conn
    finally:
        conn.close()


def format_pgvector(values: list[float]) -> str:
    if len(values) != EXPECTED_VECTOR_DIM:
        raise ValueError(
            f"Expected {EXPECTED_VECTOR_DIM}-dimensional vector, got {len(values)}"
        )
    return "[" + ",".join(f"{float(v):.8f}" for v in values) + "]"
