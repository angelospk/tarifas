ALTER TABLE "talks" ADD COLUMN "role" real;--> statement-breakpoint
ALTER TABLE "talks" ADD COLUMN "thanks" text;--> statement-breakpoint
ALTER TABLE "talks" ADD COLUMN "amiss" boolean DEFAULT false NOT NULL;