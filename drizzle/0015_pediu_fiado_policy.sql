CREATE TABLE "pediu_fiado_notices" (
	"id" serial PRIMARY KEY NOT NULL,
	"customerId" integer NOT NULL,
	"dueDate" varchar(10) NOT NULL,
	"kind" varchar(32) NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "pediu_fiado_notices_unique" UNIQUE("customerId","dueDate","kind")
);
--> statement-breakpoint
ALTER TABLE "pediu_fiado_notices" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "pediu_fiado_payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"storeId" integer NOT NULL,
	"customerId" integer NOT NULL,
	"userId" integer NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"status" varchar(32) DEFAULT 'pending' NOT NULL,
	"providerTransactionId" varchar(120),
	"externalReference" varchar(80) NOT NULL,
	"idempotencyKey" varchar(160) NOT NULL,
	"qrCode" text,
	"qrCodeBase64" text,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"paidAt" timestamp,
	CONSTRAINT "pediu_fiado_payments_provider_unique" UNIQUE("providerTransactionId"),
	CONSTRAINT "pediu_fiado_payments_idempotency_unique" UNIQUE("idempotencyKey")
);
--> statement-breakpoint
ALTER TABLE "pediu_fiado_payments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "pediu_customers" ADD COLUMN "dueDay" integer DEFAULT 10 NOT NULL;--> statement-breakpoint
ALTER TABLE "pediu_customers" ADD COLUMN "inviteCode" varchar(12);--> statement-breakpoint
ALTER TABLE "pediu_customers" ADD COLUMN "inviteExpiresAt" timestamp;--> statement-breakpoint
ALTER TABLE "pediu_customers" ADD COLUMN "acceptedAt" timestamp;--> statement-breakpoint
ALTER TABLE "pediu_store_ops" ADD COLUMN "fiadoLateFeePercent" numeric(4, 2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE "pediu_fiado_payments" ADD CONSTRAINT "pediu_fiado_payments_storeId_pediu_stores_id_fk" FOREIGN KEY ("storeId") REFERENCES "public"."pediu_stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pediu_fiado_payments" ADD CONSTRAINT "pediu_fiado_payments_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pediu_fiado_payments_customer_idx" ON "pediu_fiado_payments" USING btree ("customerId");--> statement-breakpoint
CREATE INDEX "pediu_fiado_payments_store_idx" ON "pediu_fiado_payments" USING btree ("storeId");--> statement-breakpoint
CREATE INDEX "pediu_fiado_payments_user_idx" ON "pediu_fiado_payments" USING btree ("userId");--> statement-breakpoint
ALTER TABLE "pediu_customers" ADD CONSTRAINT "pediu_customers_invite_code_unique" UNIQUE("inviteCode");