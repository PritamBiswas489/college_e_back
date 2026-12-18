BEGIN;

WITH rp(role_name, permission_code) AS (
  VALUES
    ('Organization','org_units.manage'), ('Organization','users.manage'), ('Organization','roles.manage'),
    ('Organization','academic.manage'), ('Organization','students.manage'), ('Organization','attendance.manage'),
    ('Organization','attendance.view'), ('Organization','holidays.manage'), ('Organization','audit.view'), ('Organization','reports.view'),
    ('District Admin','org_units.manage'), ('District Admin','users.manage'), ('District Admin','academic.manage'),
    ('District Admin','students.manage'), ('District Admin','attendance.view'), ('District Admin','holidays.manage'),
    ('District Admin','audit.view'), ('District Admin','reports.view'),
    ('Circle Admin','users.manage'), ('Circle Admin','academic.manage'), ('Circle Admin','students.manage'),
    ('Circle Admin','attendance.view'), ('Circle Admin','holidays.manage'), ('Circle Admin','reports.view'),
    ('Institute Admin','users.manage'), ('Institute Admin','academic.manage'), ('Institute Admin','students.manage'),
    ('Institute Admin','attendance.manage'), ('Institute Admin','attendance.view'), ('Institute Admin','holidays.manage'),
    ('Institute Admin','reports.view'),
    ('Teacher','students.manage'), ('Teacher','attendance.manage'), ('Teacher','attendance.view'), ('Teacher','reports.view'),
    ('Teaching Staff','students.manage'), ('Teaching Staff','attendance.manage'), ('Teaching Staff','attendance.view'), ('Teaching Staff','reports.view')
)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM rp
JOIN roles r ON r.name = rp.role_name
JOIN permissions p ON p.code = rp.permission_code
ON CONFLICT DO NOTHING;

COMMIT;
