SELECT 'users' AS record_type, COUNT(*) AS record_count FROM users
UNION ALL SELECT 'roles', COUNT(*) FROM roles
UNION ALL SELECT 'org_units', COUNT(*) FROM org_units
UNION ALL SELECT 'students', COUNT(*) FROM students
UNION ALL SELECT 'academic_sessions', COUNT(*) FROM academic_sessions
UNION ALL SELECT 'classes', COUNT(*) FROM classes
UNION ALL SELECT 'sections', COUNT(*) FROM sections
UNION ALL SELECT 'subjects', COUNT(*) FROM subjects
UNION ALL SELECT 'student_enrollments', COUNT(*) FROM student_enrollments
UNION ALL SELECT 'attendance', COUNT(*) FROM attendance
UNION ALL SELECT 'holidays', COUNT(*) FROM holidays;

SELECT COUNT(*) AS users_missing_roles
FROM users u
WHERE NOT EXISTS (
  SELECT 1 FROM user_roles ur WHERE ur.user_id = u.id
);

SELECT COUNT(*) AS org_units_missing_valid_parent
FROM org_units o
WHERE o.parent_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM org_units parent WHERE parent.id = o.parent_id);
