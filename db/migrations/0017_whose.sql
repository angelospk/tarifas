CREATE TABLE "openings" (
	"at" timestamp with time zone NOT NULL,
	"player_id" uuid NOT NULL,
	"times" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "openings_at_player_id_pk" PRIMARY KEY("at","player_id")
);
--> statement-breakpoint
ALTER TABLE "radio_ads" ADD COLUMN "link" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "openings" ADD CONSTRAINT "openings_at_airings_at_fk" FOREIGN KEY ("at") REFERENCES "public"."airings"("at") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "openings" ADD CONSTRAINT "openings_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "openings_player" ON "openings" USING btree ("player_id");