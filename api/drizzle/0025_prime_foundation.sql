CREATE TABLE IF NOT EXISTS "prime_assumption_sigils" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "public_code" text NOT NULL,
  "name" text NOT NULL,
  "domain" text NOT NULL,
  "category" text NOT NULL,
  "description" text DEFAULT '' NOT NULL,
  "assumption_statement" text DEFAULT '' NOT NULL,
  "primary_keywords" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "secondary_keywords" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "semantic_tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "synonyms" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "related_codes" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "design_spec" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "status" text DEFAULT 'draft' NOT NULL,
  "published_version" integer,
  "embedding" jsonb,
  "provenance" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "prime_assumption_sigils_public_code_unique" UNIQUE("public_code")
);

CREATE UNIQUE INDEX IF NOT EXISTS "prime_assumption_sigils_public_code_idx" ON "prime_assumption_sigils" ("public_code");
CREATE INDEX IF NOT EXISTS "prime_assumption_sigils_domain_idx" ON "prime_assumption_sigils" ("domain");
CREATE INDEX IF NOT EXISTS "prime_assumption_sigils_status_idx" ON "prime_assumption_sigils" ("status");

CREATE TABLE IF NOT EXISTS "prime_sigil_assets" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "sigil_id" uuid NOT NULL,
  "version" integer NOT NULL,
  "svg_hash" text NOT NULL,
  "svg_text" text NOT NULL,
  "storage_key" text,
  "width" integer DEFAULT 1024 NOT NULL,
  "height" integer DEFAULT 1024 NOT NULL,
  "metrics" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "prime_sigil_assets_sigil_id_prime_assumption_sigils_id_fk" FOREIGN KEY ("sigil_id") REFERENCES "prime_assumption_sigils"("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "prime_sigil_assets_sigil_version_idx" ON "prime_sigil_assets" ("sigil_id", "version");

CREATE TABLE IF NOT EXISTS "prime_sigil_jobs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "idempotency_key" text NOT NULL,
  "sigil_code" text NOT NULL,
  "operation" text NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "attempts" integer DEFAULT 0 NOT NULL,
  "last_error" text,
  "usage" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "prime_sigil_jobs_idempotency_key_unique" UNIQUE("idempotency_key")
);

CREATE INDEX IF NOT EXISTS "prime_sigil_jobs_status_idx" ON "prime_sigil_jobs" ("status");

CREATE TABLE IF NOT EXISTS "prime_sigil_presets" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "public_code" text NOT NULL,
  "name" text NOT NULL,
  "description" text DEFAULT '' NOT NULL,
  "keywords" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "sigil_codes" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "status" text DEFAULT 'draft' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "prime_sigil_presets_public_code_unique" UNIQUE("public_code")
);

CREATE TABLE IF NOT EXISTS "prime_sigil_audit_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "actor_id" text,
  "sigil_code" text,
  "action" text NOT NULL,
  "detail" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "prime_sigil_audit_events_sigil_code_idx" ON "prime_sigil_audit_events" ("sigil_code");

CREATE TABLE IF NOT EXISTS "prime_session_prescriptions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL,
  "name" text NOT NULL,
  "prescription" jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "prime_session_prescriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id")
);

CREATE INDEX IF NOT EXISTS "prime_session_prescriptions_user_idx" ON "prime_session_prescriptions" ("user_id");

CREATE TABLE IF NOT EXISTS "prime_user_faces" (
  "user_id" text PRIMARY KEY NOT NULL,
  "avatar" text NOT NULL,
  "storage_key" text NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "prime_user_faces_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id")
);
