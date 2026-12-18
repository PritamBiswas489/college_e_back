BEGIN;

INSERT INTO students (admission_number, full_name, date_of_birth, gender, guardian_name, guardian_mobile, address, active)
VALUES
  ('WB-DEMO-2026-001','Aarav Das',DATE '2017-06-12','Male','Sanjay Das','9100000001','South Kolkata, West Bengal',TRUE),
  ('WB-DEMO-2026-002','Anika Sen',DATE '2017-08-19','Female','Madhabi Sen','9100000002','South Kolkata, West Bengal',TRUE),
  ('WB-DEMO-2026-003','Ishaan Roy',DATE '2017-11-03','Male','Babul Roy','9100000003','South Kolkata, West Bengal',TRUE),
  ('WB-DEMO-2026-004','Tanishka Ghosh',DATE '2016-02-22','Female','Pallab Ghosh','9100000004','South Kolkata, West Bengal',TRUE),
  ('WB-DEMO-2026-005','Ritvik Mukherjee',DATE '2016-07-14','Male','Subrata Mukherjee','9100000005','South Kolkata, West Bengal',TRUE),
  ('WB-DEMO-2026-006','Saanvi Chatterjee',DATE '2016-09-08','Female','Debjani Chatterjee','9100000006','South Kolkata, West Bengal',TRUE),
  ('WB-DEMO-2026-007','Arin Banerjee',DATE '2015-01-27','Male','Arnab Banerjee','9100000007','South Kolkata, West Bengal',TRUE),
  ('WB-DEMO-2026-008','Mira Sarkar',DATE '2015-04-16','Female','Kamal Sarkar','9100000008','South Kolkata, West Bengal',TRUE),
  ('WB-DEMO-2026-009','Vihaan Dutta',DATE '2015-10-11','Male','Ranjan Dutta','9100000009','South Kolkata, West Bengal',TRUE),
  ('WB-DEMO-2026-010','Ahana Paul',DATE '2014-03-05','Female','Ritu Paul','9100000010','South Kolkata, West Bengal',TRUE),
  ('WB-DEMO-2026-011','Neel Bhowmik',DATE '2014-08-28','Male','Sankar Bhowmik','9100000011','South Kolkata, West Bengal',TRUE),
  ('WB-DEMO-2026-012','Navya Nath',DATE '2014-12-19','Female','Jaya Nath','9100000012','South Kolkata, West Bengal',TRUE)
ON CONFLICT (admission_number) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  date_of_birth = EXCLUDED.date_of_birth,
  gender = EXCLUDED.gender,
  guardian_name = EXCLUDED.guardian_name,
  guardian_mobile = EXCLUDED.guardian_mobile,
  address = EXCLUDED.address,
  active = TRUE;

WITH institute AS (SELECT id FROM org_units WHERE code='WB-KOL-C01-I01'),
     session AS (SELECT id FROM academic_sessions WHERE name='2026-2027'),
     target_class AS (
       SELECT c.id FROM classes c
       JOIN session s ON s.id=c.academic_session_id
       JOIN institute i ON i.id=c.org_unit_id
       WHERE c.name='I'
     ),
     target_section AS (
       SELECT sec.id FROM sections sec
       JOIN target_class c ON c.id=sec.class_id
       WHERE sec.name='A'
     )
INSERT INTO student_enrollments
  (student_id, academic_session_id, org_unit_id, class_id, section_id, roll_number, status)
SELECT st.id, session.id, institute.id, target_class.id, target_section.id,
       lpad(row_number() OVER (ORDER BY st.admission_number)::text, 2, '0'), 'Active'
FROM students st
CROSS JOIN institute CROSS JOIN session CROSS JOIN target_class CROSS JOIN target_section
WHERE st.admission_number LIKE 'WB-DEMO-2026-%'
ON CONFLICT (student_id, academic_session_id) DO UPDATE SET
  org_unit_id = EXCLUDED.org_unit_id,
  class_id = EXCLUDED.class_id,
  section_id = EXCLUDED.section_id,
  roll_number = EXCLUDED.roll_number,
  status = 'Active';

COMMIT;
