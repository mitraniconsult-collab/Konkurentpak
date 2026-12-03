BEGIN;
ALTER TABLE public."Product" ADD COLUMN IF NOT EXISTS "coverImageKey" text;
CREATE TABLE IF NOT EXISTS public."ProductCover" (
  "productId" text PRIMARY KEY REFERENCES public."Product"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  data bytea NOT NULL CHECK (octet_length(data) BETWEEN 1 AND 524288)
);
ALTER TABLE public."ProductCover" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."ProductCover" FROM PUBLIC, anon, authenticated;
COMMIT;
