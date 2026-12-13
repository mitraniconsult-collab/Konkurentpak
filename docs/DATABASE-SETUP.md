# Database setup (not yet provisioned)

1. Provision a managed PostgreSQL database, preferably in an EU region near Vercel fra1.
2. Store DATABASE_URL in Vercel project environment variables (encrypted). Never commit credentials.
3. Locally: npm install && npx prisma validate && npx prisma generate.
4. With a controlled development database: npx prisma migrate dev --name init.
5. For production, use reviewed migrations and prisma migrate deploy during a controlled release.
6. Apply the SQL files in docs/migrations/ and db/, then **db/lock-public-api.sql last**. It locks every table away from Supabase's public Data API, whose key ships in the browser; the site itself only uses Prisma. Re-run it after any schema change. Check: with the publishable key, `GET https://<project>.supabase.co/rest/v1/QuoteRequest` must answer 401 (permission denied) for every table.
7. Seed categories/products only from customer-approved catalogue. All new products default to DRAFT.
8. Test quote creation, validation, error handling and access controls before enabling public submissions.

Staff authorization, durable form limits, origin checks, audit events and consent receipts are implemented. Transactional emails, backup/restore acceptance and the complete authenticated security review remain pending. See CMS-ATTRIBUTES-PRIVACY.md for current controls and verification limits. Live ordering is not enabled.
