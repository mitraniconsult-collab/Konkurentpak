export const relatedLimit = 4;

export function parseRelatedIds(input: unknown, selfId: string): string[] | null {
  if (!Array.isArray(input) || input.length > relatedLimit ||
    input.some(id => typeof id !== "string" || !/^[a-zA-Z0-9-]{1,100}$/.test(id) || id === selfId) ||
    new Set(input).size !== input.length) return null;
  return input;
}

// Manual order comes first. Fill remaining places without duplicates or self-links.
export function combineRelated<T extends {id:string}>(selfId:string, manualIds:string[], manual:T[], sameCategory:T[], other:T[], limit=relatedLimit): T[] {
  const selected: T[] = [];
  const seen = new Set([selfId]);
  const byId = new Map(manual.map(p=>[p.id,p]));
  for (const product of [...manualIds.map(id=>byId.get(id)).filter((p):p is T=>!!p),...sameCategory,...other]) {
    if (!seen.has(product.id)) { seen.add(product.id); selected.push(product); }
    if (selected.length >= limit) break;
  }
  return selected;
}
