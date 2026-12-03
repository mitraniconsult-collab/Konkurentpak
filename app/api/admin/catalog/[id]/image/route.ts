import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { NextResponse } from "next/server";
import { authorizeAdmin } from "../../../../../../lib/admin-auth";
import { prisma } from "../../../../../../lib/prisma";
import { coverMaxBytes, sniffCover, validCoverId } from "../../../../../../lib/product-media";
import { coverBucket, coverResponse } from "../../../../../../lib/product-media-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{id:string}> };
const reply = (error:string,status:number) => NextResponse.json({error},{status,headers:{"Cache-Control":"no-store"}});
const denied = () => reply("Нямате достъп до администрацията.",401);
const missing = () => reply("Няма такъв продукт или снимка.",404);

export async function GET(request:Request,{params}:Context) {
  if (!await authorizeAdmin(request)) return denied();
  const {id} = await params;
  if (!validCoverId(id)) return missing();
  try {
    const product = await prisma.product.findUnique({where:{id},select:{coverImageKey:true}});
    return product?.coverImageKey ? await coverResponse(product.coverImageKey) : missing();
  } catch { return reply("Снимката не може да се зареди.",503); }
}

export async function PUT(request:Request,{params}:Context) {
  if (!await authorizeAdmin(request)) return denied();
  const {id} = await params;
  if (!validCoverId(id)) return missing();
  const bucket = coverBucket();
  if (!bucket) return reply("Хранилището за снимки още не е настроено.",503);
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
  let clean: Buffer;
  try {
    clean = await sharp(bytes, {failOn:"error",limitInputPixels:20_000_000})
      .autoOrient().resize({width:1600,height:1600,fit:"inside",withoutEnlargement:true})
      .webp({quality:82}).toBuffer();
    if (clean.length > coverMaxBytes) return reply("Обработената снимка е твърде голяма.",413);
  } catch { return reply("Файлът не е четима снимка или има прекалено големи размери.",415); }
  const object = `${id}/${randomUUID()}.webp`;
  try {
    const product = await prisma.product.findUnique({where:{id},select:{coverImageKey:true}});
    if (!product) return missing();
    const uploaded = await bucket.upload(object,clean,{contentType:"image/webp",upsert:false});
    if (uploaded.error) return reply("Снимката не беше качена.",503);
    // If update throws, the write may have committed; never delete the new object blindly.
    const result = await prisma.product.updateMany({where:{id,coverImageKey:product.coverImageKey},data:{coverImageKey:object}});
    if (!result.count) {
      await bucket.remove([object]);
      return reply("Продуктът беше променен. Презаредете и опитайте отново.",409);
    }
    if (product.coverImageKey) {
      try { await bucket.remove([product.coverImageKey]); } catch { /* The new cover is already saved. */ }
    }
    return NextResponse.json({saved:true},{headers:{"Cache-Control":"no-store"}});
  } catch { return reply("Не получихме потвърждение за запазване. Презаредете продукта.",503); }
}
