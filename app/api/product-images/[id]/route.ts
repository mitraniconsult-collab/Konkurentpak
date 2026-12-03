import { validCoverId } from "../../../../lib/product-media";
import { coverResponse } from "../../../../lib/product-media-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (status:number) => new Response(null,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}) {
  const {id} = await params;
  if (!validCoverId(id)) return reply(404);
  try {
    return await coverResponse(id,false);
  } catch { return reply(503); }
}
