CREATE TABLE "talks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"licence" integer NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"secs" real NOT NULL,
	"text" text DEFAULT '' NOT NULL,
	"strike" text,
	"why" text DEFAULT '' NOT NULL,
	"counts" boolean DEFAULT true NOT NULL,
	"trouble" text
);
--> statement-breakpoint
ALTER TABLE "talks" ADD CONSTRAINT "talks_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "talks_at" ON "talks" USING btree ("at");--> statement-breakpoint
CREATE INDEX "talks_player" ON "talks" USING btree ("player_id","at");