import { NextResponse } from "next/server";
import { prisma } from "../../../../../../lib/prisma";
import { authorizeAdmin } from "../../../../../../lib/admin-auth";
import { parseRelatedIds } from "../../../../../../lib/related-products";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = {"Cache-Control":"no-store"};
type Context = {params:Promise<{id:string}>};
const fields = {id:true,sku:true,nameBg:true,status:true} as const;
export async function GET(request:Request,{params}:Context) {
  const user=await authorizeAdmin(request);if (!user) return NextResponse.json({error:"Нямате достъп."},{status:401,headers});
  const {id}=await params;
  const q=(new URL(request.url).searchParams.get("q") ?? "").trim().slice(0,100);
  try {
    const product=await prisma.product.findUnique({where:{id},select:{relatedProductIds:true}});
    if (!product) return NextResponse.json({error:"Продуктът не е намерен."},{status:404,headers});
    const [selected, candidates]=await Promise.all([
      prisma.product.findMany({where:{id:{in:product.relatedProductIds}},select:fields}),
      prisma.product.findMany({where:{status:"ACTIVE",id:{not:id},...(q?{OR:[{nameBg:{contains:q,mode:"insensitive" as const}},{sku:{contains:q,mode:"insensitive" as const}}]}:{})},select:fields,orderBy:[{nameBg:"asc"},{id:"asc"}],take:50})
    ]);
    return NextResponse.json({ids:product.relatedProductIds,selected,candidates},{headers});
  } catch { return NextResponse.json({error:"Предложенията временно не са достъпни."},{status:503,headers}); }
}
export async function PUT(request:Request,{params}:Context) {
  const user=await authorizeAdmin(request);if (!user) return NextResponse.json({error:"Нямате достъп."},{status:401,headers});
  const {id}=await params;
  let ids:string[]|null=null;
  try {
    if (Number(request.headers.get("content-length") || 0)>2000) throw Error();
    const raw=await request.text(); if(raw.length>2000) throw Error();
    ids=parseRelatedIds(JSON.parse(raw)?.ids,id);
  } catch { /* Invalid input is rejected without modifying the product. */ }
  if (!ids) return NextResponse.json({error:"Изберете до 4 различни продукта. Продуктът не може да сочи към себе си."},{status:400,headers});
  try {
    const result=await prisma.$transaction(async tx=>{
      const product=await tx.product.findUnique({where:{id},select:{id:true}});
      if(!product)return 404;
      const count=await tx.product.count({where:{id:{in:ids},status:"ACTIVE"}});
      if(count!==ids.length)return 400;
      await tx.product.update({where:{id},data:{relatedProductIds:ids}});await tx.auditEvent.create({data:{actorId:user.id,action:"product.related",targetId:id}});return 200;
    });
    return NextResponse.json(result===200?{ok:true}:{error:result===404?"Продуктът не е намерен.":"Изберете само активни, съществуващи продукти."},{status:result,headers});
  } catch {return NextResponse.json({error:"Свързаните продукти не са запазени."},{status:503,headers});}
}
