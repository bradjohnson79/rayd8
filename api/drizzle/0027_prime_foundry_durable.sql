ALTER TABLE prime_sigil_assets
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS generation_source text NOT NULL DEFAULT 'legacy_pilot',
  ADD COLUMN IF NOT EXISTS design jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS png_bytes bytea,
  ADD COLUMN IF NOT EXISTS codes_applied boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS codes_applied_at timestamptz,
  ADD COLUMN IF NOT EXISTS codes_applied_by text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

UPDATE prime_sigil_assets AS asset
SET review_status = 'approved',
    generation_source = 'legacy_pilot'
FROM prime_assumption_sigils AS sigil
WHERE asset.sigil_id = sigil.id
  AND sigil.published_version = asset.version
  AND asset.review_status = 'pending';

ALTER TABLE prime_sigil_jobs
  ADD COLUMN IF NOT EXISTS mode text;

ALTER TABLE prime_sigil_batches
  ADD COLUMN IF NOT EXISTS parent_job_id uuid,
  ADD COLUMN IF NOT EXISTS purpose text NOT NULL DEFAULT 'bulk',
  ADD COLUMN IF NOT EXISTS quality text NOT NULL DEFAULT 'low';

CREATE TABLE IF NOT EXISTS prime_foundry_runtime (
  id text PRIMARY KEY,
  daily_spend_limit_usd double precision,
  unit_cost_assumption_usd double precision,
  assumed_spend_usd double precision NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO prime_foundry_runtime (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;
