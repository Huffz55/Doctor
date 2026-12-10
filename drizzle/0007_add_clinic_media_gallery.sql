CREATE TABLE IF NOT EXISTS "clinic_media_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "media_type" text NOT NULL,
  "category" text NOT NULL,
  "title_az" text NOT NULL,
  "title_ru" text DEFAULT '' NOT NULL,
  "title_en" text DEFAULT '' NOT NULL,
  "caption_az" text DEFAULT '' NOT NULL,
  "caption_ru" text DEFAULT '' NOT NULL,
  "caption_en" text DEFAULT '' NOT NULL,
  "media_asset_id" uuid REFERENCES "case_media_assets"("id") ON DELETE set null,
  "local_image_path" text,
  "video_url" text,
  "duration_label" text,
  "display_order" integer DEFAULT 0 NOT NULL,
  "is_published" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "clinic_media_items_type_chk" CHECK ("media_type" IN ('photo', 'video_reel')),
  CONSTRAINT "clinic_media_items_category_chk" CHECK ("category" IN ('doctor', 'hospital', 'procedure', 'education'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clinic_media_items_published_order_idx" ON "clinic_media_items" USING btree ("is_published", "media_type", "display_order", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clinic_media_items_asset_idx" ON "clinic_media_items" USING btree ("media_asset_id");
