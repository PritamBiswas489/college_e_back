BEGIN;

WITH institute AS (SELECT id FROM org_units WHERE code='WB-KOL-C01-I01'),
     session AS (SELECT id FROM academic_sessions WHERE name='2026-2027'),
     teacher AS (SELECT id FROM users WHERE email='teacher.bengali.demo@collegewb.in'),
     target_class AS (
       SELECT c.id FROM classes c JOIN session s ON s.id=c.academic_session_id
       JOIN institute i ON i.id=c.org_unit_id WHERE c.name='I'
     ),
     target_section AS (
       SELECT sec.id FROM sections sec JOIN target_class c ON c.id=sec.class_id WHERE sec.name='A'
     )
INSERT INTO attendance
  (student_id, org_unit_id, academic_session_id, class_id, section_id, attendance_date, status, marked_by)
SELECT e.student_id, institute.id, session.id, target_class.id, target_section.id,
       d.attendance_date,
       CASE
         WHEN d.attendance_date=DATE '2026-12-08' AND mod(substr(e.roll_number,1,2)::integer,5)=0 THEN 'Absent'
         WHEN d.attendance_date=DATE '2026-12-09' AND e.roll_number='03' THEN 'Late'
         ELSE 'Present'
       END,
       teacher.id
FROM student_enrollments e
CROSS JOIN institute CROSS JOIN session CROSS JOIN target_class CROSS JOIN target_section CROSS JOIN teacher
CROSS JOIN (VALUES
  (DATE '2026-12-07'),(DATE '2026-12-08'),(DATE '2026-12-09'),
  (DATE '2026-12-10'),(DATE '2026-12-11')
) AS d(attendance_date)
WHERE e.org_unit_id=institute.id
  AND e.academic_session_id=session.id
ON CONFLICT (student_id, org_unit_id, attendance_date) DO UPDATE SET
  academic_session_id = EXCLUDED.academic_session_id,
  class_id = EXCLUDED.class_id,
  section_id = EXCLUDED.section_id,
  status = EXCLUDED.status,
  marked_by = EXCLUDED.marked_by,
  updated_at = CURRENT_TIMESTAMP;

COMMIT;
