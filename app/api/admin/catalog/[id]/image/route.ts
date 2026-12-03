import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { NextResponse } from "next/server";
import { authorizeAdmin } from "../../../../../../lib/admin-auth";
import { prisma } from "../../../../../../lib/prisma";
import { coverMaxBytes, coverStoredMaxBytes, sniffCover, validCoverId } from "../../../../../../lib/product-media";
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
  if (!request.body || Number(request.headers.get("content-length")||0) > coverMaxBytes) {
    return reply("Снимката трябва да е до 2 MB.",413);
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      length += value.length;
      if (length > coverMaxBytes) { await reader.cancel(); return reply("Снимката трябва да е до 2 MB.",413); }
      chunks.push(value);
    }
  } catch { return reply("Файлът не беше получен изцяло.",400); }
  const bytes = Buffer.concat(chunks,length), type = sniffCover(bytes);
  if (!type || type !== request.headers.get("content-type")) return reply("Използвайте JPG, PNG или WebP.",415);
  let clean: Uint8Array<ArrayBuffer>;
  try {
    clean = Uint8Array.from(await sharp(bytes, {failOn:"error",limitInputPixels:20_000_000})
      .autoOrient().resize({width:1600,height:1600,fit:"inside",withoutEnlargement:true})
      .webp({quality:82}).toBuffer());
    if (clean.length > coverStoredMaxBytes) return reply("Обработената снимка е твърде голяма.",413);
  } catch { return reply("Файлът не е четима снимка или има прекалено големи размери.",415); }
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
