# Live catalogue and enquiries

## Available in the preview branch

- `/bg/products` and `/en/products`: server-rendered, database-backed product lists with search, category, material/flute/colour/exact-dimension, price and stock filters, sorting and pagination.
- `/bg/products/:slug` and `/en/products/:slug`: ACTIVE products only, localized metadata, language links, breadcrumbs, safe JSON-LD and related products.
- `/products` and `/products/:slug` redirect to the Bulgarian equivalents.
- Product enquiry links open the existing quote form on the homepage with the selected ACTIVE product's SKU/name. Enquiries require the customer's dimensions and quantity.
- `/admin/quotes`: staff-only enquiry management with search, status filter and status updates. Customer fields are not editable through the status API. No email is sent when a status changes.
- `/api/admin/quotes`: server authorization on every read/update; anonymous users are rejected.
- Preview indexing remains disabled. Enable `SITE_INDEXABLE=true` only on a production deployment after release acceptance.

## Data sources and current limits

The existing company website confirms four categories: slotted, die-cut, laminated and custom packaging. Those categories have been created without replacing existing records. Source: https://konkurentpack.com/ and its product category pages.

The owner approved https://konkurentpack.com/ as the catalogue source on 3 December 2026. Four made-to-order ranges with 59 locally stored photos are now active, with BG/EN descriptions. See `source-catalogue-import.md` for source provenance and limits. Source prices, dimensions and stock were not supplied; no sample prices or quantities are shown. Product covers can be uploaded by authorized staff.

The schema supports BG/EN names/descriptions, SKU, price, stock, category and up to four manually selected related products. Material, flute, colour and optional dimensions are editable and filterable. Unknown specifications remain empty; quantity pricing and an approved tax policy remain pending. A price of zero is displayed as price on request and does not create an Offer in structured data.

## Related products

- Product pages and `/api/products/:slug` use the same recommendation service.
- Manual selection appears first in staff-specified order, followed by the same category and then other active catalogue products. Maximum four; no duplicates or self-links.
- Draft, archived, deleted and missing selections never appear publicly. If only one active product exists, no empty recommendations block is shown.
- Staff edit recommendations in the product editor after saving the product. Search candidates by SKU/name, select up to four, reorder with arrows, save separately from the product details.
- `/api/admin/catalog/:id/related` requires staff authorization for GET and PUT. PUT validates IDs, existence and ACTIVE status; clearing the list restores automatic recommendations.
- Stored selections are an additive text-array column. Migration SQL is in `docs/migrations/add-related-products.sql`; existing records default to an empty selection. No RLS/access policy changes.

## Verification

- Storefront checked at 320, 360, 390, 768, 1024, approximately 1180, 1280, 1440 and 1920 px. No horizontal overflow observed after fixes.
- Product, cart, checkout and enquiry dialogs checked at 320 px; content stays inside each dialog. The mobile menu locks background scrolling.
- Styles compile locally with Tailwind 3.4.17; no runtime Tailwind CDN dependency remains.
- Automated tests cover navigation/search/filter behavior, enquiry delivery handling, query validation, category/status input and structured-data escaping.
- Production build and TypeScript checks pass.
- Authenticated product CRUD and enquiry status changes still require a staff session in the connected browser; password recovery was deferred by the user.


## Database connection behavior

For Supabase's shared transaction pooler on port 6543, the Prisma runtime adds `pgbouncer=true` and defaults to one client connection per warm instance. Explicit connection limits/timeouts and TLS options are preserved. Session/direct connection strings are unchanged. This corrects the prepared-statement errors observed during live catalogue QA without exposing or rewriting stored credentials.
