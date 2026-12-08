import { validCoverId } from "../../../../../lib/product-media";
import { galleryResponse } from "../../../../../lib/product-media-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (status:number) => new Response(null,{status,headers:{"Cache-Control":"no-store"}});
// Public gallery photo: served only while its product is active, like the cover.
export async function GET(_request:Request,{params}:{params:Promise<{id:string;imageId:string}>}) {
  const {id,imageId} = await params;
  if (!validCoverId(id) || !validCoverId(imageId)) return reply(404);
  try { return await galleryResponse(id,imageId,false); } catch { return reply(503); }
}
