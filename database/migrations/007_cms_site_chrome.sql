-- 007 — Editable site chrome: hero eyebrow and second hero button on pages,
-- course display order, footer text and footer menu, header login label.
--
-- ADDITIVE ONLY: three nullable columns on `pages`, one column with a default
-- on `courses`, and new site_settings rows inserted with INSERT IGNORE. No
-- existing column, row or value is changed or removed. Until this migration is
-- applied the website keeps its built-in defaults for these items, and the
-- admin shows the new fields as unavailable.

-- 1. Page heroes: small heading above the title, and a second button.
ALTER TABLE pages
  ADD COLUMN hero_eyebrow         VARCHAR(120) NULL COMMENT 'Small heading above the hero title' AFTER title,
  ADD COLUMN hero_secondary_label VARCHAR(80)  NULL COMMENT 'Second hero button text' AFTER hero_cta_href,
  ADD COLUMN hero_secondary_href  VARCHAR(500) NULL COMMENT 'Second hero button link' AFTER hero_secondary_label;

-- 2. Courses: editor-controlled display order (lower first; 0 keeps the default order).
ALTER TABLE courses
  ADD COLUMN sort_order INT NOT NULL DEFAULT 0 COMMENT 'Display order: lower numbers first; ties use featured, then start date' AFTER is_featured,
  ADD KEY idx_courses_sort (sort_order);

-- 3. Header and footer settings (edited in Admin → Settings → Header and footer).
--    Empty text values keep the built-in wording.
INSERT IGNORE INTO site_settings (setting_key, setting_value, value_type, group_name, label, description, is_public, sort_order) VALUES
  ('header.login_label',        NULL,   'string',  'layout', 'Learner Login button text', 'Header and mobile-menu button. Leave empty for “Learner Login”.', 1, 10),
  ('footer.description',        NULL,   'text',    'layout', 'Footer description', 'Short text under the footer logo. Leave empty for the built-in description.', 1, 20),
  ('footer.tagline',            NULL,   'string',  'layout', 'Footer tagline', 'Gold line under the footer description. Leave empty for the built-in tagline.', 1, 30),
  ('footer.copyright_holder',   NULL,   'string',  'layout', 'Copyright holder', 'Name after © in the footer. Leave empty to use the legal entity name (Legal settings) or the brand name.', 1, 40),
  ('footer.show_contact',       'true', 'boolean', 'layout', 'Show contact email and phone in the footer', 'Uses the public contact details from Contact settings.', 1, 50),
  ('footer.show_social',        'true', 'boolean', 'layout', 'Show social links in the footer', 'Uses the social channels from Social settings.', 1, 60),
  ('navigation.footer',         NULL,   'json',    'navigation', 'Footer menu', 'Footer link columns. Edit and publish in Admin → Navigation.', 1, 30),
  ('navigation.footer_draft',   NULL,   'json',    'navigation', 'Footer menu (draft)', 'Unpublished footer changes. Publish from Admin → Navigation.', 0, 40);
