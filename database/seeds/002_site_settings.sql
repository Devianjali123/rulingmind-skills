-- Site settings keys. Values are intentionally EMPTY unless the handoff document
-- specifies them (LMS and internship URLs). INSERT IGNORE never overwrites
-- values already edited in the admin.
-- group_name controls who may edit: contact/legal/social/seo/links → settings.content,
-- integrations/privacy/retention → settings.manage.

INSERT IGNORE INTO site_settings (setting_key, setting_value, value_type, group_name, label, description, is_public, sort_order) VALUES
  ('contact.email',          NULL, 'email',  'contact', 'Public contact email',      'Approved public mailbox. Leave empty until confirmed.', 1, 10),
  ('contact.phone',          NULL, 'string', 'contact', 'Public phone number',       'Approved public phone number.', 1, 20),
  ('contact.address',        NULL, 'text',   'contact', 'Office address / location', 'Publish only once confirmed.', 1, 30),
  ('contact.accessibility_email', NULL, 'email', 'contact', 'Accessibility contact email', 'Shown in the footer for accessibility feedback.', 1, 40),

  ('legal.entity_name',      NULL, 'string', 'legal', 'Legal entity name',        'Shown in the footer only after the entity details are confirmed.', 1, 10),
  ('legal.registration',     NULL, 'string', 'legal', 'Registration details',      'e.g. CIN / registered office. Confirm before publishing.', 1, 20),
  ('grievance.officer_name', NULL, 'string', 'legal', 'Grievance officer / contact person', 'Person who answers questions about personal data processing.', 1, 30),
  ('grievance.email',        NULL, 'email',  'legal', 'Grievance email',           'Mailbox for privacy grievances.', 1, 40),

  ('social.linkedin',        NULL, 'url', 'social', 'LinkedIn URL',  'Only active, approved channels.', 1, 10),
  ('social.youtube',         NULL, 'url', 'social', 'YouTube URL',   'Only active, approved channels.', 1, 20),
  ('social.instagram',       NULL, 'url', 'social', 'Instagram URL', 'Only active, approved channels.', 1, 30),
  ('social.x',               NULL, 'url', 'social', 'X (Twitter) URL', 'Only active, approved channels.', 1, 40),

  ('links.lms_url',          'https://learn.rulingmind.com', 'url', 'links', 'Learner Login (LMS) URL', 'From the developer handoff.', 1, 10),
  ('links.lms_help_url',     NULL, 'url', 'links', 'LMS help URL', 'Where learners with login issues should go.', 1, 20),
  ('links.internships_url',  'https://rulingmind.in', 'url', 'links', 'Internships website URL', 'Approved separate internship site (rulingmind.in or apply.rulingmind.in).', 1, 30),

  ('seo.default_title',       'RULINGMIND Skills', 'string', 'seo', 'Default page title', 'Used when a page has no SEO title.', 1, 10),
  ('seo.default_description', NULL, 'text', 'seo', 'Default meta description', 'Used when a page has no SEO description.', 1, 20),

  ('navigation.main', '[{"label":"Home","href":"/"},{"label":"Courses","href":"/courses"},{"label":"For Business","href":"/corporate-training"},{"label":"For Colleges","href":"/college-partnerships"},{"label":"Projects & Workshops","href":"/projects-workshops"},{"label":"About","href":"/about"},{"label":"Insights","href":"/insights"},{"label":"Contact","href":"/contact"}]',
                             'json', 'navigation', 'Main navigation', 'Header menu items. Learner Login is always shown separately.', 1, 10),

  ('integrations.enquiry_notify_email', NULL, 'email', 'integrations', 'Enquiry notification mailbox', 'Approved mailbox notified of new enquiries (no form contents are emailed). SMTP credentials are set in environment variables.', 0, 10),
  ('integrations.analytics_provider',   NULL, 'string', 'integrations', 'Analytics provider', 'Placeholder — not connected. Requires approval and a cookie/analytics notice.', 0, 20),
  ('integrations.crm_destination',      NULL, 'string', 'integrations', 'CRM destination',    'Placeholder — not connected.', 0, 30),

  ('privacy.notice_version',  '2026-12-draft', 'string', 'privacy', 'Privacy notice version', 'Recorded with every consent. Change when the notice text changes.', 1, 10),
  ('privacy.request_due_days', '30', 'number', 'privacy', 'Target days to resolve privacy requests', 'Internal target; confirm against DPDP Rules with legal counsel.', 0, 20),

  ('retention.enquiry_months',      '24', 'number', 'retention', 'Closed enquiries: months before anonymisation', 'PROPOSED default — confirm with business/legal.', 0, 10),
  ('retention.spam_days',           '30', 'number', 'retention', 'Spam enquiries: days before deletion', 'PROPOSED default — confirm with business/legal.', 0, 20),
  ('retention.security_log_months', '13', 'number', 'retention', 'Security & activity logs: months kept', 'Keep at least one year; confirm with legal counsel.', 0, 30),
  ('retention.data_request_months', '36', 'number', 'retention', 'Completed privacy requests: months kept', 'PROPOSED default — confirm with legal counsel.', 0, 40);
