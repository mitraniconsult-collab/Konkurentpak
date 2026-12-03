export const coverMaxBytes = 2 * 1024 * 1024;
export const coverStoredMaxBytes = 512 * 1024;
export const coverTypes = ["image/jpeg", "image/png", "image/webp"] as const;

export function validCoverId(value: string) {
  return /^[a-z0-9]{1,60}$/i.test(value);
}

export function sniffCover(bytes: Uint8Array): typeof coverTypes[number] | null {
  const match = (offset: number, sig: number[]) => sig.every((value, i) => bytes[offset+i] === value);
  if (bytes.length < 24) return null;
  if (match(0,[255,216,255])) return "image/jpeg";
  if (match(0,[137,80,78,71,13,10,26,10]) && match(12,[73,72,68,82])) return "image/png";
  if (match(0,[82,73,70,70]) && match(8,[87,69,66,80])) return "image/webp";
  return null;
}

export function coverSrc(product: { id: string; updatedAt: Date | string; coverImageKey?: string | null }) {
  if (!product.coverImageKey) return null;
  return `/api/product-images/${product.id}?v=${new Date(product.updatedAt).getTime()}`;
}
