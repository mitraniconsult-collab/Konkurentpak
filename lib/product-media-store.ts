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

export async function galleryResponse(productId: string, imageId: string, staff: boolean) {
  const image = await prisma.productImage.findFirst({
    where: { id: imageId, productId, ...(staff ? {} : { product: { status: "ACTIVE" as const } }) },
    select: { data: true }
  });
  if (!image) return new Response(null, {status:404,headers:{"Cache-Control":"no-store"}});
  return new Response(Uint8Array.from(image.data), { headers: {
    "Content-Type":"image/webp", "X-Content-Type-Options":"nosniff", "Cache-Control":"no-store"
  } });
}
