-- ============================================================================
-- Phase 1: NDMU Academic Registry & Development Seed Data (Idempotent)
-- ============================================================================

-- 1. Official NDMU Colleges (5)
INSERT INTO colleges (college_id, college_code, college_name)
VALUES
  ('c1000000-0000-4000-8000-000000000001', 'CEAC', 'College of Engineering, Architecture, and Computing'),
  ('c1000000-0000-4000-8000-000000000002', 'CAS',  'College of Arts and Sciences'),
  ('c1000000-0000-4000-8000-000000000003', 'CBGA', 'College of Business, Governance, and Accountancy'),
  ('c1000000-0000-4000-8000-000000000004', 'CED',  'College of Education'),
  ('c1000000-0000-4000-8000-000000000005', 'CHS',  'College of Health Sciences')
ON CONFLICT (college_code) DO NOTHING;

-- 2. Departmental Courses (12)
INSERT INTO courses (course_id, college_id, course_code, course_title)
VALUES
  ('c2000000-0000-4000-8000-000000000001', (SELECT college_id FROM colleges WHERE college_code = 'CEAC'), 'CS 201',   'Data Structures and Algorithms'),
  ('c2000000-0000-4000-8000-000000000002', (SELECT college_id FROM colleges WHERE college_code = 'CEAC'), 'IT 301',   'Database Management Systems'),
  ('c2000000-0000-4000-8000-000000000003', (SELECT college_id FROM colleges WHERE college_code = 'CEAC'), 'CE 202',   'Engineering Mechanics'),
  ('c2000000-0000-4000-8000-000000000004', (SELECT college_id FROM colleges WHERE college_code = 'CAS'),  'BIO 101',  'General Biology'),
  ('c2000000-0000-4000-8000-000000000005', (SELECT college_id FROM colleges WHERE college_code = 'CAS'),  'PSY 201',  'Developmental Psychology'),
  ('c2000000-0000-4000-8000-000000000006', (SELECT college_id FROM colleges WHERE college_code = 'CBGA'), 'ACC 101',  'Fundamentals of Accounting'),
  ('c2000000-0000-4000-8000-000000000007', (SELECT college_id FROM colleges WHERE college_code = 'CBGA'), 'MGT 201',  'Principles of Management'),
  ('c2000000-0000-4000-8000-000000000008', (SELECT college_id FROM colleges WHERE college_code = 'CED'),  'EDU 101',  'Facilitating Learner-Centered Teaching'),
  ('c2000000-0000-4000-8000-000000000009', (SELECT college_id FROM colleges WHERE college_code = 'CED'),  'MAT 201',  'Calculus for Educators'),
  ('c2000000-0000-4000-8000-000000000010', (SELECT college_id FROM colleges WHERE college_code = 'CHS'),  'NUR 201',  'Anatomy and Physiology'),
  ('c2000000-0000-4000-8000-000000000011', (SELECT college_id FROM colleges WHERE college_code = 'CHS'),  'PHAR 101', 'Pharmaceutical Chemistry'),
  ('c2000000-0000-4000-8000-000000000012', (SELECT college_id FROM colleges WHERE college_code = 'CHS'),  'MEDT 201', 'Clinical Microscopy')
ON CONFLICT (course_code) DO NOTHING;

-- 3. Seeded @ndmu.edu.ph Dev Accounts (Seller, Buyer, Admin for Phases 3–5 x-dev-user-id stub)
INSERT INTO users (user_id, email, full_name, student_number, college_id, role, credibility_score, account_status)
VALUES
  (
    '11111111-1111-4111-8111-111111111111',
    'maria.santos@ndmu.edu.ph',
    'Maria Santos',
    '2023-01042',
    (SELECT college_id FROM colleges WHERE college_code = 'CEAC'),
    'student',
    4.85,
    'active'
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'juan.delacruz@ndmu.edu.ph',
    'Juan Dela Cruz',
    '2024-02185',
    (SELECT college_id FROM colleges WHERE college_code = 'CHS'),
    'student',
    5.00,
    'active'
  ),
  (
    '33333333-3333-4333-8333-333333333333',
    'moderator.osas@ndmu.edu.ph',
    'NDMU OSAS Moderator',
    NULL,
    (SELECT college_id FROM colleges WHERE college_code = 'CAS'),
    'admin',
    5.00,
    'active'
  )
ON CONFLICT (email) DO NOTHING;

-- 4. Sample NDMU Student Course Material Listings (embeddings populated in Phase 2)
INSERT INTO listings (listing_id, seller_id, course_id, title, description, price, condition_tag, image_url, status)
VALUES
  (
    'a1000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    (SELECT course_id FROM courses WHERE course_code = 'CS 201'),
    'Introduction to Algorithms (CLRS 3rd Ed.) Softbound',
    'Clean pages with minimal pencil notes in Chapters 1-4. Great reference for CS 201 Data Structures and Algorithms.',
    450.00,
    'Good',
    NULL,
    'available'
  ),
  (
    'a1000000-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    (SELECT course_id FROM courses WHERE course_code = 'CE 202'),
    'Casio fx-991ES PLUS Scientific Calculator',
    'Used for two semesters in CE 202 Engineering Mechanics. Crisp LCD display, slide-on hard case included, fresh battery.',
    650.00,
    'Like New',
    NULL,
    'available'
  ),
  (
    'a1000000-0000-4000-8000-000000000003',
    '22222222-2222-4222-8222-222222222222',
    (SELECT course_id FROM courses WHERE course_code = 'NUR 201'),
    'White Clinical Laboratory Gown (Size M) + Stethoscope',
    'Freshly laundered NDMU CHS lab gown with zero stains plus dual-head training stethoscope for Anatomy and Physiology lab.',
    550.00,
    'Like New',
    NULL,
    'available'
  ),
  (
    'a1000000-0000-4000-8000-000000000004',
    '11111111-1111-4111-8111-111111111111',
    (SELECT course_id FROM courses WHERE course_code = 'ACC 101'),
    'Financial Accounting and Reporting Textbook (Valix)',
    'Complete chapters with plastic cover. Helpful for CBGA ACC 101 Fundamentals of Accounting quizzes and board prep.',
    320.00,
    'Good',
    NULL,
    'available'
  ),
  (
    'a1000000-0000-4000-8000-000000000005',
    '22222222-2222-4222-8222-222222222222',
    (SELECT course_id FROM courses WHERE course_code = 'BIO 101'),
    'General Biology Laboratory Manual & Dissecting Kit',
    'Complete stainless steel dissecting kit in zippered pouch plus BIO 101 lab manual with clean diagrams.',
    220.00,
    'Fair',
    NULL,
    'available'
  )
ON CONFLICT (listing_id) DO NOTHING;
