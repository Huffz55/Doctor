CREATE TYPE "public"."attachment_angle" AS ENUM('overview', 'closeup');--> statement-breakpoint
CREATE TABLE "intake_attachments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"intake_submission_id" uuid NOT NULL,
	"payload_enc" text NOT NULL,
	"mime_type" text NOT NULL,
	"byte_size" integer NOT NULL,
	"angle_label" "attachment_angle" DEFAULT 'overview' NOT NULL,
	"retention_expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "intake_attachments_size_chk" CHECK ("intake_attachments"."byte_size" > 0 AND "intake_attachments"."byte_size" <= 3145728)
);
--> statement-breakpoint
ALTER TABLE "intake_attachments" ADD CONSTRAINT "intake_attachments_intake_submission_id_intake_submissions_id_fk" FOREIGN KEY ("intake_submission_id") REFERENCES "public"."intake_submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "intake_attachments_intake_idx" ON "intake_attachments" USING btree ("intake_submission_id","created_at");--> statement-breakpoint
CREATE INDEX "intake_attachments_retention_idx" ON "intake_attachments" USING btree ("retention_expires_at");