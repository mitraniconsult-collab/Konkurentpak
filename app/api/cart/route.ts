import { NextResponse } from "next/server";
import { boundedJson } from "../../../lib/request-body";
import { allowedOrigin, limitRequest } from "../../../lib/security";
import { cartItems } from "../../../lib/orders";
import { priceCart } from "../../../lib/order-store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const reply = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

// Prices the visitor's cart with today's prices and stock. Nothing is saved.
export async function POST(request: Request) {
  if (!allowedOrigin(request)) return reply("Заявката трябва да бъде изпратена от сайта.", 403);
  if (!process.env.DATABASE_URL) return reply("Онлайн поръчките още не са активирани.", 503);
  let raw: Record<string, unknown>;
  try { raw = await boundedJson(request, 8000) as Record<string, unknown>; if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Error(); } catch { return reply("Невалидни данни.", 400); }
  const items = cartItems(raw.items);
  if (!items) return reply("Невалидна количка.", 400);
  try {
    const rate = await limitRequest(request, "cart", 120);
    if (!rate.allowed) return NextResponse.json({ error: "Твърде много заявки. Опитайте след няколко минути." }, { status: 429, headers: { ...headers, "Retry-After": String(rate.retryAfter) } });
    return NextResponse.json(await priceCart(items, raw.locale === "en" ? "en" : "bg"), { headers });
  } catch { return reply("Количката временно не може да се зареди.", 503); }
}
