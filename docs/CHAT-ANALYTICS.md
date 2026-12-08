# First-party chat and analytics

Domain connection and electronic payments remain deferred by the owner. This adds the two other functional requirements without new third-party accounts or subscriptions.

## Chat

- Public launcher on homepage, catalogue and content pages. Chat needs no cookie consent (changed 2026-12-08): the visitor starts it, and storing its private conversation key is strictly necessary for that requested service (ePrivacy Art. 5(3) exemption). The key is stored only after the first message is sent. The panel links to the privacy policy, and when the server cannot accept messages it shows the e-mail and phone instead. Staff pages do not load public engagement scripts. Apply `db/chat-without-consent.sql` (consentId becomes optional) before deploying this change.
- Visitors receive an unguessable 256-bit capability generated in their browser. The server stores its SHA-256 digest, never the clear key. A capability exposes only its own conversation; it is not a staff credential. Keys are sent in the Authorization header, not URLs.
- Text-only messages, maximum 2,000 characters, maximum 200 messages per conversation. No file uploads, email requirement or online-status promise. Network failures preserve the unsent text. A client message UUID and conversation capability make retries idempotent, including an unconfirmed first send.
- `/admin/chat` lists open/closed conversations and those awaiting a reply. Staff can read, reply and close. Replies/closure are audited. Inbox refreshes every 15 seconds and the open conversation every 10 seconds; visitor polling occurs only while its panel/tab is visible. These are near-live polling conversations, not push notifications; staff must monitor the panel. No customer emails are sent.
- Cookie consent choices no longer affect chat. Origin checks, rate limits, the private key, environment isolation and the 30-day expiry still apply. Conversation expiry is 30 days after its last message; expired conversations are inaccessible immediately and physically cleaned on a subsequent chat submission. A new conversation is possible after closure/expiry. The privacy and cookie policy texts should describe chat on this basis (pending legal approval).
- Fixed-window per-client limits: 5 new conversations, 30 sends and 180 reads per ten minutes. Origin and byte limits apply to writes. Only authorized staff can list conversations or send STAFF messages.

## Analytics

- Current server-recorded analytics consent is required before ingest; no analytics storage/request before opt-in. Withdrawal aborts pending requests and clears the browser session identifier.
- Events: pageview, coarse click cell, quote opened, server-confirmed quote success and chat opened. Public paths are allowlisted and contain no query string. Typed form/chat content, DOM text, email, referrer, requester IP, screen recordings and administrative pages are not analytics fields.
- Random tab-local analytics sessions restart after 30 minutes idle. Clicks are sampled to at most 30 per page, normalized into a 10×10 visible-viewport grid. This is an aggregate click distribution, not replay or an element-based heatmap.
- `/admin/analytics`: 7/30/90 days, pageviews, pseudonymous sessions, enquiry/chat actions, top pages, daily views in Sofia dates and click cells for a selected page. Ingest is limited to 120 events per client per ten minutes.
- Events older than 90 days are cleaned on the next ingest. Preview and production events, conversations, consent receipts, rate-limit keys and retention cleanup are partitioned by a server-controlled environment value; test data cannot appear in production dashboard results. Counts cover opted-in browser events, not all visitors, unique people, actual orders or independently verified conversions.

## Consent, privacy and access

Version 3 requests a fresh choice; version 2 cannot activate the new features. Optional processing waits for a successful server receipt. Necessary-only/default choices keep both services inactive. Existing choice expiry is 180 days; the server also checks receipt age and the latest record, including withdrawal. Marketing remains inactive.

Privacy/cookie review drafts are updated with actual storage/purposes/retention. The update uses a compare-and-set against the previous seed text to preserve any owner edits. They remain legal-review drafts. New tables have RLS enabled and grants revoked from anon/authenticated; only application routes access them. All staff endpoints verify server-managed roles.

36 automated tests cover input allowlists, consent gating/withdrawal, absence of PII/query-string analytics, safe message rendering, capability preservation and retries. Production build passes. Twenty live endpoint checks passed after deployment: missing/legacy consent rejection, private capability isolation, idempotent first send, analytics path/cell validation, staff endpoint denial and server-side withdrawal enforcement. A reply was inserted only into our synthetic QA thread to verify visitor delivery; authenticated staff sending was not exercised. Browser checks confirmed send acknowledgement, BG/EN persistence and withdrawal. Synthetic threads were marked CLOSED after verification. Results are in docs/evidence/chat-analytics-live-checks.json. Full authenticated staff inbox/dashboard acceptance still requires the owner's working staff session; no real customer conversations are answered during QA.
