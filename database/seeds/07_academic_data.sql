BEGIN;

INSERT INTO academic_sessions (name, start_date, end_date, active)
VALUES ('2026-2027', DATE '2026-04-01', DATE '2027-03-31', TRUE)
ON CONFLICT (name) DO UPDATE SET
  start_date = EXCLUDED.start_date,
  end_date = EXCLUDED.end_date,
  active = TRUE;

WITH session AS (SELECT id FROM academic_sessions WHERE name = '2026-2027'),
     institute AS (SELECT id FROM org_units WHERE code = 'WB-KOL-C01-I01')
INSERT INTO classes (academic_session_id, org_unit_id, name, level)
SELECT session.id, institute.id, v.name, v.level
FROM session CROSS JOIN institute
JOIN (VALUES
  ('I',1),('II',2),('III',3),('IV',4),('V',5),('VI',6),
  ('VII',7),('VIII',8),('IX',9),('X',10),('XI',11),('XII',12)
) AS v(name,level) ON TRUE
ON CONFLICT (academic_session_id, org_unit_id, name) DO UPDATE SET level = EXCLUDED.level, active = TRUE;

INSERT INTO sections (class_id, name, room)
SELECT c.id, s.name,
       'Room ' || c.level::text || s.name
FROM classes c
CROSS JOIN (VALUES ('A'),('B'),('C')) AS s(name)
WHERE c.name IN ('I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII')
ON CONFLICT (class_id, name) DO UPDATE SET room = EXCLUDED.room, active = TRUE;

WITH institute AS (SELECT id FROM org_units WHERE code = 'WB-KOL-C01-I01')
INSERT INTO subjects (org_unit_id, name, code)
SELECT institute.id, v.name, v.code
FROM institute
JOIN (VALUES
  ('Bengali','BEN'),('English','ENG'),('Mathematics','MAT'),
  ('Science','SCI'),('History','HIS'),('Geography','GEO'),('Computer','CMP')
) AS v(name, code) ON TRUE
ON CONFLICT (org_unit_id, code) DO UPDATE SET name = EXCLUDED.name, active = TRUE;

INSERT INTO teacher_assignments
  (teacher_id, academic_session_id, org_unit_id, class_id, section_id, subject_id)
SELECT u.id, s.id, i.id, c.id, sec.id, sub.id
FROM users u
JOIN roles r ON r.id IN (SELECT role_id FROM user_roles WHERE user_id = u.id)
JOIN academic_sessions s ON s.name = '2026-2027'
JOIN org_units i ON i.code = 'WB-KOL-C01-I01'
JOIN classes c ON c.org_unit_id = i.id AND c.academic_session_id = s.id
JOIN sections sec ON sec.class_id = c.id AND sec.name = 'A'
JOIN subjects sub ON sub.org_unit_id = i.id
WHERE r.name = 'Teacher'
  AND sub.code = CASE u.email
    WHEN 'teacher.bengali.demo@collegewb.in' THEN 'BEN'
    WHEN 'teacher.english.demo@collegewb.in' THEN 'ENG'
    WHEN 'teacher.science.demo@collegewb.in' THEN 'SCI'
    WHEN 'teacher.math.demo@collegewb.in' THEN 'MAT'
  END
  AND c.level IN (1,2,3,4)
ON CONFLICT DO NOTHING;

INSERT INTO holidays (org_unit_id, name, holiday_date, recurring)
VALUES
  ((SELECT id FROM org_units WHERE code='WB-KOL-C01-I01'),'Poila Boishakh',DATE '2026-04-15',TRUE),
  ((SELECT id FROM org_units WHERE code='WB-KOL-C01-I01'),'May Day',DATE '2026-05-01',TRUE),
  ((SELECT id FROM org_units WHERE code='WB-KOL-C01-I01'),'Independence Day',DATE '2026-08-15',TRUE),
  ((SELECT id FROM org_units WHERE code='WB-KOL-C01-I01'),'Durga Puja Holiday',DATE '2026-10-18',FALSE),
  ((SELECT id FROM org_units WHERE code='WB-KOL-C01-I01'),'Christmas',DATE '2026-12-25',TRUE)
ON CONFLICT (org_unit_id, holiday_date) DO UPDATE SET name = EXCLUDED.name, recurring = EXCLUDED.recurring;

COMMIT;
