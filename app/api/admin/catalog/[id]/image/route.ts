import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeAdmin } from "../../../../../../lib/admin-auth";
import { prisma } from "../../../../../../lib/prisma";
import { validCoverId } from "../../../../../../lib/product-media";
import { readProductPhoto } from "../../../../../../lib/product-upload";
import { coverResponse } from "../../../../../../lib/product-media-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{id:string}> };
const reply = (error:string,status:number) => NextResponse.json({error},{status,headers:{"Cache-Control":"no-store"}});
const denied = () => reply("Нямате достъп до администрацията.",401);
const missing = () => reply("Няма такъв продукт или снимка.",404);

export async function GET(request:Request,{params}:Context) {
  const user=await authorizeAdmin(request);if (!user) return denied();
  const {id} = await params;
  if (!validCoverId(id)) return missing();
  try {
    return await coverResponse(id,true);
  } catch { return reply("Снимката не може да се зареди.",503); }
}

export async function PUT(request:Request,{params}:Context) {
  const user=await authorizeAdmin(request);if (!user) return denied();
  const {id} = await params;
  if (!validCoverId(id)) return missing();
  const upload = await readProductPhoto(request);
  if (!upload.ok) return reply(upload.error, upload.status);
  const clean = upload.data;
  try {
    const saved = await prisma.$transaction(async tx => {
      // Lock the product before replacing its single cover; both writes commit together.
      const product = await tx.product.updateMany({where:{id},data:{coverImageKey:randomUUID()}});
      if (!product.count) return false;
      await tx.productCover.upsert({where:{productId:id},create:{productId:id,data:clean},update:{data:clean}});
      await tx.auditEvent.create({data:{actorId:user.id,action:"product.cover",targetId:id}});
      return true;
    });
    if (!saved) return missing();
    return NextResponse.json({saved:true},{headers:{"Cache-Control":"no-store"}});
  } catch { return reply("Не получихме потвърждение за запазване. Презаредете продукта.",503); }
}

// Removing the cover promotes the first gallery photo, so a product with photos always has a cover.
export async function DELETE(request:Request,{params}:Context) {
  const user=await authorizeAdmin(request);if (!user) return denied();
  const {id} = await params;
  if (!validCoverId(id)) return missing();
  try {
    const result = await prisma.$transaction(async tx => {
      const locked = await tx.product.updateMany({where:{id},data:{coverImageKey:null}});
      if (!locked.count) return 404;
      const cover = await tx.productCover.findUnique({where:{productId:id},select:{productId:true}});
      if (!cover) return 404;
      const next = await tx.productImage.findFirst({where:{productId:id},orderBy:[{position:"asc"},{id:"asc"}],select:{id:true,data:true}});
      if (next) {
        await tx.productCover.update({where:{productId:id},data:{data:next.data}});
        await tx.productImage.delete({where:{id:next.id}});
        await tx.product.update({where:{id},data:{coverImageKey:randomUUID()}});
      } else await tx.productCover.delete({where:{productId:id}});
      await tx.auditEvent.create({data:{actorId:user.id,action:"product.cover.remove",targetId:id}});
      return 200;
    });
    return result === 200 ? NextResponse.json({removed:true},{headers:{"Cache-Control":"no-store"}}) : missing();
  } catch { return reply("Снимката не е премахната. Презаредете продукта.",503); }
}
