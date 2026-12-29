"""Backfill applicable course_tags on existing listings & add 15 new NDMU listings with 768-D Gemini embeddings."""
from __future__ import annotations

import time
from dotenv import load_dotenv

load_dotenv(".env")

from app.main import NDMU_COURSE_NAMES
from app.services.db import format_pgvector, get_db_connection
from app.services.gemini_service import generate_embedding

# Keyword-to-course_tags rules for EXISTING listings (only applied where genuinely course-specific;
# college-wide / general campus items intentionally remain with empty course_tags).
BACKFILL_RULES: list[tuple[str, list[str]]] = [
    ("Arduino Uno R3", ["BSCOMP E", "BSECE", "BSELEC E", "BSIT", "BSCS"]),
    ("Staedtler Technical Drawing", ["BSARCH", "BSCE"]),
    ("36-Inch Acrylic T-Square", ["BSARCH", "BSCE"]),
    ("Digital Multimeter Tester", ["BSELEC E", "BSECE", "BSCOMP E"]),
    ("Stainless Steel Vernier Caliper", ["BSCE", "BSCE-SE", "BSARCH"]),
    ("Database System Concepts", ["BSIT", "BSCS", "BLIS"]),
    ("Operating System Concepts", ["BSCS", "BSIT"]),
    ("Introduction to Algorithms", ["BSCS", "BSIT"]),
    ("Structural Analysis", ["BSCE", "BSCE-SE"]),
    ("Casio fx-991ES PLUS", ["BSCE", "BSCE-SE", "BSCOMP E", "BSECE", "BSELEC E", "BSARCH", "BSED-MATH"]),
    ("Henry's Clinical Diagnosis", ["BSMEDTECH"]),
    ("Texas Instruments BA II Plus", ["BSACCTCY", "BSMA", "BSBA-FINMGT"]),
    ("Intermediate Accounting", ["BSACCTCY", "BSMA"]),
    ("Philippine Income Taxation", ["BSACCTCY", "BSMA"]),
    ("Accounting Worksheet Pads", ["BSACCTCY", "BSMA"]),
    ("Obligations and Contracts", ["BSACCTCY", "BSMA", "JD"]),
    ("Strategic Management", ["BSBA-MKTMG", "BSBA-HRDM", "BSBA-FINMGT", "BSBA(WS)-MM"]),
    ("Complete LET", ["BEED", "BPED", "BSED-BIOSCI", "BSED-ENGL", "BSED-FIL", "BSED-MATH", "BSED-PHYSCI", "BSED-RE", "BSED-SCI", "BSED-SS"]),
    ("Stewart Calculus", ["BSED-MATH", "BSCE", "BSCOMP E", "BSECE", "BSELEC E"]),
    ("Biology Dissection Kit", ["BSED-BIOSCI", "BSED-SCI", "BSMEDTECH"]),
    ("Abnormal Psychology", ["BA-PSYC"]),
    ("Camera & Smartphone Tripod", ["BA-COMM"]),
]

# 15 new realistic NDMU listings (mix of course-specific and college-wide/general items)
NEW_LISTINGS: list[dict] = [
    {
        "college": "CBGA",
        "courses": ["BSHM"],
        "title": "Chef's Double-Breasted White Culinary Uniform + Toque & Apron (M)",
        "description": "Clean hospitality & culinary laboratory uniform with black waist apron and chef hat. Used for 1 semester in kitchen lab.",
        "price": 680.00,
        "qty": 1,
        "condition": "Like New",
    },
    {
        "college": "CBGA",
        "courses": ["BPA"],
        "title": "Philippine Local Government Code (RA 7160) Annotated Handbook",
        "description": "Pocket reference on Philippine public administration, LGU governance, and decentralization policies.",
        "price": 290.00,
        "qty": 2,
        "condition": "Good",
    },
    {
        "college": "CBGA",
        "courses": ["BSBA-HRDM", "BSBA-MKTMG", "BSBA(WS)-MM"],
        "title": "Human Resource Management (Dessler 16th Ed.) Softbound",
        "description": "Comprehensive HR recruitment, compensation, and labor relations textbook. Clean pages with plastic cover.",
        "price": 520.00,
        "qty": 1,
        "condition": "Good",
    },
    {
        "college": "CAS",
        "courses": ["BA-POLSC", "JD"],
        "title": "The 1987 Philippine Constitution: A Commentary (Bernas)",
        "description": "Essential constitutional law reference for Political Science and Juris Doctor students. Crisp binding.",
        "price": 750.00,
        "qty": 1,
        "condition": "Like New",
    },
    {
        "college": "CAS",
        "courses": ["BA-PHILO"],
        "title": "History of Western Philosophy (Bertrand Russell) Paperback",
        "description": "Classic philosophy survey covering Ancient, Medieval, and Modern thinkers. Lightly annotated.",
        "price": 320.00,
        "qty": 1,
        "condition": "Good",
    },
    {
        "college": "CEAC",
        "courses": ["BLIS"],
        "title": "Dewey Decimal Classification (DDC) & RDA Cataloging Study Guide",
        "description": "Printed cataloging and classification workbook with MARC21 practice exercises for Library & Information Science.",
        "price": 260.00,
        "qty": 2,
        "condition": "Good",
    },
    {
        "college": "CEAC",
        "courses": ["BSIT", "BSCS"],
        "title": "Cat6 Ethernet Crimping Tool Kit + RJ45 Connectors & Cable Tester",
        "description": "Networking lab toolkit with modular crimper, LAN cable continuity tester, wire stripper, and 50 RJ45 plugs.",
        "price": 490.00,
        "qty": 2,
        "condition": "Like New",
    },
    {
        "college": "CEAC",
        "courses": ["BSARCH"],
        "title": "A3 Tracing Paper Pad (50 Sheets) + Architectural Furniture Templates",
        "description": "High-transparency A3 vellum tracing pad with 1:50 and 1:100 floor plan stencil templates.",
        "price": 270.00,
        "qty": 3,
        "condition": "Brand New",
    },
    {
        "college": "CED",
        "courses": ["BPED"],
        "title": "Digital Sports Stopwatch + Stainless Referee Whistle with Lanyard",
        "description": "Water-resistant lap-timer stopwatch and loud pea-less referee whistle for PE practicum and intramurals.",
        "price": 220.00,
        "qty": 3,
        "condition": "Brand New",
    },
    {
        "college": "CED",
        "courses": ["BSED-ENGL"],
        "title": "World Literature & Literary Criticism Anthology (Norton Selection)",
        "description": "Compilation of classic prose, poetry, and critical theory essays for English education majors.",
        "price": 360.00,
        "qty": 1,
        "condition": "Good",
    },
    {
        "college": "CED",
        "courses": ["BSED-FIL"],
        "title": "Komunikasyon at Pananaliksik sa Wika at Kulturang Pilipino",
        "description": "Filipino linguistics and discourse textbook for BSED-FIL students. Minimal pencil notes.",
        "price": 240.00,
        "qty": 2,
        "condition": "Good",
    },
    {
        "college": "CED",
        "courses": ["BSED-RE"],
        "title": "Catechism of the Catholic Church (Pocket Edition) + New American Bible",
        "description": "Clean Religious Education reference bundle with protective plastic covers.",
        "price": 410.00,
        "qty": 1,
        "condition": "Like New",
    },
    {
        "college": "CHS",
        "courses": ["BSMEDTECH"],
        "title": "Phlebotomy Practice Kit (Tourniquet, Vacutainer Holder & Tray)",
        "description": "Clean clinical phlebotomy organizer tray with reusable tourniquet and tube holder for MedTech lab prep (no sharps).",
        "price": 310.00,
        "qty": 2,
        "condition": "Like New",
    },
    {
        "college": None,
        "courses": ["JD"],
        "title": "Revised Penal Code of the Philippines (Codal Pocket Edition)",
        "description": "Updated criminal law codal with clean tabs for Juris Doctor recitations and case digests.",
        "price": 350.00,
        "qty": 1,
        "condition": "Like New",
    },
    # College-wide / campus-wide item (intentionally NO specific course_tags)
    {
        "college": None,
        "courses": [],
        "title": "Waterproof 15.6-Inch Anti-Theft Campus Laptop Backpack (Charcoal)",
        "description": "Spacious student backpack with padded laptop compartment, USB pass-through port, and umbrella side pockets. Suitable for any NDMU college.",
        "price": 790.00,
        "qty": 2,
        "condition": "Like New",
    },
]


def build_embed_text(title: str, description: str, college_code: str | None, course_tags: list[str]) -> str:
    text = f"{title}. {description}"
    if course_tags:
        expanded = [
            f"{code} ({NDMU_COURSE_NAMES[code]})" if code in NDMU_COURSE_NAMES else code
            for code in course_tags
        ]
        text = f"{text} Courses: {', '.join(expanded)}."
    if college_code:
        text = f"[{college_code}] {text}"
    return text


def main() -> None:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT college_id, college_code FROM colleges")
            college_map = {row["college_code"]: row["college_id"] for row in cur.fetchall()}

            cur.execute(
                """
                SELECT user_id, email
                FROM users
                WHERE role = 'student' AND account_status = 'active'
                ORDER BY created_at ASC
                LIMIT 5
                """
            )
            students = cur.fetchall()
            if not students:
                raise RuntimeError("No active student users found.")

            # 1. Backfill applicable existing listings
            cur.execute(
                """
                SELECT l.listing_id, l.title, l.description,
                       COALESCE(l.course_tags, ARRAY[]::text[]) AS course_tags,
                       col.college_code
                FROM listings l
                LEFT JOIN colleges col ON l.college_id = col.college_id
                WHERE l.status = 'available'
                """
            )
            existing_rows = cur.fetchall()
            backfilled = 0

            for row in existing_rows:
                if row["course_tags"]:
                    continue
                matched_tags: list[str] | None = None
                for needle, tags in BACKFILL_RULES:
                    if needle.lower() in row["title"].lower():
                        matched_tags = tags
                        break
                if not matched_tags:
                    continue

                embed_text = build_embed_text(
                    row["title"], row["description"], row["college_code"], matched_tags
                )
                vec = generate_embedding(embed_text, is_query=False)
                cur.execute(
                    """
                    UPDATE listings
                    SET course_tags = %s::text[], embedding_vector = %s::vector
                    WHERE listing_id = %s
                    """,
                    (matched_tags, format_pgvector(vec), row["listing_id"]),
                )
                conn.commit()
                backfilled += 1
                print(f"[BACKFILLED] {row['title'][:48]} -> {matched_tags}")
                time.sleep(0.15)

            # 2. Insert & embed 15 new diverse listings
            inserted = 0
            for idx, item in enumerate(NEW_LISTINGS):
                cur.execute("SELECT listing_id FROM listings WHERE title = %s LIMIT 1", (item["title"],))
                if cur.fetchone():
                    print(f"[SKIP EXISTS] {item['title'][:52]}")
                    continue

                seller = students[idx % len(students)]
                college_id = college_map.get(item["college"]) if item["college"] else None
                courses = item["courses"]

                embed_text = build_embed_text(
                    item["title"], item["description"], item["college"], courses
                )
                vec = generate_embedding(embed_text, is_query=False)

                cur.execute(
                    """
                    INSERT INTO listings (
                        seller_id, college_id, course_tags, title, description,
                        price, quantity, condition_tag, status, embedding_vector
                    )
                    VALUES (%s, %s, %s::text[], %s, %s, %s, %s, %s, 'available', %s::vector)
                    """,
                    (
                        seller["user_id"],
                        college_id,
                        courses,
                        item["title"],
                        item["description"],
                        item["price"],
                        item["qty"],
                        item["condition"],
                        format_pgvector(vec),
                    ),
                )
                conn.commit()
                inserted += 1
                print(f"[NEW {inserted:02d}/15] {item['title'][:48]} | courses={courses or 'College/Campus-Wide'}")
                time.sleep(0.15)

            cur.execute(
                """
                SELECT COUNT(*) AS total_avail,
                       COUNT(*) FILTER (WHERE cardinality(COALESCE(course_tags, ARRAY[]::text[])) > 0) AS with_courses,
                       COUNT(*) FILTER (WHERE cardinality(COALESCE(course_tags, ARRAY[]::text[])) = 0) AS general_college_wide,
                       COUNT(embedding_vector) AS embedded
                FROM listings
                WHERE status = 'available'
                """
            )
            print("\nFINAL SUMMARY:", cur.fetchone(), f"| backfilled={backfilled}, inserted={inserted}")


if __name__ == "__main__":
    main()
