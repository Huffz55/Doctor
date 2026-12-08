ALTER TABLE "appointment_requests" ADD COLUMN IF NOT EXISTS "phone_hash" text;
--> statement-breakpoint
ALTER TABLE "appointment_requests" ADD COLUMN IF NOT EXISTS "clinician_note_ciphertext" text;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appt_phone_hash_idx" ON "appointment_requests" USING btree ("phone_hash");
--> statement-breakpoint
UPDATE "appointment_requests"
SET "phone_hash" = "patient_phone_hmac"
WHERE "phone_hash" IS NULL AND "patient_phone_hmac" IS NOT NULL;
