-- Roles and permissions (reference data). Idempotent: safe to re-run.
-- Keep in sync with lib/auth/permissions.ts (verified by tests/unit/permissions.test.ts).

INSERT INTO permissions (slug, name, group_name, description) VALUES
  ('dashboard.view',          'View dashboard',                 'General',   'Access the admin dashboard'),
  ('reports.view',            'View reports',                   'General',   'View enquiry and content reports'),
  ('content.view',            'View content',                   'Content',   'View courses, articles and pages in the admin'),
  ('content.edit',            'Create and edit content',        'Content',   'Create/edit courses, articles and pages and submit them for review'),
  ('content.approve',         'Approve content',                'Content',   'Approve courses, fees, dates, claims, partner names, certificates and published content'),
  ('content.publish',         'Publish and archive content',    'Content',   'Publish, schedule and archive approved content'),
  ('categories.manage',       'Manage course categories',       'Content',   'Create and edit course categories'),
  ('navigation.manage',       'Manage navigation',              'Content',   'Edit the main navigation'),
  ('media.manage',            'Manage media',                   'Content',   'Upload and remove images'),
  ('enquiries.view_all',      'View all enquiries',             'Enquiries', 'View every enquiry'),
  ('enquiries.view_assigned', 'View assigned enquiries',        'Enquiries', 'View enquiries assigned to you'),
  ('enquiries.update',        'Update enquiries',               'Enquiries', 'Change enquiry status and add internal notes'),
  ('enquiries.assign',        'Assign enquiries',               'Enquiries', 'Assign enquiries to staff'),
  ('enquiries.export',        'Export enquiries (CSV)',         'Enquiries', 'Download enquiry data as CSV'),
  ('privacy.manage',          'Manage privacy requests',        'Privacy',   'Handle access, correction, erasure, withdrawal and grievance requests'),
  ('settings.content',        'Edit contact and SEO settings',  'Settings',  'Edit contact details, legal footer, social links and SEO defaults'),
  ('settings.manage',         'Manage system settings',         'Settings',  'Edit integrations, retention and privacy configuration'),
  ('users.manage',            'Manage administrators',          'Security',  'Invite, activate, deactivate and assign roles to administrators'),
  ('roles.manage',            'Manage roles and permissions',   'Security',  'Create roles and change their permissions'),
  ('audit.view',              'View audit and security logs',   'Security',  'View admin activity and security events'),
  ('maintenance.run',         'Run maintenance jobs',           'Security',  'Run the data-retention job')
ON DUPLICATE KEY UPDATE name = VALUES(name), group_name = VALUES(group_name), description = VALUES(description);

INSERT INTO roles (slug, name, description, is_system) VALUES
  ('super_admin',     'Super Admin',               'Full system access. Manages administrators, roles, permissions, integrations, settings and audit logs.', 1),
  ('site_admin',      'Site Administrator',        'Manages website content, courses, categories, pages, navigation, articles, enquiries and reports.',     1),
  ('content_editor',  'Content Editor',            'Creates and edits content, courses and articles, and submits changes for approval.',                    1),
  ('approver',        'Approver / Business Owner', 'Reviews and approves courses, fees, dates, programme claims, partner names, certificates and content.', 1),
  ('enquiry_handler', 'Enquiry Handler',           'Views assigned enquiries, updates status and adds internal notes.',                                     1)
ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description), is_system = 1;

-- Default grants. INSERT IGNORE never removes grants added later by a Super Admin.
-- super_admin: every permission (also enforced in code).
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p WHERE r.slug = 'super_admin';

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.slug IN (
  'dashboard.view','reports.view','content.view','content.edit','content.publish',
  'categories.manage','navigation.manage','media.manage',
  'enquiries.view_all','enquiries.update','enquiries.assign','enquiries.export',
  'privacy.manage','settings.content'
) WHERE r.slug = 'site_admin';

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.slug IN (
  'dashboard.view','content.view','content.edit','media.manage'
) WHERE r.slug = 'content_editor';

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.slug IN (
  'dashboard.view','reports.view','content.view','content.approve'
) WHERE r.slug = 'approver';

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.slug IN (
  'dashboard.view','enquiries.view_assigned','enquiries.update'
) WHERE r.slug = 'enquiry_handler';
