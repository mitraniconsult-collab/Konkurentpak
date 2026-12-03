// Return only allowlisted labels. Never log the exception message: Prisma may include credentials.
export function databaseDiagnostic(error: unknown): string {
  if (!error || typeof error !== "object") return "UNKNOWN";
  const e = error as { code?: unknown; errorCode?: unknown; name?: unknown; message?: unknown };
  const code = e.code ?? e.errorCode;
  if (typeof code === "string" && /^P\d{4}$/.test(code)) return code;
  const message = typeof e.message === "string" ? e.message : "";
  if (/authentication failed|password authentication|tenant or user not found/i.test(message)) return "AUTHENTICATION";
  if (/invalid.*(?:url|connection string)|must start with.*postgres|invalid port|invalid character.*(?:url|database)/i.test(message)) return "INVALID_URL";
  if (/can't reach database|connection refused|ENETUNREACH|ENOTFOUND|connect timeout|connection.*timed out/i.test(message)) return "UNREACHABLE";
  if (/TLS|SSL|certificate/i.test(message)) return "TLS";
  if (/prepared statement.*(?:exists|does not exist)/i.test(message)) return "POOLER";
  if (/query engine|shared librar|libssl|openssl/i.test(message)) return "ENGINE";
  if (e.name === "PrismaClientValidationError") return "QUERY_VALIDATION";
  if (e.name === "PrismaClientInitializationError") return "INITIALIZATION";
  return "UNKNOWN";
}
