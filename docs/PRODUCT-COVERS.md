# Product covers
In the preview database, apply the additive statement in `db/product-cover.sql` before deploying this revision. Do not promote the application before the production database has the additive column as well.

1. In Supabase Storage create **product-covers**, a private bucket. Set a 2 MiB limit and allow only JPG, PNG and WebP. Do not add browser write/read policies.
2. Set `SUPABASE_PRODUCT_MEDIA_KEY` as a sensitive, server-only variable for the intended Vercel environment using its Supabase secret. It must not be a publishable key and must never carry the `NEXT_PUBLIC_` prefix or be committed.
3. Deploy to Preview. Sign in as an editor/admin, create and save a draft product, reopen it and upload an approved cover. Confirm that its administration preview loads but the public image URL returns 404. Activate the test product and confirm the cover in the Bulgarian and English catalogue and detail pages; archive it and confirm the public image returns 404 again.
4. Check upload refusal for oversized files and unsupported media, replacement and the mobile layout at 320px. An unsigned admin request must return 401. Remove or archive test content.
