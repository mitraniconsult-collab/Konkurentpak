// Shapes returned by /api/admin/*, plus the formatting every admin screen shares.
import type { QuoteStatusValue } from "../../../lib/quote-status";
import type { CarrierValue, DeliveryMethodValue, OrderStatusValue, PaymentMethodValue } from "../../../lib/orders";

export type Role = "admin" | "editor" | "";
export type ProductStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";
export type Category = { id: string; nameBg: string; slug: string };
export type Product = {
  id: string; sku: string; slug: string; nameBg: string; nameEn: string | null; descriptionBg: string | null; descriptionEn: string | null;
  priceCents: number; stock: number; status: ProductStatus; categoryId: string; coverImageKey?: string | null; updatedAt?: string;
  material?: string | null; flute?: string | null; colour?: string | null; lengthMm?: number | null; widthMm?: number | null; heightMm?: number | null;
};
export type Quote = {
  id: string; customerName: string; email: string; phone: string | null; company: string | null; lengthMm: number; widthMm: number; heightMm: number;
  quantity: number; material: string | null; notes: string | null; status: QuoteStatusValue; createdAt: string;
};
export type OrderLine = { id: string; productId: string; sku: string; name: string; unitCents: number; quantity: number };
export type Order = {
  id: string; number: number; status: OrderStatusValue; locale: string; customerName: string; email: string; phone: string; companyName: string | null; companyEik: string | null; companyVat: string | null;
  deliveryMethod: DeliveryMethodValue; city: string | null; address: string | null; paymentMethod: PaymentMethodValue; paidAt: string | null; notes: string | null;
  subtotalCents: number; vatCents: number; totalCents: number; createdAt: string; updatedAt: string; lines: OrderLine[];
  confirmedAt: string | null; readyAt: string | null; shippedAt: string | null; completedAt: string | null; cancelledAt: string | null; cancelReason: string | null;
  carrier: CarrierValue | null; trackingNumbers: string[]; trackingUrl: string | null;
};
export type OrderNote = { id: string; actorId: string; body: string; createdAt: string };
export type OrderProduct = { id: string; stock: number; status: ProductStatus; coverImageKey: string | null; updatedAt: string; lengthMm: number | null; widthMm: number | null; heightMm: number | null };
// When an order has waited long enough to need a nudge, in hours.
export const orderLate = { NEW: 24, CONFIRMED: 48, UNPAID: 72, SHIPPED: 168 };
// What has been waiting too long, in words, or "" when nothing has.
export function orderLateness(o: Order) {
  if (o.status === "NEW" && hoursSince(o.createdAt) >= orderLate.NEW) return `чака потвърждение ${waited(o.createdAt)}`;
  if (o.status === "CONFIRMED" && o.confirmedAt && !o.readyAt && (o.paidAt || o.paymentMethod === "CASH_ON_DELIVERY") && hoursSince(o.confirmedAt) >= orderLate.CONFIRMED) return `чака изпращане ${waited(o.confirmedAt)}`;
  if (o.status === "SHIPPED" && o.shippedAt && hoursSince(o.shippedAt) >= orderLate.SHIPPED) return `изпратена преди ${waited(o.shippedAt)}`;
  if (!o.paidAt && o.paymentMethod === "BANK_TRANSFER" && o.confirmedAt && ["CONFIRMED", "SHIPPED"].includes(o.status) && hoursSince(o.confirmedAt) >= orderLate.UNPAID) return `без плащане ${waited(o.confirmedAt)}`;
  return "";
}
export type ChatSummary = { id: string; locale: string; status: string; needsReply: boolean; updatedAt: string; messages: { body: string; author: string }[] };
export type ChatMessage = { id: string; clientId?: string; author: string; body: string; createdAt: string };
export type AuditEvent = { id: string; actorId: string; action: string; targetId: string; createdAt: string };
export type ContentPage = { slug: string; titleBg: string; titleEn: string; bodyBg: string; bodyEn: string; published: boolean; legalReviewRequired: boolean; updatedAt?: string };
export type Stats = { funnel?: { product: number; added: number; cart: number; checkout: number; placed: number }; orders?: number | null; sessions: number; types: { type: string; _count: { _all: number } }[]; pages: { path: string; _count: { _all: number } }[]; daily: { day: string; views: number }[]; heatmap: { x: number | null; y: number | null; _count: { _all: number } }[] };

export const productStatusLabel: Record<ProductStatus, string> = { ACTIVE: "Активен", DRAFT: "Чернова", ARCHIVED: "Архивиран" };
export const quoteStatusLabel: Record<QuoteStatusValue, string> = { NEW: "Ново", REVIEWING: "В работа", QUOTED: "Изпратена оферта", ACCEPTED: "Прието", DECLINED: "Отказано" };
export const orderNo = (o: { number: number }) => `№ ${o.number}`;
export const roleLabel = (role: Role) => role === "admin" ? "Администратор" : role === "editor" ? "Редактор" : "Без достъп";

const LATE_HOURS = 24;
const number = new Intl.NumberFormat("bg-BG"), money = new Intl.NumberFormat("bg-BG", { style: "currency", currency: "EUR" });
export const int = (n: number) => number.format(n);
export const eur = (cents: number) => money.format(cents / 100);
export const dims = (l?: number | null, w?: number | null, h?: number | null) => l && w && h ? `${int(l)} × ${int(w)} × ${int(h)} мм` : null;
export const hoursSince = (iso: string) => (Date.now() - new Date(iso).getTime()) / 3600e3;
export const isLate = (iso: string) => hoursSince(iso) >= LATE_HOURS;
export const lateHours = LATE_HOURS;
const sofia = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("bg-BG", { timeZone: "Europe/Sofia", ...o }).format(new Date(iso));
export const clock = (iso: string) => sofia(iso, { hour: "2-digit", minute: "2-digit" });
export const day = (iso: string) => sofia(iso, { day: "numeric", month: "long" });
export const dateTime = (iso: string) => sofia(iso, { dateStyle: "medium", timeStyle: "short" });
const sofiaDate = (d: Date) => sofia(d.toISOString(), { year: "numeric", month: "2-digit", day: "2-digit" });
// "преди 18 мин", "днес, 08:42", "вчера, 16:06", "5 декември"
export function ago(iso: string) {
  const hours = hoursSince(iso);
  if (hours < 1) return `преди ${Math.max(1, Math.round(hours * 60))} мин`;
  if (hours < 11) return `преди ${Math.round(hours)} ч`;
  const today = sofiaDate(new Date()), then = sofiaDate(new Date(iso)), yesterday = sofiaDate(new Date(Date.now() - 864e5));
  if (then === today) return `днес, ${clock(iso)}`;
  if (then === yesterday) return `вчера, ${clock(iso)}`;
  return day(iso);
}
// how long something has been waiting: "36 мин", "26 ч", "3 дни"
export function waited(iso: string) {
  const hours = hoursSince(iso);
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} мин`;
  if (hours < 48) return `${Math.floor(hours)} ч`;
  return `${Math.floor(hours / 24)} дни`;
}
// Monday 00:00 in Sofia for the week that contains `at`
export function weekStart(at = new Date()) {
  const local = new Date(at.toLocaleString("en-US", { timeZone: "Europe/Sofia" }));
  const offset = at.getTime() - local.getTime(), mondayLocal = new Date(local);
  mondayLocal.setHours(0, 0, 0, 0); mondayLocal.setDate(mondayLocal.getDate() - ((mondayLocal.getDay() + 6) % 7));
  return new Date(mondayLocal.getTime() + offset);
}
// "Product: KP-0201-300" is how the storefront quote form names the product a visitor asked about
export const quotedSku = (notes: string | null) => notes?.match(/^Product: (\S+)/m)?.[1] ?? null;
export const notesWithoutProduct = (notes: string | null) => notes?.replace(/^Product: \S+\n?/m, "").trim() || "";
// Cents from "0,62", "0.62" or "1 200,50"; null when it is not a price
export function parsePrice(value: string) {
  const n = Number(value.replace(/\s/g, "").replace(",", "."));
  return value.trim() !== "" && Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? Math.round(n * 100) : null;
}
export const priceInput = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");
// The full body PATCH /api/admin/catalog validates; status changes in bulk resend the rest unchanged.
export const productBody = (p: Product) => ({ id: p.id, sku: p.sku, slug: p.slug, nameBg: p.nameBg, nameEn: p.nameEn ?? "", descriptionBg: p.descriptionBg ?? "", descriptionEn: p.descriptionEn ?? "", categoryId: p.categoryId,
  priceCents: p.priceCents, stock: p.stock, status: p.status, material: p.material ?? null, flute: p.flute ?? null, colour: p.colour ?? null, lengthMm: p.lengthMm ?? null, widthMm: p.widthMm ?? null, heightMm: p.heightMm ?? null });
