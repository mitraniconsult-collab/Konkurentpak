// Order rules shared by the cart, the checkout API, the staff screen and the emails. No database access here.

export const vatRate = 0.2;
const uuid = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
export const maxLines = 50, maxQuantity = 100_000, maxTotalCents = 2_000_000_000;
export const orderStatuses = ["NEW", "CONFIRMED", "SHIPPED", "COMPLETED", "CANCELLED"] as const;
export const deliveryMethods = ["ECONT_OFFICE", "SPEEDY_OFFICE", "ADDRESS", "PICKUP"] as const;
// Card payments arrive with the payment provider; until then the checkout offers these two.
export const paymentMethods = ["BANK_TRANSFER", "CASH_ON_DELIVERY"] as const;
export type OrderStatusValue = typeof orderStatuses[number];
export type DeliveryMethodValue = typeof deliveryMethods[number];
export type PaymentMethodValue = typeof paymentMethods[number] | "CARD";
export const isOrderStatus = (value: unknown): value is OrderStatusValue => typeof value === "string" && (orderStatuses as readonly string[]).includes(value);
// The customer hears about these changes by email (when email is set up).
export const notifiedStatuses: OrderStatusValue[] = ["CONFIRMED", "SHIPPED", "CANCELLED"];

export type CartItem = { productId: string; quantity: number };
export function cartItems(input: unknown): CartItem[] | null {
  if (!Array.isArray(input) || !input.length || input.length > maxLines) return null;
  const items: CartItem[] = [];
  for (const x of input) {
    if (!x || typeof x !== "object") return null;
    const { productId, quantity } = x as Record<string, unknown>;
    if (typeof productId !== "string" || !/^[a-z0-9]{1,60}$/i.test(productId) || items.some(i => i.productId === productId)) return null;
    if (typeof quantity !== "number" || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > maxQuantity) return null;
    items.push({ productId, quantity });
  }
  return items;
}

// Prices are without VAT; VAT is added once on the whole order.
export function orderTotals(lines: { unitCents: number; quantity: number }[]) {
  const subtotalCents = lines.reduce((sum, l) => sum + l.unitCents * l.quantity, 0), vatCents = Math.round(subtotalCents * vatRate);
  return { subtotalCents, vatCents, totalCents: subtotalCents + vatCents };
}

// Single-line fields end up in email subjects and headers of the staff screen, so control characters and line breaks are refused.
const text = (x: unknown, min: number, max: number, multiline = false) => typeof x === "string" && x.trim().length >= min && x.trim().length <= max && (multiline || !/[\u0000-\u001f\u007f]/.test(x)) ? x.trim() : null;
const optional = (x: unknown, max: number, multiline = false) => x === undefined || x === null || x === "" ? "" : text(x, 1, max, multiline);
export type OrderInput = {
  clientId: string; items: CartItem[]; locale: "bg" | "en"; customerName: string; email: string; phone: string;
  companyName: string | null; companyEik: string | null; companyVat: string | null;
  deliveryMethod: DeliveryMethodValue; city: string | null; address: string | null; paymentMethod: PaymentMethodValue; notes: string | null; expectedTotalCents: number;
};
// The checkout form as the server accepts it, or the name of the first field that is wrong.
export function orderInput(raw: Record<string, unknown>): OrderInput | string {
  if (!uuid(raw.clientId)) return "clientId";
  const items = cartItems(raw.items); if (!items) return "items";
  const customerName = text(raw.customerName, 2, 120); if (!customerName) return "customerName";
  const email = text(raw.email, 3, 254); if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "email";
  const phone = text(raw.phone, 6, 20); if (!phone || !/^[0-9 +()-]{6,20}$/.test(phone)) return "phone";
  const company = raw.asCompany === true;
  const companyName = company ? text(raw.companyName, 2, 160) : null; if (company && !companyName) return "companyName";
  const companyEik = company ? text(raw.companyEik, 9, 13) : null; if (company && !/^\d{9}(\d{4})?$/.test(companyEik ?? "")) return "companyEik";
  const companyVat = company ? optional(raw.companyVat, 12) : ""; if (companyVat === null || companyVat && !/^BG\d{9,10}$/.test(companyVat)) return "companyVat";
  if (!(deliveryMethods as readonly unknown[]).includes(raw.deliveryMethod)) return "deliveryMethod";
  const deliveryMethod = raw.deliveryMethod as DeliveryMethodValue, pickup = deliveryMethod === "PICKUP";
  const city = pickup ? null : text(raw.city, 2, 80); if (!pickup && !city) return "city";
  const address = pickup ? null : text(raw.address, 2, 200); if (!pickup && !address) return "address";
  if (!(paymentMethods as readonly unknown[]).includes(raw.paymentMethod)) return "paymentMethod";
  const notes = optional(raw.notes, 2000, true); if (notes === null) return "notes";
  if (raw.terms !== true) return "terms";
  const expectedTotalCents = raw.expectedTotalCents;
  if (typeof expectedTotalCents !== "number" || !Number.isSafeInteger(expectedTotalCents) || expectedTotalCents < 1) return "expectedTotalCents";
  return { clientId: raw.clientId as string, items, locale: raw.locale === "en" ? "en" : "bg", customerName, email, phone, companyName, companyEik, companyVat: companyVat || null,
    deliveryMethod, city, address, paymentMethod: raw.paymentMethod as PaymentMethodValue, notes: notes || null, expectedTotalCents };
}

export const orderLabels = {
  bg: {
    status: { NEW: "Нова", CONFIRMED: "Потвърдена", SHIPPED: "Изпратена", COMPLETED: "Приключена", CANCELLED: "Отказана" },
    delivery: { ECONT_OFFICE: "До офис на Еконт", SPEEDY_OFFICE: "До офис на Спиди", ADDRESS: "До адрес", PICKUP: "Вземане от склада" },
    payment: { BANK_TRANSFER: "Банков превод", CASH_ON_DELIVERY: "Плащане при получаване", CARD: "С карта" },
  },
  en: {
    status: { NEW: "New", CONFIRMED: "Confirmed", SHIPPED: "Shipped", COMPLETED: "Completed", CANCELLED: "Cancelled" },
    delivery: { ECONT_OFFICE: "To an Econt office", SPEEDY_OFFICE: "To a Speedy office", ADDRESS: "To an address", PICKUP: "Collection from the warehouse" },
    payment: { BANK_TRANSFER: "Bank transfer", CASH_ON_DELIVERY: "Payment on delivery", CARD: "Card" },
  },
} as const;
export const money = (cents: number, locale: "bg" | "en" = "bg") => new Intl.NumberFormat(locale === "en" ? "en-IE" : "bg-BG", { style: "currency", currency: "EUR" }).format(cents / 100);

export type MailOrder = Omit<OrderInput, "clientId" | "items" | "expectedTotalCents"> & {
  number: number; status: OrderStatusValue; subtotalCents: number; vatCents: number; totalCents: number; lines: { sku: string; name: string; unitCents: number; quantity: number }[];
};
const pickupAddress = { bg: "бул. Илиянци 41, София, пн–пт до 16:00", en: "41 Iliyantsi Blvd, Sofia, Mon–Fri until 16:00" };
function summary(o: MailOrder, lang: "bg" | "en") {
  const L = orderLabels[lang], bg = lang === "bg";
  return [
    ...o.lines.map(l => `${l.name} (${l.sku}) — ${l.quantity} × ${money(l.unitCents, lang)} = ${money(l.unitCents * l.quantity, lang)}`),
    "",
    `${bg ? "Междинна сума без ДДС" : "Subtotal excl. VAT"}: ${money(o.subtotalCents, lang)}`,
    `${bg ? "ДДС 20%" : "VAT 20%"}: ${money(o.vatCents, lang)}`,
    `${bg ? "Общо с ДДС" : "Total incl. VAT"}: ${money(o.totalCents, lang)}`,
    "",
    `${bg ? "Доставка" : "Delivery"}: ${L.delivery[o.deliveryMethod]}${o.deliveryMethod === "PICKUP" ? ` (${pickupAddress[lang]})` : `, ${o.city}, ${o.address}`}`,
    `${bg ? "Плащане" : "Payment"}: ${L.payment[o.paymentMethod]}`,
    ...(o.companyName ? [`${bg ? "Фактура към" : "Invoice to"}: ${o.companyName}, ${bg ? "ЕИК" : "EIK"} ${o.companyEik}${o.companyVat ? `, ${o.companyVat}` : ""}`] : []),
  ].join("\n");
}
const signature = { bg: "\n\nКонкурент Пак ЕООД\n02 925 1335 · office@konkurentpack.com", en: "\n\nKonkurent Pak EOOD\n+359 2 925 1335 · office@konkurentpack.com" };
// "placed" goes to the customer when the order is saved, "staff" to the team; the rest follow status changes.
export function orderEmail(o: MailOrder, kind: "placed" | "staff" | "CONFIRMED" | "SHIPPED" | "CANCELLED") {
  const lang = kind === "staff" ? "bg" : o.locale, bg = lang === "bg", no = `№ ${o.number}`;
  if (kind === "staff") return { subject: `Нова поръчка ${no}: ${o.companyName ?? o.customerName}, ${money(o.totalCents)}`,
    text: `${o.customerName}${o.companyName ? `, ${o.companyName}` : ""}\n${o.email} · ${o.phone}\n\n${summary(o, "bg")}${o.notes ? `\n\nБележка: ${o.notes}` : ""}\n\nПоръчката е в администрацията, раздел „Поръчки“.` };
  const pay = o.paymentMethod === "BANK_TRANSFER"
    ? (bg ? "Ще ви изпратим проформа фактура с данните за банков превод." : "We will send you a pro forma invoice with the bank transfer details.")
    : (bg ? "Плащате при получаване на куриера или в склада." : "You pay on delivery to the courier or at the warehouse.");
  const shipping = o.deliveryMethod === "PICKUP" ? "" : (bg ? " Доставката се заплаща на куриера по неговата тарифа." : " Delivery is paid to the courier at their rate.");
  const hello = `${bg ? "Здравейте" : "Hello"}, ${o.customerName},\n\n`;
  if (kind === "placed") return { subject: bg ? `Получихме поръчка ${no}` : `We have received order ${no}`,
    text: `${hello}${bg ? `Благодарим за поръчката. Ще я прегледаме и ще ви потвърдим наличността и срока до един работен ден. ${pay}${shipping}` : `Thank you for your order. We will check it and confirm availability and timing within one working day. ${pay}${shipping}`}\n\n${summary(o, lang)}${signature[lang]}` };
  const line = {
    CONFIRMED: bg ? `Потвърждаваме поръчка ${no}. ${pay}` : `We confirm order ${no}. ${pay}`,
    SHIPPED: bg ? `Поръчка ${no} е изпратена.${shipping}` : `Order ${no} has been shipped.${shipping}`,
    CANCELLED: bg ? `Поръчка ${no} е отказана. Ако имате въпроси, отговорете на този имейл или се обадете на 02 925 1335.` : `Order ${no} has been cancelled. If you have any questions, reply to this email or call +359 2 925 1335.`,
  }[kind];
  return { subject: bg ? `Поръчка ${no}: ${orderLabels.bg.status[kind].toLowerCase()}` : `Order ${no}: ${orderLabels.en.status[kind].toLowerCase()}`, text: `${hello}${line}\n\n${summary(o, lang)}${signature[lang]}` };
}
