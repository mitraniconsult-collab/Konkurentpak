export function parseCatalogQuery(params: URLSearchParams) {
  const price = (key: string) => {
    const value = params.get(key);
    if (value === null || value === "") return undefined;
    if (!/^\d+(?:\.\d{1,2})?$/.test(value)) return null;
    const number = Math.round(Number(value) * 100);
    return Number.isSafeInteger(number) && number <= 100000000 ? number : null;
  };
  const integer = (key: string, fallback: number, max: number) => {
    const value = params.get(key);
    if (value === null || value === "") return fallback;
    if (!/^\d+$/.test(value)) return null;
    const number = Number(value);
    return Number.isSafeInteger(number) && number > 0 && number <= max ? number : null;
  };
  const minPrice = price("minPrice"), maxPrice = price("maxPrice");
  const page = integer("page", 1, 1000), limit = integer("limit", 24, 48);
  const sort = params.get("sort") || "name";
  if (minPrice === null || maxPrice === null || (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) || !page || !limit || !["name", "price-asc", "price-desc"].includes(sort)) return null;
  return {
    q: (params.get("q") ?? "").trim().slice(0, 100),
    category: (params.get("category") ?? "").trim().slice(0, 100),
    minPrice, maxPrice, page, limit, sort: sort as "name" | "price-asc" | "price-desc",
    inStock: params.get("inStock") === "true"
  };
}
export type CatalogQuery = NonNullable<ReturnType<typeof parseCatalogQuery>>;
