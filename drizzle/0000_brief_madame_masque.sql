CREATE TYPE "public"."ai_assessment_status" AS ENUM('queued', 'processing', 'completed', 'failed', 'skipped');--> statement-breakpoint
CREATE TYPE "public"."ai_provider" AS ENUM('gemini', 'groq', 'ollama', 'disabled');--> statement-breakpoint
CREATE TYPE "public"."appointment_status" AS ENUM('pending', 'confirmed', 'rescheduled', 'cancelled', 'completed', 'no_show');--> statement-breakpoint
CREATE TYPE "public"."condition_kind" AS ENUM('condition', 'procedure');--> statement-breakpoint
CREATE TYPE "public"."consultation_type" AS ENUM('in_clinic', 'regional', 'online');--> statement-breakpoint
CREATE TYPE "public"."credential_kind" AS ENUM('education', 'membership', 'congress', 'certificate');--> statement-breakpoint
CREATE TYPE "public"."intake_source" AS ENUM('post_booking', 'standalone');--> statement-breakpoint
CREATE TYPE "public"."location_kind" AS ENUM('primary_clinic', 'regional_clinic', 'online');--> statement-breakpoint
CREATE TYPE "public"."media_kind" AS ENUM('tv_interview', 'youtube', 'press');--> statement-breakpoint
CREATE TYPE "public"."time_window" AS ENUM('morning', 'midday', 'afternoon', 'any');--> statement-breakpoint
CREATE TABLE "ai_assessments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"intake_submission_id" uuid NOT NULL,
	"status" "ai_assessment_status" DEFAULT 'queued' NOT NULL,
	"provider" "ai_provider" NOT NULL,
	"model_name" text,
	"output_locale" text DEFAULT 'az' NOT NULL,
	"prompt_version" text NOT NULL,
	"brief_enc" text,
	"red_flag_count" smallint DEFAULT 0 NOT NULL,
	"error_code" text,
	"attempt_count" smallint DEFAULT 0 NOT NULL,
	"latency_ms" integer,
	"completed_at" timestamp with time zone,
	"retention_expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "appointment_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference_code" text NOT NULL,
	"consultation_type" "consultation_type" NOT NULL,
	"location_id" uuid NOT NULL,
	"specialty_id" uuid,
	"regional_visit_date_id" uuid,
	"preferred_date" date NOT NULL,
	"preferred_time_window" time_window NOT NULL,
	"patient_name_enc" text NOT NULL,
	"patient_phone_enc" text NOT NULL,
	"patient_phone_hmac" text NOT NULL,
	"patient_locale" text DEFAULT 'az' NOT NULL,
	"intake_link_token_hash" text,
	"intake_link_expires_at" timestamp with time zone,
	"status" "appointment_status" DEFAULT 'pending' NOT NULL,
	"slot_id" uuid,
	"confirmed_start_at" timestamp with time zone,
	"confirmed_end_at" timestamp with time zone,
	"practitioner_id" uuid,
	"retention_expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "articles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"specialty_id" uuid,
	"title" jsonb NOT NULL,
	"excerpt" jsonb NOT NULL,
	"body_markdown" jsonb NOT NULL,
	"cover_image_url" text,
	"reading_time_minutes" smallint DEFAULT 4 NOT NULL,
	"published_at" timestamp with time zone,
	"is_featured" boolean DEFAULT false NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	"seo_title" jsonb,
	"seo_description" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "before_after_cases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"specialty_id" uuid NOT NULL,
	"title" jsonb NOT NULL,
	"clinical_context" jsonb NOT NULL,
	"sessions_count" smallint,
	"before_image_url" text NOT NULL,
	"after_image_url" text NOT NULL,
	"patient_consent_documented" boolean DEFAULT false NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "before_after_consent_required_chk" CHECK (NOT "before_after_cases"."is_published" OR "before_after_cases"."patient_consent_documented" = true)
);
--> statement-breakpoint
CREATE TABLE "career_milestones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"year_start" smallint NOT NULL,
	"year_end" smallint,
	"role_title" jsonb NOT NULL,
	"organization" jsonb NOT NULL,
	"location" jsonb,
	"description" jsonb,
	"is_published" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conditions_procedures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"kind" "condition_kind" NOT NULL,
	"specialty_id" uuid NOT NULL,
	"category_key" text NOT NULL,
	"title" jsonb NOT NULL,
	"summary" jsonb NOT NULL,
	"search_keywords" jsonb DEFAULT '{"az":[]}'::jsonb NOT NULL,
	"is_featured" boolean DEFAULT false NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "credentials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"kind" "credential_kind" NOT NULL,
	"title" jsonb NOT NULL,
	"institution" jsonb NOT NULL,
	"country" text,
	"year" smallint NOT NULL,
	"image_url" text,
	"is_featured" boolean DEFAULT false NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "devices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"manufacturer" text,
	"category" jsonb NOT NULL,
	"summary" jsonb NOT NULL,
	"clinical_benefits" jsonb DEFAULT '{"az":[]}'::jsonb NOT NULL,
	"image_url" text,
	"is_published" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "general_faqs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"group_key" text NOT NULL,
	"question" jsonb NOT NULL,
	"answer" jsonb NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "intake_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"appointment_request_id" uuid,
	"source" "intake_source" NOT NULL,
	"specialty_slug" text NOT NULL,
	"schema_version" text NOT NULL,
	"submission_locale" text DEFAULT 'az' NOT NULL,
	"reference_code_provided" text,
	"patient_name_enc" text,
	"patient_phone_enc" text,
	"patient_phone_hmac" text,
	"answers_enc" text NOT NULL,
	"consent_version" text NOT NULL,
	"consent_accepted_at" timestamp with time zone NOT NULL,
	"consent_locale" text NOT NULL,
	"consent_ip_hmac" text NOT NULL,
	"retention_expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media_appearances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"kind" "media_kind" NOT NULL,
	"title" jsonb NOT NULL,
	"outlet_name" text NOT NULL,
	"summary" jsonb,
	"external_url" text NOT NULL,
	"embed_url" text,
	"thumbnail_url" text,
	"published_at" date NOT NULL,
	"is_featured" boolean DEFAULT false NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "patient_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text,
	"author_display_name" text NOT NULL,
	"specialty_id" uuid,
	"rating" smallint NOT NULL,
	"quote" jsonb NOT NULL,
	"source" text DEFAULT 'google' NOT NULL,
	"source_url" text,
	"reviewed_at" date NOT NULL,
	"is_verified" boolean DEFAULT true NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patient_reviews_rating_range_chk" CHECK ("patient_reviews"."rating" >= 1 AND "patient_reviews"."rating" <= 5)
);
--> statement-breakpoint
CREATE TABLE "practice_locations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"kind" "location_kind" NOT NULL,
	"name" jsonb NOT NULL,
	"city" jsonb NOT NULL,
	"address_line" jsonb NOT NULL,
	"district" jsonb,
	"postal_code" text,
	"phone" text NOT NULL,
	"whatsapp_phone" text,
	"map_embed_url" text,
	"map_directions_url" text,
	"recurring_weekdays" smallint[] DEFAULT '{}'::smallint[] NOT NULL,
	"hours_label" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limit_buckets" (
	"bucket_key" text PRIMARY KEY NOT NULL,
	"hit_count" integer DEFAULT 1 NOT NULL,
	"window_expires_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "regional_visit_dates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"location_id" uuid NOT NULL,
	"visit_date" date NOT NULL,
	"start_time" text DEFAULT '09:00' NOT NULL,
	"end_time" text DEFAULT '16:00' NOT NULL,
	"notes" jsonb,
	"is_open_for_requests" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "specialties" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" jsonb NOT NULL,
	"short_summary" jsonb NOT NULL,
	"body_markdown" jsonb NOT NULL,
	"preparation_notes" jsonb,
	"hero_image_url" text,
	"icon_key" text NOT NULL,
	"intake_schema_slug" text NOT NULL,
	"faqs" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"seo_title" jsonb,
	"seo_description" jsonb,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_assessments" ADD CONSTRAINT "ai_assessments_intake_submission_id_intake_submissions_id_fk" FOREIGN KEY ("intake_submission_id") REFERENCES "public"."intake_submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointment_requests" ADD CONSTRAINT "appointment_requests_location_id_practice_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."practice_locations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointment_requests" ADD CONSTRAINT "appointment_requests_specialty_id_specialties_id_fk" FOREIGN KEY ("specialty_id") REFERENCES "public"."specialties"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointment_requests" ADD CONSTRAINT "appointment_requests_regional_visit_date_id_regional_visit_dates_id_fk" FOREIGN KEY ("regional_visit_date_id") REFERENCES "public"."regional_visit_dates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "articles" ADD CONSTRAINT "articles_specialty_id_specialties_id_fk" FOREIGN KEY ("specialty_id") REFERENCES "public"."specialties"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "before_after_cases" ADD CONSTRAINT "before_after_cases_specialty_id_specialties_id_fk" FOREIGN KEY ("specialty_id") REFERENCES "public"."specialties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conditions_procedures" ADD CONSTRAINT "conditions_procedures_specialty_id_specialties_id_fk" FOREIGN KEY ("specialty_id") REFERENCES "public"."specialties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intake_submissions" ADD CONSTRAINT "intake_submissions_appointment_request_id_appointment_requests_id_fk" FOREIGN KEY ("appointment_request_id") REFERENCES "public"."appointment_requests"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_reviews" ADD CONSTRAINT "patient_reviews_specialty_id_specialties_id_fk" FOREIGN KEY ("specialty_id") REFERENCES "public"."specialties"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "regional_visit_dates" ADD CONSTRAINT "regional_visit_dates_location_id_practice_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."practice_locations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ai_assessment_intake_uidx" ON "ai_assessments" USING btree ("intake_submission_id");--> statement-breakpoint
CREATE INDEX "ai_assessment_status_idx" ON "ai_assessments" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "ai_assessment_retention_idx" ON "ai_assessments" USING btree ("retention_expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "appt_ref_uidx" ON "appointment_requests" USING btree ("reference_code");--> statement-breakpoint
CREATE UNIQUE INDEX "appt_intake_token_uidx" ON "appointment_requests" USING btree ("intake_link_token_hash");--> statement-breakpoint
CREATE INDEX "appt_status_date_idx" ON "appointment_requests" USING btree ("status","preferred_date");--> statement-breakpoint
CREATE INDEX "appt_phone_hmac_idx" ON "appointment_requests" USING btree ("patient_phone_hmac");--> statement-breakpoint
CREATE INDEX "appt_retention_idx" ON "appointment_requests" USING btree ("retention_expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "articles_slug_uidx" ON "articles" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "articles_published_featured_idx" ON "articles" USING btree ("is_published","is_featured","published_at");--> statement-breakpoint
CREATE UNIQUE INDEX "before_after_cases_slug_uidx" ON "before_after_cases" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "before_after_published_order_idx" ON "before_after_cases" USING btree ("is_published","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "career_milestones_slug_uidx" ON "career_milestones" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "career_milestones_order_idx" ON "career_milestones" USING btree ("is_published","sort_order","year_start");--> statement-breakpoint
CREATE UNIQUE INDEX "conditions_slug_uidx" ON "conditions_procedures" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "conditions_specialty_kind_idx" ON "conditions_procedures" USING btree ("specialty_id","kind","is_published");--> statement-breakpoint
CREATE UNIQUE INDEX "credentials_slug_uidx" ON "credentials" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "credentials_kind_year_idx" ON "credentials" USING btree ("is_published","kind","year");--> statement-breakpoint
CREATE UNIQUE INDEX "devices_slug_uidx" ON "devices" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "devices_published_order_idx" ON "devices" USING btree ("is_published","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "general_faqs_slug_uidx" ON "general_faqs" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "general_faqs_group_order_idx" ON "general_faqs" USING btree ("group_key","is_published","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "intake_appt_uidx" ON "intake_submissions" USING btree ("appointment_request_id");--> statement-breakpoint
CREATE INDEX "intake_phone_hmac_idx" ON "intake_submissions" USING btree ("patient_phone_hmac");--> statement-breakpoint
CREATE INDEX "intake_retention_idx" ON "intake_submissions" USING btree ("retention_expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "media_appearances_slug_uidx" ON "media_appearances" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "media_appearances_published_idx" ON "media_appearances" USING btree ("is_published","kind","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "patient_reviews_slug_uidx" ON "patient_reviews" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "patient_reviews_published_order_idx" ON "patient_reviews" USING btree ("is_published","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "practice_locations_slug_uidx" ON "practice_locations" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "practice_locations_active_idx" ON "practice_locations" USING btree ("is_active","kind","sort_order");--> statement-breakpoint
CREATE INDEX "rate_limit_expires_idx" ON "rate_limit_buckets" USING btree ("window_expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "regional_visit_loc_date_uidx" ON "regional_visit_dates" USING btree ("location_id","visit_date");--> statement-breakpoint
CREATE INDEX "regional_visit_upcoming_idx" ON "regional_visit_dates" USING btree ("visit_date","is_open_for_requests");--> statement-breakpoint
CREATE UNIQUE INDEX "specialties_slug_uidx" ON "specialties" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "specialties_published_order_idx" ON "specialties" USING btree ("is_published","sort_order");