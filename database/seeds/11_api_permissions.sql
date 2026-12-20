BEGIN;

INSERT INTO permissions (code, name, description) VALUES
  ('academic.create','Create academic records','Create academic sessions and structures'),
  ('academic.view','View academic records','View academic sessions and structures'),
  ('academic.update','Update academic records','Update academic sessions and structures'),
  ('academic.delete','Delete academic records','Delete academic sessions and structures'),
  ('holidays.create','Create holidays','Create institute holidays'),
  ('holidays.view','View holidays','View institute holidays'),
  ('holidays.update','Update holidays','Update institute holidays'),
  ('holidays.delete','Delete holidays','Delete institute holidays'),
  ('districts.create','Create districts','Create district organizations'),
  ('districts.view','View districts','View district organizations'),
  ('districts.update','Update districts','Update district organizations'),
  ('districts.delete','Delete districts','Delete district organizations'),
  ('circles.create','Create circles','Create circle organizations'),
  ('circles.view','View circles','View circle organizations'),
  ('circles.update','Update circles','Update circle organizations'),
  ('circles.delete','Delete circles','Delete circle organizations'),
  ('institutes.create','Create institutes','Create institute organizations'),
  ('institutes.view','View institutes','View institute organizations'),
  ('institutes.update','Update institutes','Update institute organizations'),
  ('institutes.delete','Delete institutes','Delete institute organizations'),
  ('users.create','Create users','Create system users'),
  ('users.view','View users','View system users'),
  ('users.update','Update users','Update system users'),
  ('users.delete','Delete users','Delete system users'),
  ('teachers.create','Create teachers','Create teacher assignments'),
  ('teachers.view','View teachers','View teacher assignments'),
  ('teachers.update','Update teachers','Update teacher assignments'),
  ('teachers.delete','Delete teachers','Delete teacher assignments'),
  ('staff.create','Create teaching staff','Create teaching staff users'),
  ('staff.view','View teaching staff','View teaching staff users'),
  ('staff.update','Update teaching staff','Update teaching staff users'),
  ('staff.delete','Delete teaching staff','Delete teaching staff users'),
  ('students.create','Create students','Create student records'),
  ('students.view','View students','View student records'),
  ('students.update','Update students','Update student records'),
  ('students.delete','Delete students','Delete student records'),
  ('attendance.create','Create attendance','Create attendance records'),
  ('attendance.view','View attendance','View attendance records'),
  ('attendance.update','Update attendance','Update attendance records'),
  ('attendance.delete','Delete attendance','Delete attendance records'),
  ('reports.export','Export reports','Export attendance reports'),
  ('roles.view','View roles','View system roles'),
  ('permissions.view','View permissions','View permissions')
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description;

WITH mappings(role_name, permission_code) AS (
  VALUES
    ('Organization','districts.create'),('Organization','districts.view'),('Organization','districts.update'),('Organization','districts.delete'),
    ('Organization','circles.create'),('Organization','circles.view'),('Organization','circles.update'),('Organization','circles.delete'),
    ('Organization','institutes.create'),('Organization','institutes.view'),('Organization','institutes.update'),('Organization','institutes.delete'),
    ('Organization','users.create'),('Organization','users.view'),('Organization','users.update'),('Organization','users.delete'),
    ('Organization','teachers.create'),('Organization','teachers.view'),('Organization','teachers.update'),('Organization','teachers.delete'),
    ('Organization','staff.create'),('Organization','staff.view'),('Organization','staff.update'),('Organization','staff.delete'),
    ('Organization','students.create'),('Organization','students.view'),('Organization','students.update'),('Organization','students.delete'),
    ('Organization','attendance.create'),('Organization','attendance.view'),('Organization','attendance.update'),('Organization','attendance.delete'),
    ('Organization','academic.create'),('Organization','academic.view'),('Organization','academic.update'),('Organization','academic.delete'),
    ('Organization','holidays.create'),('Organization','holidays.view'),('Organization','holidays.update'),('Organization','holidays.delete'),
    ('Organization','reports.export'),('Organization','reports.view'),('Organization','roles.view'),('Organization','permissions.view'),
    ('District Admin','circles.create'),('District Admin','circles.view'),('District Admin','circles.update'),('District Admin','districts.view'),
    ('District Admin','institutes.view'),('District Admin','users.view'),('District Admin','users.create'),('District Admin','users.update'),
    ('District Admin','students.view'),('District Admin','attendance.view'),('District Admin','reports.view'),
    ('District Admin','academic.view'),('District Admin','holidays.create'),('District Admin','holidays.view'),('District Admin','holidays.update'),('District Admin','holidays.delete'),
    ('Circle Admin','institutes.create'),('Circle Admin','institutes.view'),('Circle Admin','institutes.update'),
    ('Circle Admin','users.create'),('Circle Admin','users.view'),('Circle Admin','users.update'),('Circle Admin','students.view'),
    ('Circle Admin','attendance.view'),('Circle Admin','reports.view'),
    ('Circle Admin','academic.view'),('Circle Admin','holidays.view'),
    ('Institute Admin','users.create'),('Institute Admin','users.view'),('Institute Admin','users.update'),
    ('Institute Admin','teachers.create'),('Institute Admin','teachers.view'),('Institute Admin','teachers.update'),
    ('Institute Admin','staff.create'),('Institute Admin','staff.view'),('Institute Admin','staff.update'),
    ('Institute Admin','students.create'),('Institute Admin','students.view'),('Institute Admin','students.update'),
    ('Institute Admin','attendance.create'),('Institute Admin','attendance.view'),('Institute Admin','attendance.update'),('Institute Admin','reports.view'),
    ('Institute Admin','academic.create'),('Institute Admin','academic.view'),('Institute Admin','academic.update'),('Institute Admin','holidays.create'),('Institute Admin','holidays.view'),('Institute Admin','holidays.update'),('Institute Admin','holidays.delete'),
    ('Teacher','students.view'),('Teacher','academic.view'),('Teacher','attendance.create'),('Teacher','attendance.view'),('Teacher','attendance.update'),('Teacher','reports.view'),
    ('Teaching Staff','students.view'),('Teaching Staff','academic.view'),('Teaching Staff','attendance.create'),('Teaching Staff','attendance.view'),('Teaching Staff','attendance.update'),('Teaching Staff','reports.view')
)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM mappings m
JOIN roles r ON r.name = m.role_name
JOIN permissions p ON p.code = m.permission_code
ON CONFLICT DO NOTHING;

COMMIT;
