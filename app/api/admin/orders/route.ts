import { after, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { authorizeAdmin } from "../../../../lib/admin-auth";
import { prisma } from "../../../../lib/prisma";
import { boundedJson } from "../../../../lib/request-body";
import { mailConfigured } from "../../../../lib/mail";
import { cancelReasons, isOrderStatus, pickedDay, shipInput } from "../../../../lib/orders";
import { sendOrderEmails, type SavedOrder } from "../../../../lib/order-store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const reply = (error: string, status: number, extra: object = {}) => NextResponse.json({ error, ...extra }, { status, headers });
const withLines = { lines: { orderBy: { id: "asc" } } } as const;
class Refused extends Error { constructor(readonly status: number, message: string, readonly field?: string) { super(message); } }
const actions = ["confirm", "ready", "ship", "complete", "back", "paid", "unpaid", "cancel"] as const;
type Action = typeof actions[number];

export async function GET(request: Request) {
  if (!await authorizeAdmin(request)) return reply("Нямате достъп до поръчките.", 401);
  const status = new URL(request.url).searchParams.get("status");
  if (status && !isOrderStatus(status)) return reply("Невалиден статус.", 400);
  try {
    const orders = await prisma.order.findMany({ where: status && isOrderStatus(status) ? { status } : {}, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 500, include: withLines, omit: { accessToken: true } });
    return NextResponse.json({ orders, mail: mailConfigured() }, { headers });
  } catch { return reply("Поръчките временно не са достъпни. Ако са нови, приложете db/orders.sql и db/order-fulfilment.sql.", 503); }
}

// {id, action, ...} moves an order one step. Each change applies only to the version of the order the screen showed.
export async function PATCH(request: Request) {
  const user = await authorizeAdmin(request); if (!user) return reply("Нямате достъп до поръчките.", 401);
  let data: Record<string, unknown>;
  try { data = await boundedJson(request, 4000) as Record<string, unknown>; if (!data || typeof data !== "object" || Array.isArray(data)) throw Error(); } catch { return reply("Невалидни данни.", 400); }
  const id = data.id, action = data.action as Action;
  if (typeof id !== "string" || !/^[a-z0-9]{1,60}$/i.test(id) || !actions.includes(action)) return reply("Невалидна поръчка или действие.", 400);
  const now = new Date(), wantsMail = data.notify === true && mailConfigured();
  try {
    const { order, mail } = await prisma.$transaction(async tx => {
      const o = await tx.order.findUnique({ where: { id }, include: withLines });
      if (!o) throw new Refused(404, "Поръчката не е намерена.");
      if (o.status === "CANCELLED") throw new Refused(409, "Поръчката е отказана и не може да се променя.");
      const pickup = o.deliveryMethod === "PICKUP";
      let change: Prisma.OrderUpdateInput, mail: "CONFIRMED" | "SHIPPED" | "READY" | "CANCELLED" | null = null, audit: string = `order.${action}`, restock = false;
      if (action === "confirm") {
        if (o.status !== "NEW") throw new Refused(409, "Поръчката вече е потвърдена.");
        change = { status: "CONFIRMED", confirmedAt: now }; mail = "CONFIRMED"; audit = "order.confirmed";
      } else if (action === "ready") {
        if (!pickup || o.status !== "CONFIRMED" || o.readyAt) throw new Refused(409, "Само потвърдена поръчка за вземане от склада може да се отбележи като готова.");
        change = { readyAt: now }; mail = "READY";
      } else if (action === "ship") {
        if (pickup || !["CONFIRMED", "SHIPPED"].includes(o.status)) throw new Refused(409, "Може да се изпрати само потвърдена поръчка за доставка.");
        const ship = shipInput(data, now);
        if (typeof ship === "string") throw new Refused(400, ship === "numbers" ? "Въведете номер на товарителница (букви и цифри)." : ship === "trackingUrl" ? "Въведете пълен адрес за проследяване, започващ с https://." : ship === "shippedOn" ? "Изберете дата до 60 дни назад." : "Изберете куриер.", ship);
        change = { carrier: ship.carrier, trackingNumbers: ship.numbers, trackingUrl: ship.trackingUrl, shippedAt: ship.shippedAt, ...(o.status === "CONFIRMED" ? { status: "SHIPPED" as const } : {}) };
        mail = "SHIPPED"; audit = o.status === "SHIPPED" ? "order.tracking" : "order.shipped";
      } else if (action === "complete") {
        if (!(o.status === "SHIPPED" || pickup && o.status === "CONFIRMED" && o.readyAt)) throw new Refused(409, "Приключва се изпратена поръчка или поръчка, взета от склада.");
        change = { status: "COMPLETED", completedAt: now }; audit = "order.completed";
      } else if (action === "back") {
        // One step back, for a mistake: completed, shipped, ready and confirmed each undo to the step before.
        change = o.status === "COMPLETED" ? { status: o.shippedAt ? "SHIPPED" : "CONFIRMED", completedAt: null }
          : o.status === "SHIPPED" ? { status: "CONFIRMED", shippedAt: null, carrier: null, trackingNumbers: [], trackingUrl: null }
          : o.status === "CONFIRMED" && o.readyAt ? { readyAt: null }
          : o.status === "CONFIRMED" ? { status: "NEW", confirmedAt: null }
          : (() => { throw new Refused(409, "Новата поръчка няма предишна стъпка."); })();
      } else if (action === "paid") {
        const paidAt = pickedDay(data.paidOn, now); if (!paidAt) throw new Refused(400, "Изберете дата на плащането до 60 дни назад.", "paidOn");
        change = { paidAt };
      } else if (action === "unpaid") {
        if (!o.paidAt) throw new Refused(409, "Поръчката не е отбелязана като платена.");
        change = { paidAt: null };
      } else {
        if (!["NEW", "CONFIRMED"].includes(o.status)) throw new Refused(409, "Изпратена поръчка не може да се откаже.");
        if (!(cancelReasons as readonly unknown[]).includes(data.reason)) throw new Refused(400, "Изберете причина.", "reason");
        change = { status: "CANCELLED", cancelledAt: now, cancelReason: data.reason as string }; mail = "CANCELLED"; audit = "order.cancelled"; restock = true;
      }
      const moved = await tx.order.updateMany({ where: { id, updatedAt: o.updatedAt }, data: change as Prisma.OrderUpdateManyMutationInput });
      if (!moved.count) throw new Refused(409, "Поръчката току-що е променена от друг служител. Презаредете.");
      if (restock) for (const l of o.lines) await tx.product.updateMany({ where: { id: l.productId }, data: { stock: { increment: l.quantity } } });
      // ".mail" marks the steps that also emailed the customer, so the order's history can say so.
      await tx.auditEvent.create({ data: { actorId: user.id, action: wantsMail && mail ? `${audit}.mail` : audit, targetId: id } });
      const order = await tx.order.findUniqueOrThrow({ where: { id }, include: withLines });
      return { order, mail: wantsMail ? mail : null };
    });
    if (mail) after(() => sendOrderEmails(order as SavedOrder, mail));
    const { accessToken: _token, ...shown } = order;
    return NextResponse.json({ order: shown, mailed: !!mail }, { headers });
  } catch (error) {
    if (error instanceof Refused) return reply(error.message, error.status, error.field ? { field: error.field } : {});
    return reply("Промяната не е запазена. Опитайте отново.", 503);
  }
}
