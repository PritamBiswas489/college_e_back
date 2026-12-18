"use strict";

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`
      CREATE EXTENSION IF NOT EXISTS pgcrypto;

      CREATE TABLE IF NOT EXISTS org_units (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(150) NOT NULL,
        code VARCHAR(50) NOT NULL UNIQUE,
        type VARCHAR(20) NOT NULL CHECK (type IN ('STATE','DISTRICT','CIRCLE','INSTITUTE')),
        parent_id UUID REFERENCES org_units(id) ON DELETE RESTRICT,
        address TEXT,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        full_name VARCHAR(150) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        mobile VARCHAR(20) NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS roles (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(50) NOT NULL UNIQUE,
        level SMALLINT NOT NULL UNIQUE CHECK (level BETWEEN 1 AND 6),
        description TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS permissions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        code VARCHAR(100) NOT NULL UNIQUE,
        name VARCHAR(150) NOT NULL,
        description TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS role_permissions (
        role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
        permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
        PRIMARY KEY (role_id, permission_id)
      );

      CREATE TABLE IF NOT EXISTS user_roles (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role_id UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
        org_unit_id UUID REFERENCES org_units(id) ON DELETE RESTRICT,
        assigned_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (user_id, role_id, org_unit_id)
      );

      CREATE TABLE IF NOT EXISTS user_profiles (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
        employee_code VARCHAR(50) UNIQUE,
        designation VARCHAR(100),
        gender VARCHAR(20) CHECK (gender IN ('Male','Female','Other')),
        date_of_birth DATE,
        address TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS academic_sessions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(30) NOT NULL UNIQUE,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CHECK (end_date > start_date)
      );

      CREATE TABLE IF NOT EXISTS classes (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        academic_session_id UUID NOT NULL REFERENCES academic_sessions(id) ON DELETE RESTRICT,
        org_unit_id UUID NOT NULL REFERENCES org_units(id) ON DELETE RESTRICT,
        name VARCHAR(30) NOT NULL,
        level SMALLINT NOT NULL CHECK (level BETWEEN 1 AND 12),
        active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (academic_session_id, org_unit_id, name)
      );

      CREATE TABLE IF NOT EXISTS sections (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
        name VARCHAR(10) NOT NULL,
        room VARCHAR(50),
        active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (class_id, name)
      );

      CREATE TABLE IF NOT EXISTS subjects (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        org_unit_id UUID NOT NULL REFERENCES org_units(id) ON DELETE RESTRICT,
        name VARCHAR(100) NOT NULL,
        code VARCHAR(30) NOT NULL,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (org_unit_id, code)
      );

      CREATE TABLE IF NOT EXISTS teacher_assignments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        academic_session_id UUID NOT NULL REFERENCES academic_sessions(id) ON DELETE RESTRICT,
        org_unit_id UUID NOT NULL REFERENCES org_units(id) ON DELETE RESTRICT,
        class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
        section_id UUID NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
        subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (teacher_id, academic_session_id, org_unit_id, class_id, section_id, subject_id)
      );

      CREATE TABLE IF NOT EXISTS students (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        admission_number VARCHAR(50) NOT NULL UNIQUE,
        full_name VARCHAR(150) NOT NULL,
        date_of_birth DATE,
        gender VARCHAR(20) CHECK (gender IN ('Male','Female','Other')),
        guardian_name VARCHAR(150),
        guardian_mobile VARCHAR(20),
        address TEXT,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS student_enrollments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        academic_session_id UUID NOT NULL REFERENCES academic_sessions(id) ON DELETE RESTRICT,
        org_unit_id UUID NOT NULL REFERENCES org_units(id) ON DELETE RESTRICT,
        class_id UUID NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,
        section_id UUID NOT NULL REFERENCES sections(id) ON DELETE RESTRICT,
        roll_number VARCHAR(30),
        status VARCHAR(20) NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','Completed','Transferred','Withdrawn')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (student_id, academic_session_id)
      );

      CREATE TABLE IF NOT EXISTS attendance (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        org_unit_id UUID NOT NULL REFERENCES org_units(id) ON DELETE RESTRICT,
        academic_session_id UUID NOT NULL REFERENCES academic_sessions(id) ON DELETE RESTRICT,
        class_id UUID NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,
        section_id UUID NOT NULL REFERENCES sections(id) ON DELETE RESTRICT,
        attendance_date DATE NOT NULL,
        status VARCHAR(20) NOT NULL CHECK (status IN ('Present','Absent','Late','Leave')),
        marked_by UUID REFERENCES users(id) ON DELETE SET NULL,
        remarks TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (student_id, org_unit_id, attendance_date)
      );

      CREATE TABLE IF NOT EXISTS holidays (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        org_unit_id UUID NOT NULL REFERENCES org_units(id) ON DELETE CASCADE,
        name VARCHAR(150) NOT NULL,
        holiday_date DATE NOT NULL,
        recurring BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (org_unit_id, holiday_date)
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        org_unit_id UUID REFERENCES org_units(id) ON DELETE SET NULL,
        action VARCHAR(100) NOT NULL,
        entity_type VARCHAR(100) NOT NULL,
        entity_id UUID,
        old_values JSONB,
        new_values JSONB,
        ip_address INET,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_org_units_parent ON org_units(parent_id);
      CREATE INDEX IF NOT EXISTS idx_org_units_type ON org_units(type);
      CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
      CREATE INDEX IF NOT EXISTS idx_user_roles_user ON user_roles(user_id);
      CREATE INDEX IF NOT EXISTS idx_user_roles_role ON user_roles(role_id);
      CREATE INDEX IF NOT EXISTS idx_user_roles_org ON user_roles(org_unit_id);
      CREATE INDEX IF NOT EXISTS idx_classes_session_org ON classes(academic_session_id, org_unit_id);
      CREATE INDEX IF NOT EXISTS idx_sections_class ON sections(class_id);
      CREATE INDEX IF NOT EXISTS idx_teacher_assignments_teacher ON teacher_assignments(teacher_id);
      CREATE INDEX IF NOT EXISTS idx_student_enrollments_student ON student_enrollments(student_id);
      CREATE INDEX IF NOT EXISTS idx_student_enrollments_org_session ON student_enrollments(org_unit_id, academic_session_id);
      CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance(student_id, attendance_date);
      CREATE INDEX IF NOT EXISTS idx_attendance_org_date ON attendance(org_unit_id, attendance_date);
      CREATE INDEX IF NOT EXISTS idx_holidays_org_date ON holidays(org_unit_id, holiday_date);
      CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id);
      CREATE INDEX IF NOT EXISTS idx_audit_logs_org ON audit_logs(org_unit_id);
    `);
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(`
      DROP TABLE IF EXISTS audit_logs, holidays, attendance, student_enrollments, students,
        teacher_assignments, subjects, sections, classes, academic_sessions, user_profiles,
        user_roles, role_permissions, permissions, roles, users, org_units CASCADE;
    `);
  },
};
