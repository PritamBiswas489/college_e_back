"use strict";

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`
      DELETE FROM role_permissions rp
      USING roles r, permissions p
      WHERE rp.role_id = r.id AND rp.permission_id = p.id
        AND r.name IN ('District Admin', 'Circle Admin')
        AND p.code IN ('academic.create', 'academic.update')
    `);
  },

  async down() {
    throw new Error("Previous academic permission grants cannot be restored automatically; reassign them manually.");
  },
};
