import { NextResponse } from "next/server";
import { authorizeAdmin } from "../../../../../lib/admin-auth";
import { prisma } from "../../../../../lib/prisma";
import { mailConfigured } from "../../../../../lib/mail";
import { statusPath } from "../../../../../lib/order-store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const reply = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

// One order with what its page needs: team notes, its history, today's stock and photos of its products, and its neighbours.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!await authorizeAdmin(request)) return reply("Нямате достъп до поръчките.", 401);
  const { id } = await params;
  if (!/^[a-z0-9]{1,60}$/i.test(id)) return reply("Няма такава поръчка.", 404);
  try {
    const found = await prisma.order.findUnique({ where: { id }, include: { lines: { orderBy: { id: "asc" } }, staffNotes: { orderBy: { createdAt: "desc" }, take: 200 } } });
    if (!found) return reply("Няма такава поръчка.", 404);
    const { accessToken, ...order } = found;
    const [events, products, newer, older, fromCustomer] = await Promise.all([
      prisma.auditEvent.findMany({ where: { targetId: id, action: { startsWith: "order." } }, orderBy: { createdAt: "desc" }, take: 200 }),
      prisma.product.findMany({ where: { id: { in: order.lines.map(l => l.productId) } }, select: { id: true, stock: true, status: true, coverImageKey: true, updatedAt: true, lengthMm: true, widthMm: true, heightMm: true } }),
      prisma.order.findFirst({ where: { number: { gt: order.number } }, orderBy: { number: "asc" }, select: { id: true } }),
      prisma.order.findFirst({ where: { number: { lt: order.number } }, orderBy: { number: "desc" }, select: { id: true } }),
      prisma.order.count({ where: { email: { equals: order.email, mode: "insensitive" } } }),
    ]);
    return NextResponse.json({ order, statusPath: statusPath({ locale: order.locale, accessToken }), events, products, newerId: newer?.id ?? null, olderId: older?.id ?? null, fromCustomer, mail: mailConfigured() }, { headers });
  } catch { return reply("Поръчката временно не може да се зареди.", 503); }
}
