CREATE TABLE "spoken" (
	"id" text PRIMARY KEY NOT NULL,
	"secs" real NOT NULL,
	"sound" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
