CREATE TABLE "airings" (
	"at" timestamp with time zone PRIMARY KEY NOT NULL,
	"ad_id" text NOT NULL,
	"by_hand" boolean DEFAULT false NOT NULL,
	"radios" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hearings" (
	"at" timestamp with time zone NOT NULL,
	"player_id" uuid NOT NULL,
	CONSTRAINT "hearings_at_player_id_pk" PRIMARY KEY("at","player_id")
);
--> statement-breakpoint
CREATE TABLE "radio_ads" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"playing" boolean DEFAULT false NOT NULL,
	"every" integer NOT NULL,
	"secs" real NOT NULL,
	"gain" real DEFAULT 1 NOT NULL,
	"hash" text NOT NULL,
	"sound" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "airings" ADD CONSTRAINT "airings_ad_id_radio_ads_id_fk" FOREIGN KEY ("ad_id") REFERENCES "public"."radio_ads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hearings" ADD CONSTRAINT "hearings_at_airings_at_fk" FOREIGN KEY ("at") REFERENCES "public"."airings"("at") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hearings" ADD CONSTRAINT "hearings_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "airings_ad" ON "airings" USING btree ("ad_id");--> statement-breakpoint
CREATE INDEX "hearings_player" ON "hearings" USING btree ("player_id");--> statement-breakpoint
CREATE INDEX "radio_ads_hash" ON "radio_ads" USING btree ("hash");