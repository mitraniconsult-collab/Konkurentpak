// Supabase's shared transaction pooler does not support named prepared statements.
// Configure Prisma at runtime so credentials can stay in Vercel's sensitive variable.
export function prismaDatabaseUrl(value: string | undefined) {
  if (!value) return value;
  try {
    const url = new URL(value);
    if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname.endsWith(".pooler.supabase.com") || url.port !== "6543") return value;
    url.searchParams.set("pgbouncer", "true");
    if (!url.searchParams.has("connection_limit")) url.searchParams.set("connection_limit", "1");
    if (!url.searchParams.has("connect_timeout")) url.searchParams.set("connect_timeout", "10");
    return url.toString();
  } catch { return value; }
}
