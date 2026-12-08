import { after, NextResponse } from "next/server";
import { boundedJson } from "../../../lib/request-body";
import { allowedOrigin, limitRequest } from "../../../lib/security";
import { databaseDiagnostic } from "../../../lib/database-diagnostic";
import { orderInput } from "../../../lib/orders";
import { mailConfigured } from "../../../lib/mail";
import { OrderRefused, placeOrder, priceCart, sendOrderEmails, statusPath, type SavedOrder } from "../../../lib/order-store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const reply = (error: string, status: number, extra: object = {}) => NextResponse.json({ error, ...extra }, { status, headers });
// What the customer sees on the confirmation screen; staff-only fields stay out.
const receipt = (o: SavedOrder) => ({ number: o.number, email: o.email, statusPath: statusPath(o), deliveryMethod: o.deliveryMethod, paymentMethod: o.paymentMethod, subtotalCents: o.subtotalCents, vatCents: o.vatCents, totalCents: o.totalCents,
  lines: o.lines.map(l => ({ sku: l.sku, name: l.name, unitCents: l.unitCents, quantity: l.quantity })) });

export async function POST(request: Request) {
  if (!allowedOrigin(request)) return reply("Поръчката трябва да бъде изпратена от сайта.", 403);
  if (!process.env.DATABASE_URL) return reply("Онлайн поръчките още не са активирани.", 503);
  let raw: Record<string, unknown>;
  try { raw = await boundedJson(request, 20000) as Record<string, unknown>; if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Error(); } catch { return reply("Невалидни данни.", 400); }
  if (typeof raw.website === "string" && raw.website.trim()) return NextResponse.json({ ok: true }, { status: 202, headers });
  const input = orderInput(raw);
  if (typeof input === "string") return reply("Проверете данните в поръчката.", 400, { field: input });
  try {
    const rate = await limitRequest(request, "order", 5);
    if (!rate.allowed) return NextResponse.json({ error: "Изпратени са твърде много поръчки. Опитайте след няколко минути." }, { status: 429, headers: { ...headers, "Retry-After": String(rate.retryAfter) } });
    const { order, created } = await placeOrder(input);
    if (created) after(() => sendOrderEmails(order, "placed"));
    return NextResponse.json({ order: receipt(order), mail: mailConfigured() }, { status: created ? 201 : 200, headers });
  } catch (error) {
    // The cart changed since the customer looked at it: send the current one back so they can review it.
    if (error instanceof OrderRefused) return reply(error.reason === "total" ? "Поръчката е твърде голяма за онлайн поръчка. Поискайте оферта." : "Цените или наличността са променени. Прегледайте количката.", error.status,
      { reason: error.reason, cart: await priceCart(input.items, input.locale).catch(() => null) });
    console.error("order_database_failure", { code: databaseDiagnostic(error) });
    return reply("Поръчката не е потвърдена. Опитайте отново или се обадете на 02 925 1335.", 503);
  }
}
