-- CMS page records for the public routes. They start as DRAFT with no copy:
-- until a page is published from the admin, the site renders the built-in
-- default copy (taken from the developer handoff's suggested draft copy).

INSERT IGNORE INTO pages (slug, title, status) VALUES
  ('home',                 'Home',                 'draft'),
  ('courses',              'Courses',              'draft'),
  ('corporate-training',   'For Business',         'draft'),
  ('college-partnerships', 'For Colleges',         'draft'),
  ('projects-workshops',   'Projects & Workshops', 'draft'),
  ('about',                'About Skills',         'draft'),
  ('insights',             'Insights',             'draft'),
  ('contact',              'Contact',              'draft'),
  ('privacy',              'Privacy Notice',       'draft'),
  ('terms',                'Terms of Use',         'draft');
