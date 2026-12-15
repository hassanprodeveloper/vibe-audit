CREATE TABLE "public"."notes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"body" text
);
--> statement-breakpoint
GRANT SELECT ON TABLE "public"."notes" TO anon;
