-- Fulfilment for shop orders: courier and tracking numbers, the time of each step, the cancel reason,
-- the buyer's private status link and team notes. Additive; run once after db/orders.sql.
BEGIN;
CREATE TYPE public."Carrier" AS ENUM ('ECONT', 'SPEEDY', 'BOXNOW', 'SAMEDAY', 'DHL', 'OWN', 'OTHER');
ALTER TABLE public."Order"
  ADD COLUMN "accessToken" text NOT NULL DEFAULT replace((gen_random_uuid())::text, '-'::text, ''::text),
  ADD COLUMN "confirmedAt" timestamp(3),
  ADD COLUMN "readyAt" timestamp(3),
  ADD COLUMN "shippedAt" timestamp(3),
  ADD COLUMN "completedAt" timestamp(3),
  ADD COLUMN "cancelledAt" timestamp(3),
  ADD COLUMN "cancelReason" text,
  ADD COLUMN carrier public."Carrier",
  ADD COLUMN "trackingNumbers" text[] DEFAULT ARRAY[]::text[],
  ADD COLUMN "trackingUrl" text;
CREATE UNIQUE INDEX "Order_accessToken_key" ON public."Order"("accessToken");
-- Orders already moved on before this change get their step times from their last update.
UPDATE public."Order" SET "confirmedAt" = "updatedAt" WHERE status IN ('CONFIRMED', 'SHIPPED', 'COMPLETED');
UPDATE public."Order" SET "shippedAt" = "updatedAt" WHERE status IN ('SHIPPED', 'COMPLETED');
UPDATE public."Order" SET "completedAt" = "updatedAt" WHERE status = 'COMPLETED';
UPDATE public."Order" SET "cancelledAt" = "updatedAt" WHERE status = 'CANCELLED';
CREATE TABLE public."OrderNote" (
  id text PRIMARY KEY,
  "orderId" text NOT NULL REFERENCES public."Order"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "actorId" text NOT NULL,
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "OrderNote_orderId_createdAt_idx" ON public."OrderNote"("orderId", "createdAt");
ALTER TABLE public."OrderNote" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."OrderNote" FROM PUBLIC, anon, authenticated;
COMMIT;
