-- Product photo gallery: up to 8 photos after the cover. Additive; run once before deploying the gallery.
BEGIN;
CREATE TABLE IF NOT EXISTS public."ProductImage" (
  id text PRIMARY KEY,
  "productId" text NOT NULL REFERENCES public."Product"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  position integer NOT NULL CHECK (position >= 0),
  data bytea NOT NULL CHECK (octet_length(data) BETWEEN 1 AND 524288),
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "ProductImage_productId_position_idx" ON public."ProductImage"("productId", position);
ALTER TABLE public."ProductImage" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."ProductImage" FROM PUBLIC, anon, authenticated;
COMMIT;
