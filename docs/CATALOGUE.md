# Live catalogue and enquiries

## Available in the preview branch

- `/bg/products` and `/en/products`: server-rendered, database-backed product lists with search, category, price, stock, sorting and pagination.
- `/bg/products/:slug` and `/en/products/:slug`: ACTIVE products only, localized metadata, language links, breadcrumbs, safe JSON-LD and related products.
- `/products` and `/products/:slug` redirect to the Bulgarian equivalents.
- Product enquiry links open the existing quote form on the homepage with the selected ACTIVE product's SKU/name. Enquiries require the customer's dimensions and quantity.
- `/admin/quotes`: staff-only enquiry management with search, status filter and status updates. Customer fields are not editable through the status API. No email is sent when a status changes.
- `/api/admin/quotes`: server authorization on every read/update; anonymous users are rejected.
- Preview indexing remains disabled. Enable `SITE_INDEXABLE=true` only on a production deployment after release acceptance.

## Data sources and current limits

The existing company website confirms four categories: slotted, die-cut, laminated and custom packaging. Those categories have been created without replacing existing records. Source: https://konkurentpack.com/ and its product category pages.

The existing shop at https://konkurentpack.com/porachka/ currently lists no products. No suitable approved price list was found in the accessible Drive search. Real products, prices, stock and images remain pending an approved source. The homepage retains clearly marked demonstration products; the dedicated live catalogue does not substitute sample records when empty or unavailable.

Current product schema supports BG/EN names/descriptions, SKU, price, stock and category. Product-specific image uploads, structured material/dimension attributes, quantity pricing and an approved tax policy still need implementation/data. A price of zero is displayed as price on request and does not create a fabricated free-price Offer in structured data.

## Verification

- Storefront checked at 320, 360, 390, 768, 1024, approximately 1180, 1280, 1440 and 1920 px. No horizontal overflow observed after fixes.
- Product, cart, checkout and enquiry dialogs checked at 320 px; content stays inside each dialog. The mobile menu locks background scrolling.
- Styles compile locally with Tailwind 3.4.17; no runtime Tailwind CDN dependency remains.
- Automated tests cover navigation/search/filter behavior, enquiry delivery handling, query validation, category/status input and structured-data escaping.
- Production build and TypeScript checks pass.
- Authenticated product CRUD and enquiry status changes still require a staff session in the connected browser; password recovery was deferred by the user.


## Database connection behavior

For Supabase's shared transaction pooler on port 6543, the Prisma runtime adds `pgbouncer=true` and defaults to one client connection per warm instance. Explicit connection limits/timeouts and TLS options are preserved. Session/direct connection strings are unchanged. This corrects the prepared-statement errors observed during live catalogue QA without exposing or rewriting stored credentials.
