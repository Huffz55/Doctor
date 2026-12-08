ALTER TYPE "public"."attachment_angle" ADD VALUE IF NOT EXISTS 'document';
--> statement-breakpoint
ALTER TABLE "intake_attachments" DROP CONSTRAINT IF EXISTS "intake_attachments_size_chk";
--> statement-breakpoint
ALTER TABLE "intake_attachments" ADD CONSTRAINT "intake_attachments_size_chk" CHECK ("intake_attachments"."byte_size" > 0 AND "intake_attachments"."byte_size" <= 5242880);
--> statement-breakpoint
ALTER TABLE "appointment_requests" ADD COLUMN IF NOT EXISTS "patient_confirmed_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "appointment_requests" ADD COLUMN IF NOT EXISTS "follow_up_date" text;
--> statement-breakpoint
ALTER TABLE "appointment_requests" ADD COLUMN IF NOT EXISTS "follow_up_reason" text;
--> statement-breakpoint
ALTER TABLE "appointment_requests" ADD COLUMN IF NOT EXISTS "follow_up_status" text;
--> statement-breakpoint
ALTER TABLE "appointment_requests" DROP CONSTRAINT IF EXISTS "appt_follow_up_status_chk";
--> statement-breakpoint
ALTER TABLE "appointment_requests" ADD CONSTRAINT "appt_follow_up_status_chk" CHECK ("follow_up_status" IS NULL OR "follow_up_status" IN ('pending', 'contacted', 'booked'));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appt_follow_up_idx" ON "appointment_requests" USING btree ("follow_up_status", "follow_up_date");
