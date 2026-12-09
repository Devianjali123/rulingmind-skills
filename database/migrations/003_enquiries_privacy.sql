-- 003 — Enquiries, internal notes, consent records and data-principal requests
-- (access, correction, erasure, consent withdrawal, grievance, nomination).

CREATE TABLE enquiries (
  id                 BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  reference          VARCHAR(20)  NOT NULL,
  enquiry_type       ENUM('learner','corporate','college','general') NOT NULL,
  status             ENUM('new','in_progress','responded','closed','spam') NOT NULL DEFAULT 'new',
  name               VARCHAR(120) NULL,
  email              VARCHAR(254) NULL,
  phone              VARCHAR(30)  NULL,
  organisation       VARCHAR(200) NULL,
  course_id          INT UNSIGNED NULL,
  message            TEXT         NULL,
  details            JSON         NULL COMMENT 'Form-specific fields',
  assigned_to        INT UNSIGNED NULL,
  submission_key     CHAR(36)     NOT NULL COMMENT 'Client idempotency key — prevents double submission',
  content_hash       CHAR(64)     NOT NULL COMMENT 'Detects repeated identical submissions',
  ip_hash            CHAR(64)     NULL COMMENT 'Keyed hash, not the raw IP',
  spam_suspected     TINYINT(1)   NOT NULL DEFAULT 0,
  source_path        VARCHAR(255) NULL,
  notice_version     VARCHAR(30)  NOT NULL,
  closed_at          DATETIME     NULL,
  anonymised_at      DATETIME     NULL,
  created_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_enquiries_reference (reference),
  UNIQUE KEY uq_enquiries_submission_key (submission_key),
  KEY idx_enquiries_status (status, created_at),
  KEY idx_enquiries_type (enquiry_type, created_at),
  KEY idx_enquiries_assigned (assigned_to, status),
  KEY idx_enquiries_email (email),
  KEY idx_enquiries_hash (content_hash, created_at),
  KEY idx_enquiries_created (created_at),
  CONSTRAINT fk_enquiries_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE SET NULL,
  CONSTRAINT fk_enquiries_assigned FOREIGN KEY (assigned_to) REFERENCES admin_users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE enquiry_notes (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  enquiry_id    BIGINT UNSIGNED NOT NULL,
  admin_user_id INT UNSIGNED NULL,
  note          TEXT         NOT NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_enquiry_notes_enquiry (enquiry_id, created_at),
  CONSTRAINT fk_enquiry_notes_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries (id) ON DELETE CASCADE,
  CONSTRAINT fk_enquiry_notes_user FOREIGN KEY (admin_user_id) REFERENCES admin_users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE data_requests (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  reference       VARCHAR(20)  NOT NULL,
  request_type    ENUM('access','correction','erasure','withdraw_consent','grievance','nomination') NOT NULL,
  status          ENUM('received','verifying','in_progress','completed','rejected') NOT NULL DEFAULT 'received',
  name            VARCHAR(120) NULL,
  email           VARCHAR(254) NULL,
  email_hash      CHAR(64)     NOT NULL,
  details         TEXT         NULL,
  assigned_to     INT UNSIGNED NULL,
  resolution_note TEXT         NULL,
  submission_key  CHAR(36)     NOT NULL,
  ip_hash         CHAR(64)     NULL,
  due_at          DATETIME     NULL,
  completed_at    DATETIME     NULL,
  anonymised_at   DATETIME     NULL,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_data_requests_reference (reference),
  UNIQUE KEY uq_data_requests_submission_key (submission_key),
  KEY idx_data_requests_status (status, created_at),
  KEY idx_data_requests_email_hash (email_hash),
  CONSTRAINT fk_data_requests_assigned FOREIGN KEY (assigned_to) REFERENCES admin_users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One row per purpose-specific consent or notice acknowledgement.
CREATE TABLE consent_records (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email             VARCHAR(254) NULL COMMENT 'Cleared on erasure; email_hash retained as evidence',
  email_hash        CHAR(64)     NOT NULL,
  enquiry_id        BIGINT UNSIGNED NULL,
  purpose           ENUM('enquiry_response','marketing') NOT NULL,
  granted           TINYINT(1)   NOT NULL,
  notice_version    VARCHAR(30)  NOT NULL,
  method            VARCHAR(40)  NOT NULL DEFAULT 'web_form',
  source_path       VARCHAR(255) NULL,
  ip_hash           CHAR(64)     NULL,
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  withdrawn_at      DATETIME     NULL,
  withdrawal_method VARCHAR(40)  NULL,
  PRIMARY KEY (id),
  KEY idx_consent_email_purpose (email_hash, purpose, withdrawn_at),
  KEY idx_consent_enquiry (enquiry_id),
  KEY idx_consent_created (created_at),
  CONSTRAINT fk_consent_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
