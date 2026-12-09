-- 006 — Typed CMS page sections, custom pages, navigation drafts, contact map
-- settings, and enquiry follow-up.
--
-- ADDITIVE ONLY: new columns are nullable or have defaults, ENUM values are
-- appended (existing values keep their meaning), and new settings rows use
-- INSERT IGNORE. No existing record is changed or removed.

-- 1. Page sections become typed blocks. Existing rows become 'text' sections
--    (exactly how they render today: heading, body, button, optional image).
ALTER TABLE page_sections
  ADD COLUMN section_type VARCHAR(30)  NOT NULL DEFAULT 'text' COMMENT 'text, hero, features, services, stats, steps, faq, checklist, panels, cta, contact, form, courses, insights' AFTER page_id,
  ADD COLUMN eyebrow      VARCHAR(120) NULL AFTER section_key,
  ADD COLUMN background   VARCHAR(20)  NOT NULL DEFAULT 'auto' COMMENT 'auto, white, soft, navy, gold' AFTER is_visible,
  ADD COLUMN content      JSON         NULL COMMENT 'Type-specific data: items, image position, form, limit' AFTER background;

-- 2. Pages: fixed site routes ('system') or editor-created pages ('custom', served at /{slug}).
ALTER TABLE pages
  ADD COLUMN page_kind ENUM('system','custom') NOT NULL DEFAULT 'system' AFTER slug,
  ADD KEY idx_pages_kind (page_kind, status);

-- Shared sections shown on every course and every insight article page.
INSERT IGNORE INTO pages (slug, page_kind, title, status) VALUES
  ('course-detail',  'system', 'Course detail pages (shared sections)',  'draft'),
  ('insight-detail', 'system', 'Insight article pages (shared sections)', 'draft');

-- 3. Enquiry handling: two more statuses and a follow-up date.
ALTER TABLE enquiries
  MODIFY COLUMN status ENUM('new','contacted','in_progress','responded','converted','closed','spam') NOT NULL DEFAULT 'new',
  ADD COLUMN follow_up_at DATE NULL AFTER assigned_to,
  ADD KEY idx_enquiries_follow_up (follow_up_at, status);

-- 4. Settings: navigation draft (published menu stays in navigation.main),
--    contact map (off until a verified location is entered) and the
--    learning-platform unavailable message.
INSERT IGNORE INTO site_settings (setting_key, setting_value, value_type, group_name, label, description, is_public, sort_order) VALUES
  ('navigation.draft', NULL, 'json', 'navigation', 'Main menu (draft)', 'Unpublished menu changes. Publish from Admin → Navigation.', 0, 20),
  ('contact.map_query', NULL, 'string', 'contact', 'Map location', 'Verified office address or Google Maps place name used for the map and Get Directions link. Leave empty until confirmed.', 1, 32),
  ('contact.map_enabled', 'false', 'boolean', 'contact', 'Show map on Contact page', 'Turn on only after the map location above is verified.', 1, 34),
  ('links.lms_unavailable_message', NULL, 'text', 'links', 'Learning platform unavailable message', 'Shown when the Learner Login platform cannot be reached. Leave empty for the default message.', 1, 15);
