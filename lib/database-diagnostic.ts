// Return only allowlisted labels. Never log the exception message: Prisma may include credentials.
export function databaseDiagnostic(error: unknown): string {
  if (!error || typeof error !== "object") return "UNKNOWN";
  const e = error as { code?: unknown; errorCode?: unknown; name?: unknown; message?: unknown };
  const code = e.code ?? e.errorCode;
  if (typeof code === "string" && /^P\d{4}$/.test(code)) return code;
  const message = typeof e.message === "string" ? e.message : "";
  if (/tenant or user not found/i.test(message)) return "TENANT_OR_USER";
  if (/authentication failed|password authentication/i.test(message)) return "AUTHENTICATION";
  if (/invalid.*(?:url|connection string)|must start with.*postgres|invalid port|invalid character.*(?:url|database)/i.test(message)) return "INVALID_URL";
  if (/can't reach database|connection refused|ENETUNREACH|ENOTFOUND|connect timeout|connection.*timed out/i.test(message)) return "UNREACHABLE";
  if (/TLS|SSL|certificate/i.test(message)) return "TLS";
  if (/prepared statement.*(?:exists|does not exist)/i.test(message)) return "POOLER";
  if (/query engine|shared librar|libssl|openssl/i.test(message)) return "ENGINE";
  if (e.name === "PrismaClientValidationError") return "QUERY_VALIDATION";
  if (e.name === "PrismaClientInitializationError") return "INITIALIZATION";
  return "UNKNOWN";
}

// Inspect only structure. Return no hostnames, usernames, passwords or URL fragments.
export function databaseConnectionDiagnostic(value: string | undefined, supabaseUrl?: string): string {
  if (!value) return "MISSING_URL";
  if (/\[YOUR[-_ ]?PASSWORD\]|YOUR_PASSWORD|YOUR-PASSWORD/i.test(value)) return "PLACEHOLDER_PASSWORD";
  let url: URL;
  try { url = new URL(value); } catch { return "INVALID_URL"; }
  if (!["postgres:", "postgresql:"].includes(url.protocol)) return "INVALID_URL";
  if (url.hash) return "URL_FRAGMENT";
  if (!url.password) return "MISSING_PASSWORD";
  if (!url.hostname || !url.username) return "INCOMPLETE_URL";
  if (supabaseUrl) {
    try {
      const project = new URL(supabaseUrl).hostname.split('.')[0];
      if (url.hostname.endsWith('.pooler.supabase.com') && url.username !== `postgres.${project}`) return "POOLER_USERNAME";
      if (url.hostname.startsWith('db.') && url.hostname.endsWith('.supabase.co') && url.hostname !== `db.${project}.supabase.co`) return "WRONG_PROJECT";
    } catch { /* Auth URL errors are handled by the auth configuration. */ }
  }
  return "STRUCTURE_OK";
}
