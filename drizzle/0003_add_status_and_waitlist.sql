ALTER TABLE "appointment_requests" ADD COLUMN "patient_request_type" text;
--> statement-breakpoint
ALTER TABLE "appointment_requests" ADD COLUMN "patient_requested_date" date;
--> statement-breakpoint
ALTER TABLE "appointment_requests" ADD COLUMN "patient_request_note_ciphertext" text;
--> statement-breakpoint
ALTER TABLE "appointment_requests" ADD CONSTRAINT "appt_patient_request_type_chk" CHECK ("appointment_requests"."patient_request_type" IS NULL OR "appointment_requests"."patient_request_type" IN ('reschedule', 'cancel'));
--> statement-breakpoint
CREATE TABLE "regional_waitlist" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"city" text NOT NULL,
	"full_name_ciphertext" text NOT NULL,
	"phone_ciphertext" text NOT NULL,
	"specialty_slug" text,
	"status" text DEFAULT 'waiting' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "regional_waitlist_status_chk" CHECK ("regional_waitlist"."status" IN ('waiting', 'notified', 'booked'))
);
--> statement-breakpoint
CREATE INDEX "regional_waitlist_city_status_idx" ON "regional_waitlist" USING btree ("city","status","created_at");
