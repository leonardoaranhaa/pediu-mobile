CREATE TABLE "pediu_review_reports" (
	"id" serial PRIMARY KEY NOT NULL,
	"reviewId" integer NOT NULL,
	"reporterId" integer NOT NULL,
	"reason" varchar(24) NOT NULL,
	"details" text,
	"status" varchar(16) DEFAULT 'open' NOT NULL,
	"resolvedBy" integer,
	"resolvedAt" timestamp,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "pediu_review_reports_review_reporter_unique" UNIQUE("reviewId","reporterId")
);
--> statement-breakpoint
ALTER TABLE "pediu_review_reports" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "pediu_order_reviews" ADD COLUMN "hiddenAt" timestamp;--> statement-breakpoint
ALTER TABLE "pediu_review_reports" ADD CONSTRAINT "pediu_review_reports_reviewId_pediu_order_reviews_id_fk" FOREIGN KEY ("reviewId") REFERENCES "public"."pediu_order_reviews"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pediu_review_reports" ADD CONSTRAINT "pediu_review_reports_reporterId_users_id_fk" FOREIGN KEY ("reporterId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pediu_review_reports_reporter_created_idx" ON "pediu_review_reports" USING btree ("reporterId","createdAt");--> statement-breakpoint
CREATE INDEX "pediu_review_reports_status_created_idx" ON "pediu_review_reports" USING btree ("status","createdAt");