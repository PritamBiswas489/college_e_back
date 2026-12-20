"use strict";

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r
      CROSS JOIN permissions p
      WHERE r.name IN ('Teacher', 'Teaching Staff')
        AND p.code = 'academic.view'
      ON CONFLICT DO NOTHING
    `);
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(`
      DELETE FROM role_permissions rp
      USING roles r, permissions p
      WHERE rp.role_id = r.id AND rp.permission_id = p.id
        AND r.name IN ('Teacher', 'Teaching Staff')
        AND p.code = 'academic.view'
    `);
  },
};
