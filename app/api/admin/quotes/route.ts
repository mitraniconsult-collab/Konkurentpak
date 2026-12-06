import { NextResponse } from "next/server";
import { authorizeAdmin } from "../../../../lib/admin-auth";
import { prisma } from "../../../../lib/prisma";
import { isQuoteStatus, quoteStatusInput } from "../../../../lib/quote-status";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const unauthorized = () => NextResponse.json({error:"Нямате достъп до запитванията."},{status:401,headers});
export async function GET(request:Request) {
  const user=await authorizeAdmin(request);if (!user) return unauthorized();
  const params=new URL(request.url).searchParams, status=params.get("status"), q=(params.get("q")??"").trim().slice(0,100);
  if(status && !isQuoteStatus(status)) return NextResponse.json({error:"Невалиден статус."},{status:400,headers});
  try {
    const quotes=await prisma.quoteRequest.findMany({where:{...(status&&isQuoteStatus(status)?{status}:{}),...(q?{OR:[{customerName:{contains:q,mode:"insensitive"}},{email:{contains:q,mode:"insensitive"}},{company:{contains:q,mode:"insensitive"}}]}:{})},orderBy:[{createdAt:"desc"},{id:"desc"}],take:100,select:{id:true,customerName:true,email:true,phone:true,company:true,lengthMm:true,widthMm:true,heightMm:true,quantity:true,material:true,notes:true,status:true,createdAt:true}});
    return NextResponse.json({quotes},{headers});
  } catch {return NextResponse.json({error:"Запитванията временно не са достъпни."},{status:503,headers});}
}
export async function PATCH(request:Request) {
  const user=await authorizeAdmin(request);if (!user) return unauthorized();
  let input:unknown;
  try {if(Number(request.headers.get("content-length")||0)>2000)return NextResponse.json({error:"Заявката е твърде голяма."},{status:413,headers});const text=await request.text();if(text.length>2000)return NextResponse.json({error:"Заявката е твърде голяма."},{status:413,headers});input=JSON.parse(text);}catch{return NextResponse.json({error:"Невалидни данни."},{status:400,headers});}
  const data=quoteStatusInput(input);
  if(!data)return NextResponse.json({error:"Невалидно запитване или статус."},{status:400,headers});
  try {const quote=await prisma.$transaction(async tx=>{const quote=await tx.quoteRequest.update({where:{id:data.id},data:{status:data.status},select:{id:true,status:true}});await tx.auditEvent.create({data:{actorId:user.id,action:`quote.${data.status.toLowerCase()}`,targetId:data.id}});return quote;});return NextResponse.json({quote},{headers});}
  catch(error){const missing=error&&typeof error==="object"&&"code"in error&&error.code==="P2025";return NextResponse.json({error:missing?"Запитването не е намерено.":"Статусът не е запазен."},{status:missing?404:503,headers});}
}
