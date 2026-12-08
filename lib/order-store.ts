import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { sendMail } from "./mail";
import { coverSrc } from "./product-media";
import { sourceRange } from "./source-catalogue";
import { siteOrigin } from "./catalog-seo";
import { maxTotalCents, orderEmail, orderTotals, type CartItem, type MailOrder, type OrderInput, type OrderMailKind } from "./orders";

type Db = Prisma.TransactionClient;
const productFields = { id: true, sku: true, slug: true, nameBg: true, nameEn: true, priceCents: true, stock: true, status: true, coverImageKey: true, updatedAt: true } as const;
export type CartLine = { productId: string; quantity: number; slug: string; sku: string; name: string; unitCents: number; stock: number; image: string | null; problem: null | "unavailable" | "stock" };

// Today's price and stock for each cart line. A line that can no longer be ordered is flagged and left out of the totals.
export async function priceCart(items: CartItem[], locale: "bg" | "en", db: Db = prisma) {
  const products = await db.product.findMany({ where: { id: { in: items.map(i => i.productId) } }, select: productFields });
  const lines: CartLine[] = items.map(({ productId, quantity }) => {
    const p = products.find(x => x.id === productId);
    if (!p) return { productId, quantity, slug: "", sku: "", name: "", unitCents: 0, stock: 0, image: null, problem: "unavailable" };
    const orderable = p.status === "ACTIVE" && p.priceCents > 0;
    return { productId, quantity, slug: p.slug, sku: p.sku, name: locale === "en" ? p.nameEn || p.nameBg : p.nameBg, unitCents: orderable ? p.priceCents : 0, stock: p.stock,
      image: coverSrc(p) || sourceRange(p)?.images[0].src || null, problem: !orderable ? "unavailable" : p.stock < quantity ? "stock" : null };
  });
  const totals = orderTotals(lines.filter(l => !l.problem));
  return { lines, ...totals, ready: lines.every(l => !l.problem) && totals.totalCents <= maxTotalCents };
}

export class OrderRefused extends Error { constructor(readonly status: number, readonly reason: "cart" | "price" | "total") { super(reason); } }
const withLines = { lines: { orderBy: { id: "asc" } } } as const satisfies Prisma.OrderInclude;
export type SavedOrder = Prisma.OrderGetPayload<{ include: typeof withLines }>;

// Saves the order and reserves its stock in one transaction. The browser's clientId makes a retried submit return the same order.
export async function placeOrder(input: OrderInput): Promise<{ order: SavedOrder; created: boolean }> {
  const replay = await prisma.order.findUnique({ where: { clientId: input.clientId }, include: withLines });
  if (replay) return { order: replay, created: false };
  try {
    const order = await prisma.$transaction(async tx => {
      const cart = await priceCart(input.items, input.locale, tx);
      if (!cart.lines.every(l => !l.problem)) throw new OrderRefused(409, "cart");
      if (cart.totalCents > maxTotalCents) throw new OrderRefused(400, "total");
      if (cart.totalCents !== input.expectedTotalCents) throw new OrderRefused(409, "price");
      for (const l of cart.lines) {
        // Only at the price the customer saw and only while enough is left; a change in between refuses the order instead of overselling.
        const taken = await tx.product.updateMany({ where: { id: l.productId, status: "ACTIVE", priceCents: l.unitCents, stock: { gte: l.quantity } }, data: { stock: { decrement: l.quantity } } });
        if (!taken.count) throw new OrderRefused(409, "cart");
      }
      const { items: _items, expectedTotalCents: _expected, ...customer } = input;
      return tx.order.create({ include: withLines, data: { ...customer, subtotalCents: cart.subtotalCents, vatCents: cart.vatCents, totalCents: cart.totalCents,
        lines: { create: cart.lines.map(l => ({ productId: l.productId, sku: l.sku, name: l.name, unitCents: l.unitCents, quantity: l.quantity })) } } });
    });
    return { order, created: true };
  } catch (error) {
    // Two identical submits at once: the second loses the unique clientId race and gets the first one's order.
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      const order = await prisma.order.findUnique({ where: { clientId: input.clientId }, include: withLines });
      if (order) return { order, created: false };
    }
    throw error;
  }
}

// The buyer's private page for this order; the token is random and only sent to the buyer.
export const statusPath = (o: { locale: string; accessToken: string }) => `/${o.locale === "en" ? "en" : "bg"}/order/${o.accessToken}`;
const mailOrder = (o: SavedOrder): MailOrder => ({ ...o, locale: o.locale === "en" ? "en" : "bg", statusUrl: siteOrigin() + statusPath(o) });
export async function sendOrderEmails(o: SavedOrder, kind: Exclude<OrderMailKind, "staff">) {
  await sendMail({ to: o.email, ...orderEmail(mailOrder(o), kind) });
  if (kind === "placed" && process.env.ORDER_NOTIFY_EMAIL) await sendMail({ to: process.env.ORDER_NOTIFY_EMAIL, ...orderEmail(mailOrder(o), "staff") });
}
