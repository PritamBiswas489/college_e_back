BEGIN;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

INSERT INTO org_units (name, code, type, parent_id, address)
VALUES ('West Bengal', 'WB', 'STATE', NULL, 'West Bengal, India')
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, type = EXCLUDED.type, address = EXCLUDED.address;

WITH state AS (SELECT id FROM org_units WHERE code = 'WB')
INSERT INTO org_units (name, code, type, parent_id)
SELECT district.name, district.code, 'DISTRICT', state.id
FROM (VALUES
  ('Kolkata','WB-KOL'),
  ('Howrah','WB-HOW'),
  ('Hooghly','WB-HOO'),
  ('Nadia','WB-NAD')
) AS district(name, code)
CROSS JOIN state
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, type = EXCLUDED.type, parent_id = EXCLUDED.parent_id;

WITH districts AS (
  SELECT code, id, name FROM org_units WHERE type = 'DISTRICT'
)
INSERT INTO org_units (name, code, type, parent_id)
SELECT circle.name, circle.code, 'CIRCLE', districts.id
FROM districts
JOIN (VALUES
  ('WB-KOL','WB-KOL-C01','Central Kolkata Circle'),
  ('WB-KOL','WB-KOL-C02','South Kolkata Circle'),
  ('WB-HOW','WB-HOW-C01','Howrah Central Circle'),
  ('WB-HOW','WB-HOW-C02','Uluberia Circle'),
  ('WB-HOO','WB-HOO-C01','Chinsurah Circle'),
  ('WB-HOO','WB-HOO-C02','Serampore Circle'),
  ('WB-NAD','WB-NAD-C01','Krishnanagar Circle'),
  ('WB-NAD','WB-NAD-C02','Ranaghat Circle')
) AS circle(district_code, code, name)
  ON circle.district_code = districts.code
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, type = EXCLUDED.type, parent_id = EXCLUDED.parent_id;

WITH circles AS (SELECT code, id FROM org_units WHERE type = 'CIRCLE')
INSERT INTO org_units (name, code, type, parent_id)
SELECT institute.name, institute.code, 'INSTITUTE', circles.id
FROM circles
JOIN (VALUES
  ('WB-KOL-C01','WB-KOL-C01-I01','Demo Kolkata Central Vidyalaya'),
  ('WB-KOL-C01','WB-KOL-C01-I02','Demo Sealdah Academy'),
  ('WB-KOL-C02','WB-KOL-C02-I01','Demo Ballygunge Institute'),
  ('WB-KOL-C02','WB-KOL-C02-I02','Demo Jadavpur School'),
  ('WB-HOW-C01','WB-HOW-C01-I01','Demo Howrah Maidan Vidyalaya'),
  ('WB-HOW-C01','WB-HOW-C01-I02','Demo Shibpur Academy'),
  ('WB-HOW-C02','WB-HOW-C02-I01','Demo Uluberia Higher Secondary School'),
  ('WB-HOW-C02','WB-HOW-C02-I02','Demo Amta Learning Institute'),
  ('WB-HOO-C01','WB-HOO-C01-I01','Demo Chinsurah Collegiate School'),
  ('WB-HOO-C01','WB-HOO-C01-I02','Demo Bandel Academy'),
  ('WB-HOO-C02','WB-HOO-C02-I01','Demo Serampore Vidyamandir'),
  ('WB-HOO-C02','WB-HOO-C02-I02','Demo Uttarpara School'),
  ('WB-NAD-C01','WB-NAD-C01-I01','Demo Krishnanagar Public School'),
  ('WB-NAD-C01','WB-NAD-C01-I02','Demo Bethuadahari Academy'),
  ('WB-NAD-C02','WB-NAD-C02-I01','Demo Ranaghat Institute'),
  ('WB-NAD-C02','WB-NAD-C02-I02','Demo Kalyani Educational School')
) AS institute(circle_code, code, name)
  ON institute.circle_code = circles.code
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, type = EXCLUDED.type, parent_id = EXCLUDED.parent_id;

COMMIT;
