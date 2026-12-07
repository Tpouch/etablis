ALTER TABLE "demo_instance" ADD COLUMN "last_seen_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "demo_instance" ADD COLUMN "organizations" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "demo_instance" ADD COLUMN "purged_at" timestamp with time zone;