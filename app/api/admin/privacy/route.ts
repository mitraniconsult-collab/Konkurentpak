import {NextResponse} from "next/server";
import {authorizeAdmin} from "../../../../lib/admin-auth";
import {prisma} from "../../../../lib/prisma";
import {boundedJson} from "../../../../lib/request-body";
export const dynamic="force-dynamic";
export async function POST(request:Request){
 const user=await authorizeAdmin(request);if(!user)return NextResponse.json({error:"Нямате достъп."},{status:401});
 if(user.role!=="admin")return NextResponse.json({error:"Необходими са администраторски права."},{status:403});
 let data:Record<string,unknown>;try{data=await boundedJson(request,1000) as Record<string,unknown>;}catch{return NextResponse.json({error:"Невалидни данни."},{status:400});}
 if(!data||typeof data.email!=="string"||data.email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)||!['export','erase'].includes(String(data.action))||data.action==='erase'&&data.confirm!=='ERASE')return NextResponse.json({error:"Въведете имейл и потвърдете действието."},{status:400});
 const where={email:{equals:data.email.trim(),mode:'insensitive' as const}};
 try{
 const result=await prisma.$transaction(async tx=>{
  if(data.action==='export'){
   const quotes=await tx.quoteRequest.findMany({where,orderBy:{createdAt:'desc'},take:1000});
   const orders=await tx.order.findMany({where,orderBy:{createdAt:'desc'},take:1000,include:{lines:true}});
   await tx.auditEvent.create({data:{actorId:user.id,action:'privacy.export',targetId:`quotes:${quotes.length}`}});return {quotes,orders};
  }
  const result=await tx.quoteRequest.updateMany({where,data:{customerName:'[erased]',email:'deleted@privacy.invalid',phone:null,company:null,material:null,notes:null}});
  await tx.auditEvent.create({data:{actorId:user.id,action:'privacy.erase',targetId:`quotes:${result.count}`}});
  // Orders are sales records kept for accounting, so erasure covers enquiries only and reports the orders it left.
  return {erased:result.count,ordersKept:await tx.order.count({where})};
 });return NextResponse.json(result,{headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({error:"Действието не е изпълнено."},{status:503});}
}
