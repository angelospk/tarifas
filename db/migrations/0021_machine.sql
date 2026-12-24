CREATE TABLE "box" (
	"at" timestamp with time zone PRIMARY KEY NOT NULL,
	"cpu" real NOT NULL,
	"memory" integer NOT NULL,
	"swap" integer NOT NULL,
	"disk" integer NOT NULL
);
