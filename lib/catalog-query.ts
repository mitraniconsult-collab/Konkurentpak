import {materials,flutes,colours} from "./product-attributes.ts";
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
  const option=(key:string,values:readonly string[])=>{const value=params.get(key)||undefined;return value===undefined||values.includes(value)?value:null;};
  const material=option("material",materials),flute=option("flute",flutes),colour=option("colour",colours);
  const dimension=(key:string)=>params.get(key)?integer(key,1,10000):undefined;
  const lengthMm=dimension("lengthMm"),widthMm=dimension("widthMm"),heightMm=dimension("heightMm");
  if([material,flute,colour,lengthMm,widthMm,heightMm].some(v=>v===null))return null;
  const minPrice = price("minPrice"), maxPrice = price("maxPrice");
  const page = integer("page", 1, 1000), limit = integer("limit", 24, 48);
  const sort = params.get("sort") || "name";
  if (minPrice === null || maxPrice === null || (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) || !page || !limit || !["name", "price-asc", "price-desc"].includes(sort)) return null;
  return {
    q: (params.get("q") ?? "").trim().slice(0, 100),
    category: (params.get("category") ?? "").trim().slice(0, 100),
    material,flute,colour,lengthMm,widthMm,heightMm,
    minPrice, maxPrice, page, limit, sort: sort as "name" | "price-asc" | "price-desc",
    inStock: params.get("inStock") === "true"
  };
}
export type CatalogQuery = NonNullable<ReturnType<typeof parseCatalogQuery>>;
