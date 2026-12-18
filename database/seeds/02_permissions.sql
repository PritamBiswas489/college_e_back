BEGIN;
INSERT INTO permissions (code, name, description) VALUES
  ('org_units.manage', 'Manage organization units', 'Create and maintain organization hierarchy'),
  ('users.manage', 'Manage users', 'Create and maintain system users'),
  ('roles.manage', 'Manage roles', 'Manage roles and role assignments'),
  ('academic.manage', 'Manage academic setup', 'Maintain sessions, classes, sections and subjects'),
  ('students.manage', 'Manage students', 'Maintain student records and enrollments'),
  ('attendance.manage', 'Manage attendance', 'Mark, edit and review attendance'),
  ('attendance.view', 'View attendance', 'View attendance records and reports'),
  ('holidays.manage', 'Manage holidays', 'Maintain institute holidays'),
  ('audit.view', 'View audit logs', 'View system audit history'),
  ('reports.view', 'View reports', 'View institutional and attendance reports')
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description;
COMMIT;
