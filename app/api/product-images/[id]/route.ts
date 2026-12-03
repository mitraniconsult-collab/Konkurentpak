import { prisma } from "../../../../lib/prisma";
import { validCoverId } from "../../../../lib/product-media";
import { coverResponse } from "../../../../lib/product-media-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (status:number) => new Response(null,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}) {
  const {id} = await params;
  if (!validCoverId(id)) return reply(404);
  try {
    const product = await prisma.product.findFirst({where:{id,status:"ACTIVE"},select:{coverImageKey:true}});
    return product?.coverImageKey ? await coverResponse(product.coverImageKey) : reply(404);
  } catch { return reply(503); }
}
