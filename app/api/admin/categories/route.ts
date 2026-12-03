import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { authorizeAdmin } from "../../../../lib/admin-auth";
import { categoryInput } from "../../../../lib/category-input";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const user = await authorizeAdmin(request);
  if (!user) return NextResponse.json({ error: "Нямате достъп до администрацията." }, { status: 401, headers });
  if (user.role !== "admin") return NextResponse.json({ error: "Само администратор може да създава категории." }, { status: 403, headers });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Базата данни още не е свързана." }, { status: 503, headers });
  let input: unknown;
  try {
    if (Number(request.headers.get("content-length") || 0) > 4000) return NextResponse.json({ error: "Заявката е твърде голяма." }, { status: 413, headers });
    const text = await request.text();
    if (text.length > 4000) return NextResponse.json({ error: "Заявката е твърде голяма." }, { status: 413, headers });
    input = JSON.parse(text);
  } catch { return NextResponse.json({ error: "Невалидни данни." }, { status: 400, headers }); }
  const data = categoryInput(input);
  if (!data) return NextResponse.json({ error: "Попълнете име и URL с малки латински букви, цифри и тирета." }, { status: 400, headers });
  try {
    const category = await prisma.$transaction(async tx=>{const category=await tx.category.create({data,select:{id:true,nameBg:true,slug:true}});await tx.auditEvent.create({data:{actorId:user.id,action:"category.create",targetId:category.id}});return category;});
    return NextResponse.json({ category }, { status: 201, headers });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") return NextResponse.json({ error: "Категория с този URL вече съществува." }, { status: 409, headers });
    return NextResponse.json({ error: "Категорията не е записана. Опитайте по-късно." }, { status: 503, headers });
  }
}
