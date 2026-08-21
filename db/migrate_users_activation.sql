-- Idempotent schema delta for the activation feature (Modules 2-6).
-- Adds only missing columns; does NOT drop anything.
-- Existing accounts are marked ACTIVE so they keep working (Module 5 blocks PENDING).

ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login TIMESTAMP;
ALTER TABLE users ADD COLUMN IF NOT EXISTS activation_token_hash VARCHAR;
ALTER TABLE users ADD COLUMN IF NOT EXISTS activation_expires_at TIMESTAMP;
ALTER TABLE users ADD COLUMN IF NOT EXISTS activated_at TIMESTAMP;

-- Backfill existing rows so they remain loggable (do NOT default new column to PENDING).
UPDATE users SET status = 'ACTIVE' WHERE status IS NULL;
UPDATE users SET activated_at = NOW() WHERE activated_at IS NULL;
