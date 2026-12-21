"""Seed 40 realistic NDMU campus marketplace listings with 768-D Gemini embeddings."""
from __future__ import annotations

import time
from dotenv import load_dotenv

load_dotenv()

from app.services.db import format_pgvector, get_db_connection
from app.services.gemini_service import generate_embedding

LISTINGS: list[dict] = [
    # CEAC (Engineering, Architecture, Computing) — 10 items
    {
        "college": "CEAC",
        "subject": "CPE 201",
        "title": "Arduino Uno R3 Starter Kit with Breadboard & Jumper Wires",
        "description": "Complete microcontroller kit with Arduino Uno R3, 830-point breadboard, LEDs, resistors, ultrasonic sensor, and USB cable. Used for 1 semester in Embedded Systems.",
        "price": 850.00,
        "qty": 2,
        "condition": "Like New",
    },
    {
        "college": "CEAC",
        "subject": "ARCH 102",
        "title": "Staedtler Technical Drawing Pen Set (0.1, 0.3, 0.5mm) + Compass",
        "description": "Precision architectural drafting pens with refillable ink and metal bow compass. Ideal for plate drafting and orthographic projection.",
        "price": 620.00,
        "qty": 1,
        "condition": "Good",
    },
    {
        "college": "CEAC",
        "subject": "ARCH 101",
        "title": "36-Inch Acrylic T-Square & Triangular Scale Ruler",
        "description": "Clear acrylic T-square with metric architectural scale ruler and carrying tube. No cracks on edge.",
        "price": 380.00,
        "qty": 1,
        "condition": "Good",
    },
    {
        "college": "CEAC",
        "subject": "EE 204",
        "title": "Digital Multimeter Tester (AC/DC Voltage, Resistance, Continuity)",
        "description": "Reliable handheld digital multimeter with test probes and fresh 9V battery. Great for circuit lab experiments and troubleshooting.",
        "price": 420.00,
        "qty": 2,
        "condition": "Like New",
    },
    {
        "college": "CEAC",
        "subject": "ME 202",
        "title": "Stainless Steel Vernier Caliper 150mm with Hard Case",
        "description": "Precision mechanical measurement tool for machine shop and physics lab measurements. Smooth sliding jaw.",
        "price": 350.00,
        "qty": 1,
        "condition": "Good",
    },
    {
        "college": "CEAC",
        "subject": "IT 301",
        "title": "Database System Concepts (Silberschatz 7th Ed.) Textbook",
        "description": "Clean softbound reference book covering SQL, normalization, indexing, and transactions. Minimal highlights in chapters 1-3.",
        "price": 520.00,
        "qty": 1,
        "condition": "Good",
    },
    {
        "college": "CEAC",
        "subject": "CS 302",
        "title": "Operating System Concepts (Dinosaur Book 10th Ed.)",
        "description": "Essential CS reference for processes, threads, scheduling, deadlocks, and virtual memory. Plastic-covered.",
        "price": 490.00,
        "qty": 1,
        "condition": "Good",
    },
    {
        "college": "CEAC",
        "subject": "CE 301",
        "title": "Structural Analysis (Hibbeler 9th Ed.) Hardbound",
        "description": "Civil engineering structural mechanics textbook with worked truss, beam, and frame examples. No torn pages.",
        "price": 680.00,
        "qty": 1,
        "condition": "Like New",
    },
    {
        "college": "CEAC",
        "subject": None,
        "title": "Compact 68-Key Mechanical Keyboard (Brown Switches, USB-C)",
        "description": "Tactile quiet brown switches great for coding marathons and thesis writing. Includes braided USB-C cable.",
        "price": 1150.00,
        "qty": 1,
        "condition": "Like New",
    },
    {
        "college": "CEAC",
        "subject": None,
        "title": "Foldable Aluminum Laptop Stand with Cooling Vents",
        "description": "Sturdy ergonomic laptop riser compatible with 13 to 16-inch laptops. Lightweight for carrying in a backpack.",
        "price": 260.00,
        "qty": 3,
        "condition": "Brand New",
    },
    # CHS (Health Sciences — Nursing, Pharmacy, MedTech) — 9 items
    {
        "college": "CHS",
        "subject": "NUR 202",
        "title": "Aneroid Sphygmomanometer (Manual BP Apparatus) with Cuff & Pouch",
        "description": "Calibrated manual blood pressure monitor with adult velcro cuff, inflation bulb, and zippered pouch for clinical duty.",
        "price": 580.00,
        "qty": 2,
        "condition": "Like New",
    },
    {
        "college": "CHS",
        "subject": "NUR 201",
        "title": "Littmann Classic-Style Dual-Head Stethoscope (Forest Green)",
        "description": "Clear acoustic dual-head stethoscope for nursing and medtech vital signs return demonstration. Includes extra ear tips.",
        "price": 750.00,
        "qty": 1,
        "condition": "Like New",
    },
    {
        "college": "CHS",
        "subject": "NUR 104",
        "title": "Fingertip Pulse Oximeter (SpO2 & Heart Rate Monitor)",
        "description": "LED display blood oxygen saturation and pulse rate sensor with lanyard and AAA batteries included.",
        "price": 290.00,
        "qty": 3,
        "condition": "Brand New",
    },
    {
        "college": "CHS",
        "subject": "NUR 301",
        "title": "Clinical Nursing Scrub Suit Set (Medium, Navy Blue)",
        "description": "Breathable cotton-blend scrub top and cargo pants. Freshly laundered, worn only twice during hospital rotation.",
        "price": 450.00,
        "qty": 2,
        "condition": "Like New",
    },
    {
        "college": "CHS",
        "subject": "NUR 205",
        "title": "Medical Penlight with Pupil Gauge & Bandage Scissors Set",
        "description": "Aluminum LED diagnostic penlight with pupil dilation chart plus stainless steel Lister nursing bandage scissors.",
        "price": 180.00,
        "qty": 4,
        "condition": "Brand New",
    },
    {
        "college": "CHS",
        "subject": "MEDT 201",
        "title": "Henry's Clinical Diagnosis & Management by Laboratory Methods (23rd Ed.)",
        "description": "Comprehensive MedTech reference for hematology, clinical chemistry, and urinalysis. Plastic wrapped.",
        "price": 950.00,
        "qty": 1,
        "condition": "Good",
    },
    {
        "college": "CHS",
        "subject": "PHAR 102",
        "title": "Porcelain Mortar and Pestle Set (100ml) for Compounding Lab",
        "description": "Heavy-duty glazed porcelain mortar and pestle used in pharmacy compounding and dispensing lab.",
        "price": 240.00,
        "qty": 2,
        "condition": "Good",
    },
    {
        "college": "CHS",
        "subject": "BIO 201",
        "title": "Tortora Principles of Anatomy and Physiology (15th Ed.)",
        "description": "Full-color anatomy textbook covering muscular, skeletal, cardiovascular, and nervous systems.",
        "price": 780.00,
        "qty": 1,
        "condition": "Good",
    },
    {
        "college": "CHS",
        "subject": None,
        "title": "White Non-Slip Clinical Duty Shoes (Size EU 38 / US 7)",
        "description": "Comfortable cushioned white leather duty shoes for nursing and medtech hospital shifts. Easy to wipe clean.",
        "price": 520.00,
        "qty": 1,
        "condition": "Like New",
    },
    # CBGA (Business, Governance, Accountancy) — 7 items
    {
        "college": "CBGA",
        "subject": "FIN 201",
        "title": "Texas Instruments BA II Plus Financial Calculator",
        "description": "Official financial calculator for NPV, IRR, TVM, and amortization problems. Ideal for BSA and Financial Management majors.",
        "price": 1350.00,
        "qty": 1,
        "condition": "Like New",
    },
    {
        "college": "CBGA",
        "subject": "ACC 201",
        "title": "Intermediate Accounting Vol. 1 & 2 Bundle (Valix)",
        "description": "Updated Valix Intermediate Accounting textbooks with clean pages and neat pencil annotations on select problems.",
        "price": 640.00,
        "qty": 1,
        "condition": "Good",
    },
    {
        "college": "CBGA",
        "subject": "TAX 301",
        "title": "Philippine Income Taxation Reviewer & NIRC Codal",
        "description": "Updated TRAIN & CREATE law income taxation textbook with solved CPA board-style practice questions.",
        "price": 390.00,
        "qty": 2,
        "condition": "Good",
    },
    {
        "college": "CBGA",
        "subject": "ACC 101",
        "title": "10-Column & 12-Column Accounting Worksheet Pads (Pack of 5)",
        "description": "Unused green-tinted columnar accounting pads for trial balances, ledgers, and financial statement prep.",
        "price": 195.00,
        "qty": 5,
        "condition": "Brand New",
    },
    {
        "college": "CBGA",
        "subject": "LAW 201",
        "title": "The Law on Obligations and Contracts (De Leon)",
        "description": "Standard Philippine business law textbook for accountancy and management students. Clean binding.",
        "price": 310.00,
        "qty": 1,
        "condition": "Good",
    },
    {
        "college": "CBGA",
        "subject": None,
        "title": "Black Formal Corporate Blazer (Women's Size Small-Medium)",
        "description": "Tailored black blazer worn once for thesis defense and corporate attire day. Crisp collar and lining.",
        "price": 480.00,
        "qty": 1,
        "condition": "Like New",
    },
    {
        "college": "CBGA",
        "subject": "MGT 302",
        "title": "Strategic Management & Business Policy Textbook (Wheelen)",
        "description": "Case-study rich management textbook covering SWOT, Porter's Five Forces, and corporate strategy.",
        "price": 430.00,
        "qty": 1,
        "condition": "Fair",
    },
    # CED (Education) — 6 items
    {
        "college": "CED",
        "subject": "EDU 301",
        "title": "Wireless Clip-On Lapel Microphone (USB-C) for Teaching Demos",
        "description": "Plug-and-play noise-canceling wireless lavalier mic for recorded teaching demonstrations and classroom presentations.",
        "price": 390.00,
        "qty": 2,
        "condition": "Like New",
    },
    {
        "college": "CED",
        "subject": "EDU 401",
        "title": "Complete LET (Licensure Exam for Teachers) ProfEd & GenEd Reviewer",
        "description": "Comprehensive board exam reviewer with 1,500+ practice items and answer rationalizations.",
        "price": 420.00,
        "qty": 2,
        "condition": "Good",
    },
    {
        "college": "CED",
        "subject": "EDU 202",
        "title": "Refillable Whiteboard Markers (12-Pack Assorted) + Magnetic Eraser",
        "description": "Bold low-odor dry-erase markers in black, blue, red, and green for practice teaching and board work.",
        "price": 210.00,
        "qty": 4,
        "condition": "Brand New",
    },
    {
        "college": "CED",
        "subject": "ECE 201",
        "title": "A4 Thermal Laminating Pouches (100 Sheets, 125 Microns)",
        "description": "Thick glossy laminating film sheets for making durable visual aids, flashcards, and classroom charts.",
        "price": 280.00,
        "qty": 3,
        "condition": "Brand New",
    },
    {
        "college": "CED",
        "subject": "MAT 201",
        "title": "Stewart Calculus: Early Transcendentals (8th Ed.) Softbound",
        "description": "Clear differential and integral calculus textbook with full problem sets for Math majors and engineers.",
        "price": 540.00,
        "qty": 1,
        "condition": "Good",
    },
    {
        "college": "CED",
        "subject": "EDU 204",
        "title": "Laser Presentation Clicker (Wireless PowerPoint Remote)",
        "description": "2.4GHz USB slide advancer with bright red laser pointer for class reports and thesis defense slides.",
        "price": 295.00,
        "qty": 2,
        "condition": "Like New",
    },
    # CAS (Arts & Sciences) — 5 items
    {
        "college": "CAS",
        "subject": "BIO 102",
        "title": "Stainless Steel Biology Dissection Kit (12 Pieces in Zip Case)",
        "description": "Includes scalpel handle, dissecting scissors, forceps, teasing needles, and ruler. Sanitized and complete.",
        "price": 340.00,
        "qty": 2,
        "condition": "Like New",
    },
    {
        "college": "CAS",
        "subject": "PSY 301",
        "title": "Abnormal Psychology (Barlow & Durand 8th Ed.) Textbook",
        "description": "Detailed clinical psychology textbook aligned with DSM-5 criteria. Clean spine, minimal sticky notes.",
        "price": 510.00,
        "qty": 1,
        "condition": "Good",
    },
    {
        "college": "CAS",
        "subject": "ART 101",
        "title": "36-Color Artist Watercolor Pan Set + 300gsm Cold-Press Pad",
        "description": "Vibrant pigment watercolor travel set with water brush pens and 15 sheets of thick watercolor paper.",
        "price": 360.00,
        "qty": 2,
        "condition": "Brand New",
    },
    {
        "college": "CAS",
        "subject": "COMM 201",
        "title": "Extendable Aluminum Camera & Smartphone Tripod (170cm)",
        "description": "Lightweight tripod with 360-degree phone mount and Bluetooth shutter remote for film projects and vlogs.",
        "price": 460.00,
        "qty": 1,
        "condition": "Like New",
    },
    {
        "college": "CAS",
        "subject": "MUS 101",
        "title": "38-Inch Acoustic Guitar with Padded Gig Bag & Capo",
        "description": "Warm-toned beginner-friendly acoustic guitar with fresh bronze strings, guitar picks, and black gig bag.",
        "price": 1850.00,
        "qty": 1,
        "condition": "Good",
    },
    # General Campus / Student Essentials — 3 items
    {
        "college": None,
        "subject": None,
        "title": "20,000mAh Fast-Charging Power Bank (USB-C PD 22.5W)",
        "description": "High-capacity slim portable charger with digital battery percentage screen. Keeps phone charged all day on campus.",
        "price": 690.00,
        "qty": 2,
        "condition": "Like New",
    },
    {
        "college": None,
        "subject": None,
        "title": "Rechargeable LED Study Desk Lamp with 3 Color Modes",
        "description": "Eye-care foldable study lamp with warm, neutral, and cool daylight brightness levels for dorm night reviews.",
        "price": 275.00,
        "qty": 3,
        "condition": "Brand New",
    },
    {
        "college": None,
        "subject": None,
        "title": "Insulated Stainless Steel Water Tumbler (32oz / 950ml, Matte Green)",
        "description": "Double-wall vacuum insulated flask that keeps water ice-cold for 24 hours between campus classes. Leak-proof lid.",
        "price": 340.00,
        "qty": 3,
        "condition": "Brand New",
    },
]


def main() -> None:
    assert len(LISTINGS) == 40, f"Expected 40 listings, got {len(LISTINGS)}"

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
                raise RuntimeError("No active student users found to own seeded listings.")

            inserted = 0
            embedded = 0

            for idx, item in enumerate(LISTINGS):
                seller = students[idx % len(students)]
                college_id = college_map.get(item["college"]) if item["college"] else None

                cur.execute("SELECT listing_id, embedding_vector IS NOT NULL AS has_vec FROM listings WHERE title = %s LIMIT 1", (item["title"],))
                existing = cur.fetchone()

                if existing:
                    listing_id = existing["listing_id"]
                    needs_embed = not existing["has_vec"]
                else:
                    cur.execute(
                        """
                        INSERT INTO listings (
                            seller_id, college_id, subject_tag, title, description,
                            price, quantity, condition_tag, status
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'available')
                        RETURNING listing_id
                        """,
                        (
                            seller["user_id"],
                            college_id,
                            item["subject"],
                            item["title"],
                            item["description"],
                            item["price"],
                            item["qty"],
                            item["condition"],
                        ),
                    )
                    listing_id = cur.fetchone()["listing_id"]
                    inserted += 1
                    needs_embed = True

                if needs_embed:
                    text = f"{item['title']}. {item['description']}"
                    if item["subject"]:
                        text = f"[{item['subject']}] {text}"
                    if item["college"]:
                        text = f"[{item['college']}] {text}"

                    vec = generate_embedding(text, is_query=False)
                    vec_literal = format_pgvector(vec)
                    cur.execute(
                        "UPDATE listings SET embedding_vector = %s::vector WHERE listing_id = %s",
                        (vec_literal, listing_id),
                    )
                    conn.commit()
                    embedded += 1
                    print(f"[{idx + 1:02d}/40] Embedded: {item['title'][:58]}")
                    time.sleep(0.15)
                else:
                    print(f"[{idx + 1:02d}/40] Already exists & embedded: {item['title'][:50]}")

            cur.execute("SELECT COUNT(*) AS total FROM listings WHERE status = 'available' AND embedding_vector IS NOT NULL")
            total_ready = cur.fetchone()["total"]
            print(f"\nDONE: inserted={inserted}, newly_embedded={embedded}, total_searchable_available={total_ready}")


if __name__ == "__main__":
    main()
