# Product covers
The initial catalogue stores a single lightweight cover per product in PostgreSQL over the existing server-only Prisma connection. No storage service key is needed. The browser has no direct table grants. Only ACTIVE product covers are publicly served; authenticated staff can also preview unpublished covers. Photos are re-encoded as WebP without source metadata, to at most 1600 px per dimension and 512 KiB per product.

- Apply the additive `db/product-cover.sql` before updating the relevant deployment. This does not publish products or modify existing catalogue content.
- Sign in as an editor/admin, create and save a draft product, reopen it and upload an approved cover. Confirm that its administration preview loads but the public image URL returns 404. Activate the test product and confirm the cover in the Bulgarian and English catalogue and detail pages; archive it and confirm the public image returns 404 again.
- Check upload refusal for oversized files and unsupported media, replacement and the mobile layout at 320px. An unsigned admin request must return 401. Remove or archive test content.
- If the project expands to galleries or higher-resolution originals, move the bytes to object storage rather than removing the size bound.

## Gallery (up to 8 more photos)
Each product can have the cover plus up to eight more photos, stored and served under the same rules: WebP re-encoded on upload, at most 1600 px and 512 KiB each, public only while the product is ACTIVE, staff preview through the admin API with a staff token. Staff upload several at once, reorder them, promote any photo to the cover (the two swap) and delete them; removing the cover promotes the next photo. The product page shows a thumbnail gallery that needs no JavaScript.

- Apply the additive `db/product-images.sql` once in the Supabase SQL editor before relying on the gallery. Until then the shop works as before and the admin says the gallery is not enabled.
- Storage stays in PostgreSQL because the catalogue is small (about 100 KB per photo, nine at most per product). Move the bytes to object storage before the catalogue grows past roughly 200 products or if original-resolution files are needed.
