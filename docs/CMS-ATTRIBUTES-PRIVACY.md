# CMS, product attributes, security and consent

Implemented in preview on 3 December 2026. Production/domain release is separate.

## Staff workflows

- `/admin`: product material (corrugated/cardboard/paper), flute (E/B/C/EC/BC), colour and optional dimensions in millimetres. Empty attributes remain unknown, not zero. Existing staff submissions that omit attributes preserve them. Source ranges only receive the supported material, corrugated board; no dimensions/flutes/colours are inferred from photos.
- `/admin/pages`: six editable BG/EN content pages, publication toggle, plain-text rendering. Home About content also reads the published CMS page. Draft pages are absent from public APIs/pages. Legal texts retain a preview warning until an administrator explicitly confirms company approval; an editor cannot bypass the warning. Every new legal edit requires renewed confirmation.
- `/admin/audit`: administrator-only last 100 staff actions. Product/create/update/archive, category, cover, related products, enquiry status, content and privacy operations are logged transactionally. Event data excludes passwords, tokens, enquiry text and customer email.
- `/admin/privacy`: administrator-only export/redaction of enquiry data by email after staff identity/retention checks. Redaction requires typing a confirmation and removes contact/free-text data; it is irreversible in the application. No customer data was redacted during implementation or QA. Cookie receipts are anonymous and cannot be located by email.

## Public catalogue

Validated shareable filters support category, material, flute, colour, exact length/width/height, prices and stock, with existing search/sort/pagination. Matching is exact for dimensions, 1–10,000 mm. Unknown values do not match a specified attribute. Product details display only supplied attributes. No model-specific specifications or prices have been fabricated.

## Consent and legal drafts

One `/consent.js` mechanism is shared by the homepage, catalogue and CMS pages; it is excluded from staff pages. It supports necessary, analytics, marketing and chat categories; all optional choices start off. Accept, reject, individual choices and withdrawal remain available from a permanent launcher. The same choice persists across page/language navigation. Version 2 choices expire after 180 days; version 1 and expired choices do not authorize optional purposes. Server receipts store a random consent ID, version, choices and server timestamp, without names/emails/IPs. Receipt failures do not override the local choice and retry on the next visit.

This version-2 implementation was superseded by the first-party chat/analytics update documented in CHAT-ANALYTICS.md. Version 3 requests a fresh choice and a successful server receipt before those first-party services run. External marketing remains inactive. A new provider requires updated disclosures and a bumped consent version. Fonts and images are self-hosted; Google font licenses are included. Home footer policy links now lead to real pages. Privacy/cookie/terms/delivery texts are review drafts in BG/EN, excluded from the sitemap until approved. About/contact are published normally.

Legal approval remains substantive: confirm company registration, lawful bases, data retention and deletion procedures, provider agreements/locations/transfers and sales/delivery terms. No legal approval has been inferred from the implementation request.

## Security controls and limits

- Public enquiry limit: five parsed submissions per client IP per ten-minute window; consent receipts: 30 per window. PostgreSQL counters persist across serverless instances, are incremented atomically and fail closed on storage errors. IPs are HMAC-transformed with a server-only secret (dedicated RATE_LIMIT_SECRET when set, otherwise DATABASE_URL); trusted Vercel proxy headers supply client IPs. Expired buckets cannot be reused; records older than their expiry plus a day are cleaned on subsequent requests.
- Quote/consent endpoints reject foreign Origin/cross-site requests. Streaming byte limits protect JSON parsing even without Content-Length. Staff authorization fails closed if the auth provider fails.
- New tables have RLS enabled and grants revoked from anon/authenticated; browser clients use protected application APIs. Existing policies/access are preserved.
- Strict script CSP: static homepage hashes; per-request nonces for Next-rendered public/staff pages. Object/frame restrictions, self-hosted fonts, HSTS, nosniff, referrer and permissions headers remain enabled. Styles allow inline declarations required by the existing design.
- All administrative mutations remain bearer-authorized with server-managed admin/editor roles. No production promotion, domain switch, auth credential change or subscription upgrade.

Supabase security review reports no critical finding and one warning: leaked-password protection is disabled. The organization is on Free; the provider requires Pro or higher for that optional feature. Final password recovery/MFA/authenticated staff UI checks remain pending the user's login. This is not a full penetration-test certificate, SSL Labs grade or proof that every endpoint is vulnerability-free. A complete authenticated ZAP/expanded scan and backup/restore acceptance remain release gates.

## Verification

31 automated tests and production build pass. Tests cover attributes/bounds, unknown-field preservation, origin rejection, streaming byte limits, legal approval roles, consent versions, rejection/withdrawal and cross-language preference UI. Public browser verification confirmed filters, stored choices across navigation, one-action withdrawal, BG/EN legal drafts, real footer links and CMS About content under CSP. The connected extension was unavailable; public checks used a separate cloud browser, without staff credentials. Authenticated CMS editing/redaction was not performed.

Live HTTP checks and limited SQLmap output are retained under `docs/evidence`. SQLmap tested only catalogue search parameter `q`, PostgreSQL boolean techniques, level/risk 1; it did not identify injection in that tested scope. No database enumeration or extraction was requested. TLS client checks negotiate 1.2/1.3 with the execution gateway (certificate issuer: OpenAI), so they are not an independent origin-server TLS assessment or SSL Labs grade.
