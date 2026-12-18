BEGIN;
INSERT INTO roles (name, level, description) VALUES
  ('Super Super Admin', 0, 'Protected system administrator'),
  ('Organization', 1, 'Global system administration'),
  ('District Admin', 2, 'Administration for an assigned district'),
  ('Circle Admin', 3, 'Administration for an assigned circle'),
  ('Institute Admin', 4, 'Administration for an assigned institute'),
  ('Teacher', 5, 'Teaching and attendance responsibilities'),
  ('Teaching Staff', 6, 'Supporting teaching and attendance operations')
ON CONFLICT (name) DO UPDATE SET
  level = EXCLUDED.level,
  description = EXCLUDED.description;
COMMIT;
