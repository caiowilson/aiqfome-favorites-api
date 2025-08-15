-- Make email uniqueness apply only to active (not soft-deleted) clients
-- Compatible with PostgreSQL. Safe to run multiple times.

-- 1) Drop existing global unique constraint if present
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    WHERE t.relname = 'clients' AND c.contype = 'u' AND c.conname = 'clients_email_key'
  ) THEN
    ALTER TABLE clients DROP CONSTRAINT clients_email_key;
  END IF;
END$$;

-- 2) Create partial unique index on email for rows where deleted_at IS NULL
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'uniq_clients_email_active'
  ) THEN
    CREATE UNIQUE INDEX uniq_clients_email_active ON clients (email) WHERE deleted_at IS NULL;
  END IF;
END$$;
