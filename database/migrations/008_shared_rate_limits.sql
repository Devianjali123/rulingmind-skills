-- 008: Shared rate limits.
--
-- On Vercel the site runs as several copies at once, so limits kept in memory
-- are counted separately by each copy. This table lets every copy share one
-- count for sign-in, MFA, password reset and the public forms.
--
-- ADDITIVE ONLY: creates one new table. No existing table or row is changed
-- or deleted. Until this migration is applied the site keeps using in-memory
-- limits (the code detects the table automatically).
--
-- Privacy: `key_hash` is a keyed HMAC-SHA-256 of the limited key (for example
-- an IP address or admin id), never the raw value. Rows older than two days
-- are removed by the daily data-retention job.

CREATE TABLE IF NOT EXISTS rate_limit_hits (
  bucket       VARCHAR(40)  NOT NULL,
  key_hash     CHAR(64)     NOT NULL,
  window_start DATETIME     NOT NULL,
  hits         INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (bucket, key_hash, window_start),
  KEY idx_rate_limit_window (window_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
