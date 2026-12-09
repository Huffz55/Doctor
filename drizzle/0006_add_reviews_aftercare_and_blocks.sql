ALTER TABLE "patient_reviews" ALTER COLUMN "source" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "patient_reviews" ALTER COLUMN "source" SET DEFAULT 'clinician';
--> statement-breakpoint
ALTER TABLE "patient_reviews" ADD COLUMN IF NOT EXISTS "is_verified_visit" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "review_invites" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "appointment_id" uuid NOT NULL REFERENCES "appointment_requests"("id") ON DELETE cascade,
  "token_hash" text NOT NULL,
  "specialty_label" text,
  "expires_at" timestamp with time zone NOT NULL,
  "used_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "review_invites_token_hash_uidx" ON "review_invites" USING btree ("token_hash");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "review_invites_appointment_idx" ON "review_invites" USING btree ("appointment_id", "created_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "aftercare_sheets" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "appointment_id" uuid NOT NULL REFERENCES "appointment_requests"("id") ON DELETE cascade,
  "template_key" text NOT NULL,
  "title" text NOT NULL,
  "instructions_ciphertext" text NOT NULL,
  "share_token_hash" text NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "aftercare_sheets_share_token_hash_uidx" ON "aftercare_sheets" USING btree ("share_token_hash");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "aftercare_sheets_appointment_idx" ON "aftercare_sheets" USING btree ("appointment_id", "created_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "blocked_dates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "date" date NOT NULL,
  "scope" text DEFAULT 'all' NOT NULL,
  "reason" text DEFAULT '' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "blocked_dates_scope_chk" CHECK ("scope" IN ('all', 'baku', 'regional'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "blocked_dates_date_uidx" ON "blocked_dates" USING btree ("date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "blocked_dates_scope_date_idx" ON "blocked_dates" USING btree ("scope", "date");
