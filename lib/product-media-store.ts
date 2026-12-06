import { prisma } from "./prisma";

export async function coverResponse(id: string, staff: boolean) {
  const product = await prisma.product.findFirst({
    where: { id, ...(staff ? {} : {status:"ACTIVE" as const}) },
    select: { coverImage: {select: {data: true}} }
  });
  const image = product?.coverImage?.data;
  if (!image) return new Response(null, {status:404,headers:{"Cache-Control":"no-store"}});
  return new Response(Uint8Array.from(image), { headers: {
    "Content-Type":"image/webp", "X-Content-Type-Options":"nosniff", "Cache-Control":"no-store"
  } });
}
