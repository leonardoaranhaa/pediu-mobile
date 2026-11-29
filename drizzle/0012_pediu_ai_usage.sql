CREATE TABLE "pediu_ai_usage" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" integer,
	"storeId" integer,
	"feature" varchar(32) NOT NULL,
	"model" varchar(80) NOT NULL,
	"inputTokens" integer DEFAULT 0 NOT NULL,
	"cachedTokens" integer DEFAULT 0 NOT NULL,
	"outputTokens" integer DEFAULT 0 NOT NULL,
	"reasoningTokens" integer DEFAULT 0 NOT NULL,
	"images" integer DEFAULT 0 NOT NULL,
	"audioSeconds" numeric(10, 2),
	"costUsd" numeric(12, 6),
	"costBrl" numeric(12, 4),
	"requestId" varchar(128),
	"createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "pediu_ai_usage" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "pediu_ai_usage" ADD CONSTRAINT "pediu_ai_usage_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pediu_ai_usage" ADD CONSTRAINT "pediu_ai_usage_storeId_pediu_stores_id_fk" FOREIGN KEY ("storeId") REFERENCES "public"."pediu_stores"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pediu_ai_usage_created_idx" ON "pediu_ai_usage" USING btree ("createdAt");--> statement-breakpoint
CREATE INDEX "pediu_ai_usage_store_created_idx" ON "pediu_ai_usage" USING btree ("storeId","createdAt");--> statement-breakpoint
CREATE INDEX "pediu_ai_usage_user_created_idx" ON "pediu_ai_usage" USING btree ("userId","createdAt");