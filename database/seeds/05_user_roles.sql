BEGIN;

WITH demo_users AS (
  SELECT email, id FROM users
),
scope AS (
  SELECT code, id FROM org_units
),
role_map AS (
  SELECT name, id FROM roles
)
INSERT INTO user_roles (user_id, role_id, org_unit_id)
SELECT u.id, r.id,
  CASE u.email
    WHEN 'super.admin.demo@collegewb.in' THEN (SELECT id FROM org_units WHERE code = 'WB')
    WHEN 'kolkata.district.demo@collegewb.in' THEN (SELECT id FROM org_units WHERE code = 'WB-KOL')
    WHEN 'howrah.district.demo@collegewb.in' THEN (SELECT id FROM org_units WHERE code = 'WB-HOW')
    WHEN 'hooghly.district.demo@collegewb.in' THEN (SELECT id FROM org_units WHERE code = 'WB-HOO')
    WHEN 'nadia.district.demo@collegewb.in' THEN (SELECT id FROM org_units WHERE code = 'WB-NAD')
    WHEN 'kolkata.central.circle.demo@collegewb.in' THEN (SELECT id FROM org_units WHERE code = 'WB-KOL-C01')
    WHEN 'howrah.central.circle.demo@collegewb.in' THEN (SELECT id FROM org_units WHERE code = 'WB-HOW-C01')
    WHEN 'chinsurah.circle.demo@collegewb.in' THEN (SELECT id FROM org_units WHERE code = 'WB-HOO-C01')
    WHEN 'krishnanagar.circle.demo@collegewb.in' THEN (SELECT id FROM org_units WHERE code = 'WB-NAD-C01')
    WHEN 'kolkata.central.institute.demo@collegewb.in' THEN (SELECT id FROM org_units WHERE code = 'WB-KOL-C01-I01')
    WHEN 'sealdah.institute.demo@collegewb.in' THEN (SELECT id FROM org_units WHERE code = 'WB-KOL-C01-I02')
    WHEN 'uluberia.institute.demo@collegewb.in' THEN (SELECT id FROM org_units WHERE code = 'WB-HOW-C02-I01')
    WHEN 'ranaghat.institute.demo@collegewb.in' THEN (SELECT id FROM org_units WHERE code = 'WB-NAD-C02-I01')
    ELSE (SELECT id FROM org_units WHERE code = 'WB-KOL-C01-I01')
  END
FROM demo_users u
JOIN role_map r ON r.name = CASE
  WHEN u.email = 'super.admin.demo@collegewb.in' THEN 'Super Super Admin'
  WHEN u.email LIKE '%.district.%' THEN 'District Admin'
  WHEN u.email LIKE '%.circle.%' THEN 'Circle Admin'
  WHEN u.email LIKE '%.institute.%' THEN 'Institute Admin'
  WHEN u.email LIKE 'teacher.%' THEN 'Teacher'
  WHEN u.email LIKE 'staff.%' THEN 'Teaching Staff'
END
ON CONFLICT (user_id, role_id, org_unit_id) DO NOTHING;

COMMIT;
