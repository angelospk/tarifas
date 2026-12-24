ALTER TABLE "passes" ADD COLUMN "mine" text;--> statement-breakpoint
ALTER TABLE "passes" ADD CONSTRAINT "passes_mine_unique" UNIQUE("mine");