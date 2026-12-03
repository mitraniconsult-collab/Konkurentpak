-- Apply first to the preview database. This additive change does not alter existing rows.
ALTER TABLE public."Product" ADD COLUMN IF NOT EXISTS "coverImageKey" text;
