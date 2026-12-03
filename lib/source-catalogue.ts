import ranges from "../data/source-catalogue.json";

// Imported ranges are examples made to order, not separately priced stock items.
// A positive price or stock set by staff takes precedence over the source snapshot.
export function sourceRange(product: {slug:string; sku:string; priceCents:number; stock:number}) {
  return ranges.find(range => range.slug === product.slug && range.sku === product.sku);
}
export function madeToOrder(product: {slug:string; sku:string; priceCents:number; stock:number}) {
  return !!sourceRange(product) && product.priceCents === 0 && product.stock === 0;
}
