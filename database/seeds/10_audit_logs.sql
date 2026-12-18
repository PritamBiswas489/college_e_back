BEGIN;

INSERT INTO audit_logs (user_id, org_unit_id, action, entity_type, entity_id, new_values, ip_address)
SELECT u.id,
       (SELECT id FROM org_units WHERE code='WB'),
       'DEMO_DATA_SEED',
       'database',
       u.id,
       jsonb_build_object('source','demo_seed'),
       inet '127.0.0.1'
FROM users u
WHERE u.email IN (
  'super.admin.demo@collegewb.in',
  'kolkata.district.demo@collegewb.in',
  'kolkata.central.institute.demo@collegewb.in'
)
ON CONFLICT DO NOTHING;

COMMIT;
