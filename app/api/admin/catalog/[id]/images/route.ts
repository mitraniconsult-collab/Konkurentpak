import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeAdmin } from "../../../../../../lib/admin-auth";
import { prisma } from "../../../../../../lib/prisma";
import { galleryMax, imageOrder, validCoverId } from "../../../../../../lib/product-media";
import { readProductPhoto } from "../../../../../../lib/product-upload";
import { boundedJson } from "../../../../../../lib/request-body";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{id:string}> };
const headers = {"Cache-Control":"no-store"};
const reply = (error:string,status:number) => NextResponse.json({error},{status,headers});
const denied = () => reply("Нямате достъп до администрацията.",401);
const missing = () => reply("Няма такъв продукт или снимка.",404);
const list = (productId:string) => prisma.productImage.findMany({where:{productId},select:{id:true},orderBy:[{position:"asc"},{id:"asc"}]});

// The product's photos after the cover, in display order.
export async function GET(request:Request,{params}:Context) {
  if (!await authorizeAdmin(request)) return denied();
  const {id} = await params;
  if (!validCoverId(id)) return missing();
  try { return NextResponse.json({images:await list(id),max:galleryMax},{headers}); }
  catch { return reply("Галерията не се зареди. Ако е нова, приложете db/product-images.sql.",503); }
}

// Adds one photo at the end of the gallery.
export async function POST(request:Request,{params}:Context) {
  const user=await authorizeAdmin(request);if (!user) return denied();
  const {id} = await params;
  if (!validCoverId(id)) return missing();
  const upload = await readProductPhoto(request);
  if (!upload.ok) return reply(upload.error, upload.status);
  try {
    const result = await prisma.$transaction(async tx => {
      // Locking the product row serialises concurrent uploads, so the limit holds.
      const locked = await tx.product.updateMany({where:{id},data:{updatedAt:new Date()}});
      if (!locked.count) return 404;
      const existing = await tx.productImage.findMany({where:{productId:id},select:{position:true}});
      if (existing.length >= galleryMax) return 409;
      const image = await tx.productImage.create({data:{productId:id,position:existing.length ? Math.max(...existing.map(i=>i.position))+1 : 0,data:upload.data},select:{id:true}});
      await tx.auditEvent.create({data:{actorId:user.id,action:"product.image.add",targetId:id}});
      return image.id;
    });
    if (result === 404) return missing();
    if (result === 409) return reply(`Може да има до ${galleryMax} допълнителни снимки.`,409);
    return NextResponse.json({id:result},{status:201,headers});
  } catch { return reply("Не получихме потвърждение за запазване. Презаредете продукта.",503); }
}

// {order:[ids]} reorders the gallery; {cover:id} swaps that photo with the cover.
export async function PATCH(request:Request,{params}:Context) {
  const user=await authorizeAdmin(request);if (!user) return denied();
  const {id} = await params;
  if (!validCoverId(id)) return missing();
  let input:Record<string,unknown>;
  try { input=await boundedJson(request,4000) as Record<string,unknown>; if(!input||typeof input!=="object"||Array.isArray(input))throw Error(); } catch { return reply("Невалидни данни.",400); }
  try {
    const result = await prisma.$transaction(async tx => {
      const locked = await tx.product.updateMany({where:{id},data:{updatedAt:new Date()}});
      if (!locked.count) return 404;
      const current = (await tx.productImage.findMany({where:{productId:id},select:{id:true},orderBy:[{position:"asc"},{id:"asc"}]})).map(i=>i.id);
      if ("order" in input) {
        const order = imageOrder(input.order, current);
        if (!order) return 400;
        for (const [position,imageId] of order.entries()) await tx.productImage.update({where:{id:imageId},data:{position}});
        await tx.auditEvent.create({data:{actorId:user.id,action:"product.image.order",targetId:id}});
        return 200;
      }
      if (typeof input.cover === "string" && current.includes(input.cover)) {
        const image = await tx.productImage.findUniqueOrThrow({where:{id:input.cover},select:{data:true}});
        const cover = await tx.productCover.findUnique({where:{productId:id},select:{data:true}});
        if (cover) await tx.productImage.update({where:{id:input.cover},data:{data:cover.data}});
        else {
          await tx.productImage.delete({where:{id:input.cover}});
          for (const [position,imageId] of current.filter(x=>x!==input.cover).entries()) await tx.productImage.update({where:{id:imageId},data:{position}});
        }
        await tx.productCover.upsert({where:{productId:id},create:{productId:id,data:image.data},update:{data:image.data}});
        await tx.product.update({where:{id},data:{coverImageKey:randomUUID()}});
        await tx.auditEvent.create({data:{actorId:user.id,action:"product.cover",targetId:id}});
        return 200;
      }
      return 400;
    });
    if (result === 404) return missing();
    if (result === 400) return reply("Невалиден ред или снимка.",400);
    return NextResponse.json({images:await list(id)},{headers});
  } catch { return reply("Промяната не е потвърдена. Презаредете продукта.",503); }
}
