import { NextResponse } from "next/server";
import { authorizeAdmin } from "../../../../../../lib/admin-auth";
import { prisma } from "../../../../../../lib/prisma";
import { boundedJson } from "../../../../../../lib/request-body";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const reply = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

// A note for the team on one order. Customers never see notes.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await authorizeAdmin(request); if (!user) return reply("Нямате достъп до поръчките.", 401);
  const { id } = await params;
  if (!/^[a-z0-9]{1,60}$/i.test(id)) return reply("Няма такава поръчка.", 404);
  let data: Record<string, unknown>;
  try { data = await boundedJson(request, 6000) as Record<string, unknown>; } catch { return reply("Невалидни данни.", 400); }
  const body = typeof data?.body === "string" ? data.body.trim() : "";
  if (!body || body.length > 2000) return reply("Бележката трябва да е до 2000 символа.", 400);
  try {
    const note = await prisma.$transaction(async tx => {
      if (!await tx.order.count({ where: { id } })) return null;
      return tx.orderNote.create({ data: { orderId: id, actorId: user.id, body } });
    });
    return note ? NextResponse.json({ note }, { status: 201, headers }) : reply("Няма такава поръчка.", 404);
  } catch { return reply("Бележката не е запазена. Опитайте отново.", 503); }
}
