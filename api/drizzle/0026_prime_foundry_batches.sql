ALTER TABLE prime_assumption_sigils
  ADD COLUMN IF NOT EXISTS concept_status text NOT NULL DEFAULT 'draft';

ALTER TABLE prime_sigil_assets
  ADD COLUMN IF NOT EXISTS png_storage_key text,
  ADD COLUMN IF NOT EXISTS webp_storage_key text,
  ADD COLUMN IF NOT EXISTS transparency_report jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS prime_sigil_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key text NOT NULL UNIQUE,
  quantity integer NOT NULL,
  mode text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  estimated_unit_usd numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS prime_sigil_batch_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES prime_sigil_batches (id),
  sigil_code text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  error text,
  version integer,
  transparency_ok boolean
);
