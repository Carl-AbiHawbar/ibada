-- Client request (2026-12-09): the free-delivery form moved into checkout. Each order keeps the customer's answers.
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "pests" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "marketing_opt_in" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Free delivery for everyone. A fee can still be set again in the admin's Settings.
UPDATE "settings" SET "delivery_fee_cents" = 0;--> statement-breakpoint
-- Nobody signs up for free delivery any more: drop "when you sign up" from the stock announcement only.
UPDATE "settings"
SET "announcement_en" = replace("announcement_en", 'Free delivery when you sign up', 'Free delivery'),
    "announcement_ar" = replace("announcement_ar", 'توصيل مجاني عند التسجيل', 'توصيل مجاني')
WHERE "announcement_en" LIKE '%Free delivery when you sign up%' OR "announcement_ar" LIKE '%توصيل مجاني عند التسجيل%';
