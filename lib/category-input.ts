export function categoryInput(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const data = input as Record<string, unknown>;
  if (typeof data.nameBg !== "string" || typeof data.slug !== "string") return null;
  const nameBg = data.nameBg.trim(), slug = data.slug.trim();
  if (!nameBg || nameBg.length > 250 || !/^[a-z0-9][a-z0-9-]{0,119}$/.test(slug)) return null;
  if (data.nameEn !== undefined && data.nameEn !== null && typeof data.nameEn !== "string") return null;
  const nameEn = typeof data.nameEn === "string" ? data.nameEn.trim() : "";
  if (nameEn.length > 250) return null;
  return { nameBg, nameEn: nameEn || null, slug };
}
