-- TOTP replay protection: remember the last accepted time-step per user so a
-- code cannot be used twice (RFC 6238 §5.2).
ALTER TABLE admin_users
  ADD COLUMN mfa_last_step BIGINT UNSIGNED NULL AFTER mfa_pending_secret_enc;
