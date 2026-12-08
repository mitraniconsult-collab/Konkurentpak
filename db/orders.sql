-- Shop orders: an order with its lines, numbered 1, 2, 3… Additive; run once before deploying order handling.
BEGIN;
CREATE TYPE public."OrderStatus" AS ENUM ('NEW', 'CONFIRMED', 'SHIPPED', 'COMPLETED', 'CANCELLED');
CREATE TYPE public."PaymentMethod" AS ENUM ('BANK_TRANSFER', 'CASH_ON_DELIVERY', 'CARD');
CREATE TYPE public."DeliveryMethod" AS ENUM ('ECONT_OFFICE', 'SPEEDY_OFFICE', 'ADDRESS', 'PICKUP');
CREATE TABLE public."Order" (
  id text PRIMARY KEY,
  number serial NOT NULL UNIQUE,
  "clientId" text NOT NULL UNIQUE,
  status public."OrderStatus" NOT NULL DEFAULT 'NEW',
  locale text NOT NULL DEFAULT 'bg',
  "customerName" text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  "companyName" text,
  "companyEik" text,
  "companyVat" text,
  "deliveryMethod" public."DeliveryMethod" NOT NULL,
  city text,
  address text,
  "paymentMethod" public."PaymentMethod" NOT NULL,
  "paidAt" timestamp(3),
  notes text,
  "subtotalCents" integer NOT NULL CHECK ("subtotalCents" > 0),
  "vatCents" integer NOT NULL CHECK ("vatCents" >= 0),
  "totalCents" integer NOT NULL CHECK ("totalCents" = "subtotalCents" + "vatCents"),
  currency text NOT NULL DEFAULT 'EUR',
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamp(3) NOT NULL
);
CREATE INDEX "Order_status_createdAt_idx" ON public."Order"(status, "createdAt");
CREATE INDEX "Order_email_idx" ON public."Order"(email);
CREATE TABLE public."OrderLine" (
  id text PRIMARY KEY,
  "orderId" text NOT NULL REFERENCES public."Order"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "productId" text NOT NULL,
  sku text NOT NULL,
  name text NOT NULL,
  "unitCents" integer NOT NULL CHECK ("unitCents" > 0),
  quantity integer NOT NULL CHECK (quantity > 0)
);
CREATE INDEX "OrderLine_orderId_idx" ON public."OrderLine"("orderId");
ALTER TABLE public."Order" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."OrderLine" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."Order", public."OrderLine" FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public."Order_number_seq" FROM PUBLIC, anon, authenticated;
COMMIT;
