import { after, NextResponse } from "next/server";
import { authorizeAdmin } from "../../../../lib/admin-auth";
import { prisma } from "../../../../lib/prisma";
import { boundedJson } from "../../../../lib/request-body";
import { mailConfigured } from "../../../../lib/mail";
import { isOrderStatus, notifiedStatuses } from "../../../../lib/orders";
import { sendOrderEmails } from "../../../../lib/order-store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const reply = (error: string, status: number) => NextResponse.json({ error }, { status, headers });
const withLines = { lines: { orderBy: { id: "asc" } } } as const;
class Refused extends Error { constructor(readonly status: number) { super(); } }

export async function GET(request: Request) {
  if (!await authorizeAdmin(request)) return reply("Нямате достъп до поръчките.", 401);
  const status = new URL(request.url).searchParams.get("status");
  if (status && !isOrderStatus(status)) return reply("Невалиден статус.", 400);
  try {
    const orders = await prisma.order.findMany({ where: status && isOrderStatus(status) ? { status } : {}, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 200, include: withLines });
    return NextResponse.json({ orders, mail: mailConfigured() }, { headers });
  } catch { return reply("Поръчките временно не са достъпни. Ако са нови, приложете db/orders.sql.", 503); }
}

// {id, status} moves an order on (cancelling returns its stock); {id, paid} records the payment.
export async function PATCH(request: Request) {
  const user = await authorizeAdmin(request); if (!user) return reply("Нямате достъп до поръчките.", 401);
  let data: Record<string, unknown>;
  try { data = await boundedJson(request, 2000) as Record<string, unknown>; if (!data || typeof data !== "object" || Array.isArray(data)) throw Error(); } catch { return reply("Невалидни данни.", 400); }
  const id = data.id, status = data.status, paid = data.paid;
  if (typeof id !== "string" || !/^[a-z0-9]{1,60}$/i.test(id) || !(isOrderStatus(status) || typeof paid === "boolean")) return reply("Невалидна поръчка или действие.", 400);
  const next = isOrderStatus(status) ? status : null;
  try {
    const { order, changed } = await prisma.$transaction(async tx => {
      const current = await tx.order.findUnique({ where: { id }, include: withLines });
      if (!current) throw new Refused(404);
      if (current.status === "CANCELLED") throw new Refused(409);
      if (!next) {
        await tx.auditEvent.create({ data: { actorId: user.id, action: paid ? "order.paid" : "order.unpaid", targetId: id } });
        return { order: await tx.order.update({ where: { id }, data: { paidAt: paid ? current.paidAt ?? new Date() : null }, include: withLines }), changed: false };
      }
      if (current.status === next) return { order: current, changed: false };
      // Only from the status this screen saw, so two staff members cannot cancel (and restock) the same order twice.
      const moved = await tx.order.updateMany({ where: { id, status: current.status }, data: { status: next } });
      if (!moved.count) throw new Refused(409);
      if (next === "CANCELLED") for (const l of current.lines) await tx.product.updateMany({ where: { id: l.productId }, data: { stock: { increment: l.quantity } } });
      await tx.auditEvent.create({ data: { actorId: user.id, action: `order.${next.toLowerCase()}`, targetId: id } });
      return { order: { ...current, status: next }, changed: true };
    });
    const notify = changed && !!next && notifiedStatuses.includes(next) && mailConfigured();
    if (notify) after(() => sendOrderEmails(order, next as "CONFIRMED" | "SHIPPED" | "CANCELLED"));
    return NextResponse.json({ order, mailed: notify }, { headers });
  } catch (error) {
    if (error instanceof Refused) return reply(error.status === 404 ? "Поръчката не е намерена." : "Поръчката е отказана или променена от друг служител. Презаредете.", error.status);
    return reply("Промяната не е запазена.", 503);
  }
}
