BEGIN;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

INSERT INTO users (full_name, email, mobile, password_hash, active)
VALUES
  ('Arjun Banerjee', 'super.admin.demo@collegewb.in', '9000000001', crypt('123456', gen_salt('bf')), TRUE),
  ('Sougata Mukherjee', 'kolkata.district.demo@collegewb.in', '9000000011', crypt('123456', gen_salt('bf')), TRUE),
  ('Tapan Ghosh', 'howrah.district.demo@collegewb.in', '9000000012', crypt('123456', gen_salt('bf')), TRUE),
  ('Rina Chakraborty', 'hooghly.district.demo@collegewb.in', '9000000013', crypt('123456', gen_salt('bf')), TRUE),
  ('Debashis Roy', 'nadia.district.demo@collegewb.in', '9000000014', crypt('123456', gen_salt('bf')), TRUE),
  ('Ananya Sen', 'kolkata.central.circle.demo@collegewb.in', '9000000021', crypt('123456', gen_salt('bf')), TRUE),
  ('Prosenjit Das', 'howrah.central.circle.demo@collegewb.in', '9000000022', crypt('123456', gen_salt('bf')), TRUE),
  ('Moumita Dutta', 'chinsurah.circle.demo@collegewb.in', '9000000023', crypt('123456', gen_salt('bf')), TRUE),
  ('Sourav Majumdar', 'krishnanagar.circle.demo@collegewb.in', '9000000024', crypt('123456', gen_salt('bf')), TRUE),
  ('Priyanka Bose', 'kolkata.central.institute.demo@collegewb.in', '9000000031', crypt('123456', gen_salt('bf')), TRUE),
  ('Arnab Sarkar', 'sealdah.institute.demo@collegewb.in', '9000000032', crypt('123456', gen_salt('bf')), TRUE),
  ('Ipsita Pal', 'uluberia.institute.demo@collegewb.in', '9000000033', crypt('123456', gen_salt('bf')), TRUE),
  ('Kaushik Nath', 'ranaghat.institute.demo@collegewb.in', '9000000034', crypt('123456', gen_salt('bf')), TRUE),
  ('Shreya Chatterjee', 'teacher.bengali.demo@collegewb.in', '9000000041', crypt('123456', gen_salt('bf')), TRUE),
  ('Rahul Biswas', 'teacher.english.demo@collegewb.in', '9000000042', crypt('123456', gen_salt('bf')), TRUE),
  ('Sayani Kundu', 'teacher.science.demo@collegewb.in', '9000000043', crypt('123456', gen_salt('bf')), TRUE),
  ('Abhijit Mondal', 'teacher.math.demo@collegewb.in', '9000000044', crypt('123456', gen_salt('bf')), TRUE),
  ('Nandini Paul', 'staff.attendance.demo@collegewb.in', '9000000051', crypt('123456', gen_salt('bf')), TRUE),
  ('Bikram Haldar', 'staff.records.demo@collegewb.in', '9000000052', crypt('123456', gen_salt('bf')), TRUE),
  ('Tanusree Kar', 'staff.academic.demo@collegewb.in', '9000000053', crypt('123456', gen_salt('bf')), TRUE)
ON CONFLICT (email) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  mobile = EXCLUDED.mobile,
  password_hash = crypt('123456', gen_salt('bf')),
  must_change_password = TRUE,
  password_sent_at = CURRENT_TIMESTAMP,
  active = TRUE;

INSERT INTO user_profiles (user_id, employee_code, designation, gender, address)
SELECT u.id,
       'EMP-' || lpad(row_number() OVER (ORDER BY u.email)::text, 3, '0'),
       CASE
         WHEN u.email LIKE 'super.admin%' THEN 'Super Administrator'
         WHEN u.email LIKE '%.district.%' THEN 'District Administrator'
         WHEN u.email LIKE '%.circle.%' THEN 'Circle Administrator'
         WHEN u.email LIKE '%.institute.%' THEN 'Institute Administrator'
         WHEN u.email LIKE 'teacher.%' THEN 'Teacher'
         WHEN u.email LIKE 'staff.%' THEN 'Teaching Staff'
         ELSE 'System User'
       END,
       CASE WHEN u.full_name IN ('Rina Chakraborty','Ananya Sen','Moumita Dutta','Priyanka Bose','Ipsita Pal','Shreya Chatterjee','Sayani Kundu','Nandini Paul','Tanusree Kar') THEN 'Female' ELSE 'Male' END,
       'West Bengal, India'
FROM users u
ON CONFLICT (user_id) DO UPDATE SET
  employee_code = EXCLUDED.employee_code,
  designation = EXCLUDED.designation,
  gender = EXCLUDED.gender,
  address = EXCLUDED.address;
COMMIT;
