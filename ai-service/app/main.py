from __future__ import annotations

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse

from app.schemas import (
    EmbedListingRequest,
    EmbedListingResponse,
    RecalculateCredibilityRequest,
    RecalculateCredibilityResponse,
    SearchListingItem,
    SearchRequest,
    SearchResponse,
)
from app.services.credibility_service import recalculate_user_credibility
from app.services.db import format_pgvector, get_db_connection
from app.services.gemini_service import (
    EMBEDDING_DIM,
    GeminiRateLimitError,
    GeminiServiceError,
    generate_embedding,
    screen_listing_anomaly,
)

app = FastAPI(
    title="NDMU Mart-rista AI Semantic Engine",
    version="0.2.0",
    description="Google Gemini 768-D semantic search, Flash anomaly screening, and dynamic credibility scoring.",
)


@app.exception_handler(GeminiRateLimitError)
async def gemini_rate_limit_handler(_request: Request, exc: GeminiRateLimitError) -> JSONResponse:
    return JSONResponse(
        status_code=429,
        content={"detail": str(exc), "error_code": "GEMINI_RATE_LIMITED"},
    )


@app.exception_handler(GeminiServiceError)
async def gemini_service_error_handler(_request: Request, exc: GeminiServiceError) -> JSONResponse:
    return JSONResponse(
        status_code=502,
        content={"detail": str(exc), "error_code": "GEMINI_UPSTREAM_ERROR"},
    )


@app.get("/health")
def health_check() -> dict[str, str]:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1 AS ok")
            cur.fetchone()
    return {"status": "ok", "service": "ndmu-ai-semantic-engine"}


NDMU_COURSE_NAMES: dict[str, str] = {
    "BSACCTCY": "Bachelor of Science in Accountancy",
    "BSMA": "Bachelor of Science in Management Accounting",
    "BA-COMM": "Bachelor of Arts in Communication",
    "BA-PHILO": "Bachelor of Arts in Philosophy",
    "BA-POLSC": "Bachelor of Arts in Political Science",
    "BA-PSYC": "Bachelor of Arts in Psychology",
    "BPA": "Bachelor of Public Administration",
    "BSBA(WS)-MM": "Bachelor of Science in Business Administration major in Marketing Management Weekend Class for Working Students",
    "BSBA-FINMGT": "Bachelor of Science in Business Administration major in Financial Management",
    "BSBA-HRDM": "Bachelor of Science in Business Administration major in Human Resource Development Management",
    "BSBA-MKTMG": "Bachelor of Science in Business Administration major in Marketing Management",
    "BLIS": "Bachelor of Library and Information Science",
    "BSCS": "Bachelor of Science in Computer Science",
    "BSIT": "Bachelor of Science in Information Technology",
    "BEED": "Bachelor of Elementary Education",
    "BPED": "Bachelor of Physical Education",
    "BSED-BIOSCI": "Bachelor of Secondary Education major in Biological Science",
    "BSED-ENGL": "Bachelor of Secondary Education major in English",
    "BSED-FIL": "Bachelor of Secondary Education major in Filipino",
    "BSED-MATH": "Bachelor of Secondary Education major in Mathematics",
    "BSED-PHYSCI": "Bachelor of Secondary Education major in Physical Science",
    "BSED-RE": "Bachelor of Secondary Education major in Religious Education",
    "BSED-SCI": "Bachelor of Secondary Education major in Science",
    "BSED-SS": "Bachelor of Secondary Education major in Social Studies",
    "BSARCH": "Bachelor of Science in Architecture",
    "BSCE": "Bachelor of Science in Civil Engineering",
    "BSCE-SE": "Bachelor of Science in Civil Engineering major in Structural Engineering",
    "BSCOMP E": "Bachelor of Science in Computer Engineering",
    "BSECE": "Bachelor of Science in Electronics Engineering",
    "BSELEC E": "Bachelor of Science in Electrical Engineering",
    "BSHM": "Bachelor of Science in Hospitality Management",
    "JD": "Juris Doctor",
    "BSMEDTECH": "Bachelor of Science in Medical Technology",
}


@app.post("/embed-listing", response_model=EmbedListingResponse)
def embed_listing(payload: EmbedListingRequest) -> EmbedListingResponse:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT l.listing_id,
                       l.title,
                       l.description,
                       l.price,
                       l.condition_tag,
                       l.status,
                       l.subject_tag,
                       COALESCE(l.course_tags, ARRAY[]::text[]) AS course_tags,
                       c.course_code
                FROM listings l
                LEFT JOIN courses c ON l.course_id = c.course_id
                WHERE l.listing_id = %s
                """,
                (str(payload.listing_id),),
            )
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Listing not found.")

            title = payload.title if payload.title is not None else row["title"]
            description = payload.description if payload.description is not None else row["description"]
            course_code = payload.course_code if payload.course_code is not None else (row["subject_tag"] or row["course_code"])
            course_tags = row["course_tags"] or []
            price = float(payload.price if payload.price is not None else row["price"])
            condition_tag = payload.condition_tag if payload.condition_tag is not None else row["condition_tag"]

            # Privacy: only listing metadata (no student PII) is sent to Gemini
            text_to_embed = f"{title}. {description}"
            if course_tags:
                expanded = [
                    f"{code} ({NDMU_COURSE_NAMES[code]})" if code in NDMU_COURSE_NAMES else code
                    for code in course_tags
                ]
                text_to_embed = f"{text_to_embed} Courses: {', '.join(expanded)}."
            if course_code:
                text_to_embed = f"[{course_code}] {text_to_embed}"

            vector = generate_embedding(text_to_embed, is_query=False)
            vector_literal = format_pgvector(vector)

            screening = screen_listing_anomaly(
                title=title,
                description=description,
                price=price,
                condition_tag=condition_tag,
                course_code=course_code,
            )

            next_status = "flagged" if screening.is_flagged else row["status"]

            cur.execute(
                """
                UPDATE listings
                SET embedding_vector = %s::vector,
                    anomaly_score = %s,
                    anomaly_reason = %s,
                    status = %s
                WHERE listing_id = %s
                """,
                (
                    vector_literal,
                    screening.anomaly_score,
                    screening.anomaly_reason,
                    next_status,
                    str(payload.listing_id),
                ),
            )
            conn.commit()

    return EmbedListingResponse(
        listing_id=payload.listing_id,
        embedding_dimensions=EMBEDDING_DIM,
        anomaly_score=screening.anomaly_score,
        anomaly_reason=screening.anomaly_reason,
        status=next_status,
    )


@app.post("/search", response_model=SearchResponse)
def semantic_search(payload: SearchRequest) -> SearchResponse:
    query_vector = generate_embedding(payload.query, is_query=True)
    vector_literal = format_pgvector(query_vector)

    MIN_SIMILARITY = 0.40
    query_upper = payload.query.strip().upper()

    where_clauses = [
        "l.status = 'available'",
        "l.embedding_vector IS NOT NULL",
        "u.account_status <> 'suspended'",
        "((1 - (l.embedding_vector <=> %s::vector)) >= %s OR EXISTS (SELECT 1 FROM unnest(COALESCE(l.course_tags, ARRAY[]::text[])) AS ct WHERE UPPER(ct) = %s))",
    ]
    params: list[object] = [vector_literal, vector_literal, MIN_SIMILARITY, query_upper]

    if payload.college_code:
        where_clauses.append("col.college_code = %s")
        params.append(payload.college_code)
    if payload.course_id:
        where_clauses.append("l.course_id = %s")
        params.append(str(payload.course_id))
    if payload.condition_tag:
        where_clauses.append("l.condition_tag = %s")
        params.append(payload.condition_tag)
    if payload.min_rating is not None:
        where_clauses.append("u.credibility_score >= %s")
        params.append(payload.min_rating)

    params.extend([vector_literal, payload.limit, payload.offset])
    where_sql = " AND ".join(where_clauses)

    # Strictly project display fields ONLY; never select or return embedding_vector
    sql = f"""
        SELECT l.listing_id,
               l.title,
               l.price::float AS price,
               l.quantity,
               l.condition_tag,
               l.image_url,
               COALESCE(l.image_urls, ARRAY[]::text[]) AS image_urls,
               l.seller_id,
               u.credibility_score::float AS credibility_score,
               l.subject_tag,
               COALESCE(l.course_tags, ARRAY[]::text[]) AS course_tags,
               c.course_code,
               col.college_code,
               ROUND((1 - (l.embedding_vector <=> %s::vector))::numeric, 4)::float AS similarity_score
        FROM listings l
        JOIN users u ON l.seller_id = u.user_id
        LEFT JOIN courses c ON l.course_id = c.course_id
        LEFT JOIN colleges col ON COALESCE(l.college_id, c.college_id) = col.college_id
        WHERE {where_sql}
        ORDER BY l.embedding_vector <=> %s::vector ASC
        LIMIT %s OFFSET %s
    """

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(sql, params)
            rows = cur.fetchall()

    results = [SearchListingItem(**row) for row in rows]
    return SearchResponse(
        query=payload.query,
        count=len(results),
        limit=payload.limit,
        offset=payload.offset,
        results=results,
    )


@app.post("/recalculate-credibility", response_model=RecalculateCredibilityResponse)
def recalculate_credibility(
    payload: RecalculateCredibilityRequest,
) -> RecalculateCredibilityResponse:
    result = recalculate_user_credibility(payload.user_id)
    if result is None:
        raise HTTPException(status_code=404, detail="User not found.")
    return result
