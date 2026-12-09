-- 004 — Admin activity log, security event log and site settings.

CREATE TABLE admin_activity_logs (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  admin_user_id INT UNSIGNED NULL,
  action        VARCHAR(80)  NOT NULL,
  entity_type   VARCHAR(40)  NULL,
  entity_id     VARCHAR(40)  NULL,
  summary       VARCHAR(500) NOT NULL,
  metadata      JSON         NULL,
  ip_hash       CHAR(64)     NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_activity_created (created_at),
  KEY idx_activity_user (admin_user_id, created_at),
  KEY idx_activity_entity (entity_type, entity_id),
  KEY idx_activity_action (action),
  CONSTRAINT fk_activity_user FOREIGN KEY (admin_user_id) REFERENCES admin_users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE security_events (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_type    VARCHAR(60)  NOT NULL,
  severity      ENUM('info','warning','critical') NOT NULL DEFAULT 'info',
  admin_user_id INT UNSIGNED NULL,
  email_hash    CHAR(64)     NULL,
  ip_hash       CHAR(64)     NULL,
  path          VARCHAR(255) NULL,
  detail        VARCHAR(500) NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_security_created (created_at),
  KEY idx_security_type (event_type, created_at),
  CONSTRAINT fk_security_user FOREIGN KEY (admin_user_id) REFERENCES admin_users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE site_settings (
  setting_key   VARCHAR(100) NOT NULL,
  setting_value TEXT         NULL,
  value_type    ENUM('string','text','json','number','boolean','url','email') NOT NULL DEFAULT 'string',
  group_name    VARCHAR(40)  NOT NULL,
  label         VARCHAR(150) NOT NULL,
  description   VARCHAR(500) NULL,
  is_public     TINYINT(1)   NOT NULL DEFAULT 0 COMMENT 'May be rendered on the public site',
  sort_order    INT          NOT NULL DEFAULT 0,
  updated_by    INT UNSIGNED NULL,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (setting_key),
  KEY idx_settings_group (group_name, sort_order),
  CONSTRAINT fk_settings_updated_by FOREIGN KEY (updated_by) REFERENCES admin_users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
