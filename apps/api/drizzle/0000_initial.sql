CREATE TYPE "public"."accent" AS ENUM('cordeau', 'sapin', 'brique', 'ardoise', 'chantier');--> statement-breakpoint
CREATE TYPE "public"."budget" AS ENUM('lt_2k', '2k_5k', '5k_10k', 'gt_10k', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."contact_preference" AS ENUM('phone', 'email', 'any');--> statement-breakpoint
CREATE TYPE "public"."photo_role" AS ENUM('before', 'after');--> statement-breakpoint
CREATE TYPE "public"."quote_status" AS ENUM('new', 'in_progress', 'quote_sent', 'won', 'lost');--> statement-breakpoint
CREATE TYPE "public"."timeframe" AS ENUM('asap', 'within_month', 'within_3_months', 'no_date');--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invitation" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"email" text NOT NULL,
	"role" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"inviter_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "member" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"user_id" text NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"created_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organization" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"logo" text,
	"created_at" timestamp NOT NULL,
	"metadata" text,
	"short_name" text NOT NULL,
	"trade" text NOT NULL,
	"city" text NOT NULL,
	"is_template" boolean DEFAULT false NOT NULL,
	"demo_instance_id" text,
	CONSTRAINT "organization_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"active_organization_id" text,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"title" text NOT NULL,
	"category" text NOT NULL,
	"city" text NOT NULL,
	"year" integer NOT NULL,
	"description" text NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_organization_id_key" UNIQUE("organization_id","id")
);
--> statement-breakpoint
CREATE TABLE "project_photo" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"project_id" text NOT NULL,
	"storage_key" text NOT NULL,
	"position" integer NOT NULL,
	"role" "photo_role",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_photo_storage_key_check" CHECK ("project_photo"."storage_key" IS NULL OR starts_with("project_photo"."storage_key", 'orgs/' || "project_photo"."organization_id" || '/'))
);
--> statement-breakpoint
CREATE TABLE "quote_request" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"reference" text NOT NULL,
	"service_id" text,
	"work_type" text NOT NULL,
	"description" text NOT NULL,
	"commune" text NOT NULL,
	"budget" "budget" NOT NULL,
	"timeframe" timeframe NOT NULL,
	"timeframe_depends" boolean DEFAULT false NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"contact_preference" "contact_preference" NOT NULL,
	"status" "quote_status" DEFAULT 'new' NOT NULL,
	"consent_at" timestamp with time zone NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quote_request_organization_id_key" UNIQUE("organization_id","id")
);
--> statement-breakpoint
CREATE TABLE "quote_request_note" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"quote_request_id" text NOT NULL,
	"author_id" text,
	"content" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quote_request_photo" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"quote_request_id" text NOT NULL,
	"storage_key" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"mime" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quote_request_photo_storage_key_check" CHECK ("quote_request_photo"."storage_key" IS NULL OR starts_with("quote_request_photo"."storage_key", 'orgs/' || "quote_request_photo"."organization_id" || '/'))
);
--> statement-breakpoint
CREATE TABLE "quote_request_status_history" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"quote_request_id" text NOT NULL,
	"previous_status" "quote_status",
	"new_status" "quote_status" NOT NULL,
	"author_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"bullets" text[] DEFAULT '{}'::text[] NOT NULL,
	"photo_key" text,
	"position" integer NOT NULL,
	"visible" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "service_organization_id_key" UNIQUE("organization_id","id"),
	CONSTRAINT "service_photo_key_check" CHECK ("service"."photo_key" IS NULL OR starts_with("service"."photo_key", 'orgs/' || "service"."organization_id" || '/'))
);
--> statement-breakpoint
CREATE TABLE "site_settings" (
	"organization_id" text PRIMARY KEY NOT NULL,
	"tagline" text NOT NULL,
	"description" text NOT NULL,
	"phone" text NOT NULL,
	"email" text NOT NULL,
	"address" text NOT NULL,
	"accent" "accent" DEFAULT 'cordeau' NOT NULL,
	"logo_key" text,
	"hero_photo_key" text,
	"service_area" jsonb DEFAULT '{"communes":[]}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_settings_logo_key_check" CHECK ("site_settings"."logo_key" IS NULL OR starts_with("site_settings"."logo_key", 'orgs/' || "site_settings"."organization_id" || '/')),
	CONSTRAINT "site_settings_hero_photo_key_check" CHECK ("site_settings"."hero_photo_key" IS NULL OR starts_with("site_settings"."hero_photo_key", 'orgs/' || "site_settings"."organization_id" || '/'))
);
--> statement-breakpoint
CREATE TABLE "demo_instance" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"user_id" text,
	"expires_at" timestamp with time zone NOT NULL,
	"left_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "demo_instance_key_unique" UNIQUE("key")
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_inviter_id_user_id_fk" FOREIGN KEY ("inviter_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project" ADD CONSTRAINT "project_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_photo" ADD CONSTRAINT "project_photo_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_photo" ADD CONSTRAINT "project_photo_project_fk" FOREIGN KEY ("organization_id","project_id") REFERENCES "public"."project"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_request" ADD CONSTRAINT "quote_request_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_request_note" ADD CONSTRAINT "quote_request_note_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_request_note" ADD CONSTRAINT "quote_request_note_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_request_note" ADD CONSTRAINT "quote_request_note_quote_request_fk" FOREIGN KEY ("organization_id","quote_request_id") REFERENCES "public"."quote_request"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_request_photo" ADD CONSTRAINT "quote_request_photo_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_request_photo" ADD CONSTRAINT "quote_request_photo_quote_request_fk" FOREIGN KEY ("organization_id","quote_request_id") REFERENCES "public"."quote_request"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_request_status_history" ADD CONSTRAINT "quote_request_status_history_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_request_status_history" ADD CONSTRAINT "quote_request_status_history_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_request_status_history" ADD CONSTRAINT "quote_request_status_history_quote_request_fk" FOREIGN KEY ("organization_id","quote_request_id") REFERENCES "public"."quote_request"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service" ADD CONSTRAINT "service_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demo_instance" ADD CONSTRAINT "demo_instance_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "invitation_organizationId_idx" ON "invitation" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "invitation_email_idx" ON "invitation" USING btree ("email");--> statement-breakpoint
CREATE INDEX "member_organizationId_idx" ON "member" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "member_userId_idx" ON "member" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "organization_demoInstanceId_idx" ON "organization" USING btree ("demo_instance_id");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "project_organization_created_idx" ON "project" USING btree ("organization_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "project_photo_organization_created_idx" ON "project_photo" USING btree ("organization_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "project_photo_project_idx" ON "project_photo" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "quote_request_organization_created_idx" ON "quote_request" USING btree ("organization_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "quote_request_organization_reference_idx" ON "quote_request" USING btree ("organization_id","reference");--> statement-breakpoint
CREATE INDEX "quote_request_service_idx" ON "quote_request" USING btree ("service_id");--> statement-breakpoint
CREATE INDEX "quote_request_note_organization_created_idx" ON "quote_request_note" USING btree ("organization_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "quote_request_note_request_idx" ON "quote_request_note" USING btree ("quote_request_id");--> statement-breakpoint
CREATE INDEX "quote_request_photo_organization_created_idx" ON "quote_request_photo" USING btree ("organization_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "quote_request_photo_request_idx" ON "quote_request_photo" USING btree ("quote_request_id");--> statement-breakpoint
CREATE INDEX "quote_request_status_history_organization_created_idx" ON "quote_request_status_history" USING btree ("organization_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "quote_request_status_history_request_idx" ON "quote_request_status_history" USING btree ("quote_request_id");--> statement-breakpoint
CREATE INDEX "service_organization_created_idx" ON "service" USING btree ("organization_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "demo_instance_user_idx" ON "demo_instance" USING btree ("user_id");--> statement-breakpoint
-- Written by hand, after the generated statements: Drizzle cannot express these keys.
-- A quote request keeps its organization when its service is deleted.
ALTER TABLE "quote_request" ADD CONSTRAINT "quote_request_service_fk" FOREIGN KEY ("organization_id","service_id") REFERENCES "public"."service"("organization_id","id") ON DELETE SET NULL ("service_id") ON UPDATE no action;--> statement-breakpoint
-- The organization table is generated by Better Auth, which cannot reference demo_instance.
ALTER TABLE "organization" ADD CONSTRAINT "organization_demo_instance_fk" FOREIGN KEY ("demo_instance_id") REFERENCES "public"."demo_instance"("id") ON DELETE cascade ON UPDATE no action;
