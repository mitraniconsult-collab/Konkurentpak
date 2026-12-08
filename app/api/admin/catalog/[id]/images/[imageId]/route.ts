import { NextResponse } from "next/server";
import { authorizeAdmin } from "../../../../../../../lib/admin-auth";
import { prisma } from "../../../../../../../lib/prisma";
import { validCoverId } from "../../../../../../../lib/product-media";
import { galleryResponse } from "../../../../../../../lib/product-media-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{id:string;imageId:string}> };
const headers = {"Cache-Control":"no-store"};
const reply = (error:string,status:number) => NextResponse.json({error},{status,headers});

// Staff see the photo whatever the product's status.
export async function GET(request:Request,{params}:Context) {
  if (!await authorizeAdmin(request)) return reply("Нямате достъп до администрацията.",401);
  const {id,imageId} = await params;
  if (!validCoverId(id) || !validCoverId(imageId)) return reply("Няма такава снимка.",404);
  try { return await galleryResponse(id,imageId,true); } catch { return reply("Снимката не може да се зареди.",503); }
}

export async function DELETE(request:Request,{params}:Context) {
  const user=await authorizeAdmin(request);if (!user) return reply("Нямате достъп до администрацията.",401);
  const {id,imageId} = await params;
  if (!validCoverId(id) || !validCoverId(imageId)) return reply("Няма такава снимка.",404);
  try {
    const removed = await prisma.$transaction(async tx => {
      const locked = await tx.product.updateMany({where:{id},data:{updatedAt:new Date()}});
      if (!locked.count) return false;
      const gone = await tx.productImage.deleteMany({where:{id:imageId,productId:id}});
      if (!gone.count) return false;
      const rest = await tx.productImage.findMany({where:{productId:id},select:{id:true},orderBy:[{position:"asc"},{id:"asc"}]});
      for (const [position,image] of rest.entries()) await tx.productImage.update({where:{id:image.id},data:{position}});
      await tx.auditEvent.create({data:{actorId:user.id,action:"product.image.remove",targetId:id}});
      return true;
    });
    return removed ? NextResponse.json({removed:true},{headers}) : reply("Няма такава снимка.",404);
  } catch { return reply("Снимката не е изтрита. Презаредете продукта.",503); }
}
