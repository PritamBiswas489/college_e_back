"use strict";

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(`
        ALTER TABLE roles DROP CONSTRAINT roles_level_check;
        ALTER TABLE roles ADD CONSTRAINT roles_level_check CHECK (level BETWEEN 0 AND 6);
        UPDATE roles SET name = 'Organization' WHERE name = 'Super Admin';
        INSERT INTO roles (name, level, description)
          VALUES ('Super Super Admin', 0, 'Protected system administrator')
          ON CONFLICT (name) DO NOTHING;

        ALTER TABLE users ADD COLUMN is_protected_admin BOOLEAN NOT NULL DEFAULT FALSE;
        UPDATE users SET is_protected_admin = TRUE, active = TRUE
          WHERE email = 'super.admin.demo@collegewb.in';
        CREATE UNIQUE INDEX users_one_protected_admin ON users (is_protected_admin)
          WHERE is_protected_admin = TRUE;

        UPDATE user_roles SET role_id = (SELECT id FROM roles WHERE name = 'Super Super Admin')
          WHERE user_id = (SELECT id FROM users WHERE is_protected_admin)
            AND role_id = (SELECT id FROM roles WHERE name = 'Organization');
        INSERT INTO user_roles (user_id, role_id, org_unit_id)
          SELECT u.id, r.id, o.id FROM users u
          JOIN roles r ON r.name = 'Super Super Admin'
          JOIN org_units o ON o.code = 'WB'
          WHERE u.is_protected_admin
            AND NOT EXISTS (SELECT 1 FROM user_roles ur WHERE ur.role_id = r.id);

        CREATE FUNCTION protect_static_admin_user() RETURNS trigger AS $$
        BEGIN
          IF TG_OP = 'INSERT' THEN
            IF NEW.email = 'super.admin.demo@collegewb.in' THEN
              NEW.is_protected_admin := TRUE;
              IF NOT NEW.active THEN
                RAISE EXCEPTION 'The protected administrator must be active';
              END IF;
            ELSIF NEW.is_protected_admin THEN
              RAISE EXCEPTION 'Only the designated account can be the protected administrator';
            END IF;
            RETURN NEW;
          END IF;
          IF OLD.is_protected_admin THEN
            IF TG_OP = 'DELETE' THEN
              RAISE EXCEPTION 'The protected administrator cannot be deleted';
            END IF;
            IF NOT NEW.is_protected_admin OR NOT NEW.active OR NEW.email <> OLD.email THEN
              RAISE EXCEPTION 'The protected administrator cannot be deactivated or changed';
            END IF;
          ELSIF TG_OP = 'UPDATE' AND (NEW.is_protected_admin OR NEW.email = 'super.admin.demo@collegewb.in') THEN
            RAISE EXCEPTION 'The protected administrator cannot be reassigned';
          END IF;
          IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
          RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
        CREATE TRIGGER protect_static_admin_user BEFORE INSERT OR UPDATE OR DELETE ON users
          FOR EACH ROW EXECUTE FUNCTION protect_static_admin_user();

        CREATE FUNCTION protect_static_admin_role() RETURNS trigger AS $$
        DECLARE protected_role UUID;
        BEGIN
          SELECT id INTO protected_role FROM roles WHERE name = 'Super Super Admin';
          IF TG_OP <> 'INSERT' AND OLD.role_id = protected_role THEN
            RAISE EXCEPTION 'The protected administrator role assignment cannot be changed';
          END IF;
          IF TG_OP <> 'DELETE' AND NEW.role_id = protected_role THEN
            IF NOT EXISTS (SELECT 1 FROM users WHERE id = NEW.user_id AND is_protected_admin) THEN
              RAISE EXCEPTION 'The protected administrator role cannot be assigned to another user';
            END IF;
            PERFORM pg_advisory_xact_lock(64712845);
            IF EXISTS (
              SELECT 1 FROM user_roles WHERE role_id = protected_role AND user_id = NEW.user_id
                AND org_unit_id IS NOT DISTINCT FROM NEW.org_unit_id
            ) THEN
              RETURN NULL;
            END IF;
            IF EXISTS (SELECT 1 FROM user_roles WHERE role_id = protected_role) THEN
              RAISE EXCEPTION 'The protected administrator role is already assigned';
            END IF;
          END IF;
          IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
          RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
        CREATE TRIGGER protect_static_admin_role BEFORE INSERT OR UPDATE OR DELETE ON user_roles
          FOR EACH ROW EXECUTE FUNCTION protect_static_admin_role();

        CREATE FUNCTION protect_static_admin_role_definition() RETURNS trigger AS $$
        BEGIN
          IF OLD.name = 'Super Super Admin' THEN
            IF TG_OP = 'DELETE' OR NEW.name <> OLD.name OR NEW.level <> OLD.level THEN
              RAISE EXCEPTION 'The protected administrator role cannot be changed';
            END IF;
          END IF;
          IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
          RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
        CREATE TRIGGER protect_static_admin_role_definition BEFORE UPDATE OR DELETE ON roles
          FOR EACH ROW EXECUTE FUNCTION protect_static_admin_role_definition();
      `, { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(`
        DROP TRIGGER protect_static_admin_role_definition ON roles;
        DROP FUNCTION protect_static_admin_role_definition();
        DROP TRIGGER protect_static_admin_role ON user_roles;
        DROP FUNCTION protect_static_admin_role();
        DROP TRIGGER protect_static_admin_user ON users;
        DROP FUNCTION protect_static_admin_user();
        UPDATE user_roles SET role_id = (SELECT id FROM roles WHERE name = 'Organization')
          WHERE role_id = (SELECT id FROM roles WHERE name = 'Super Super Admin');
        DELETE FROM role_permissions WHERE role_id = (SELECT id FROM roles WHERE name = 'Super Super Admin');
        DELETE FROM roles WHERE name = 'Super Super Admin';
        UPDATE roles SET name = 'Super Admin' WHERE name = 'Organization';
        DROP INDEX users_one_protected_admin;
        ALTER TABLE users DROP COLUMN is_protected_admin;
        ALTER TABLE roles DROP CONSTRAINT roles_level_check;
        ALTER TABLE roles ADD CONSTRAINT roles_level_check CHECK (level BETWEEN 1 AND 6);
      `, { transaction });
    });
  },
};
