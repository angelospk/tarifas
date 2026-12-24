CREATE TABLE "shares" (
	"code" text PRIMARY KEY NOT NULL,
	"ride_id" uuid NOT NULL,
	"line" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"opened" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "shares_ride_id_unique" UNIQUE("ride_id")
);
--> statement-breakpoint
ALTER TABLE "shares" ADD CONSTRAINT "shares_ride_id_rides_id_fk" FOREIGN KEY ("ride_id") REFERENCES "public"."rides"("id") ON DELETE cascade ON UPDATE no action;