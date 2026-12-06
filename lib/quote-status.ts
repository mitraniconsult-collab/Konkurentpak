export const quoteStatuses = ["NEW", "REVIEWING", "QUOTED", "ACCEPTED", "DECLINED"] as const;
export type QuoteStatusValue = typeof quoteStatuses[number];
export const isQuoteStatus = (value: unknown): value is QuoteStatusValue => typeof value === "string" && (quoteStatuses as readonly string[]).includes(value);
export function quoteStatusInput(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const data = input as Record<string, unknown>;
  if (typeof data.id !== "string" || !data.id || data.id.length > 100 || !isQuoteStatus(data.status)) return null;
  return { id: data.id, status: data.status };
}
