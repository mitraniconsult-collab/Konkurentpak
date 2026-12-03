import {boundedJson} from "../../../../lib/request-body";
import {NextResponse} from "next/server";
import {authorizeAdmin} from "../../../../lib/admin-auth";
import {prisma} from "../../../../lib/prisma";
import {contentInput,legalNeedsReview} from "../../../../lib/content-input";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"no-store"};
export async function GET(request:Request){
 if(!await authorizeAdmin(request))return NextResponse.json({error:"Нямате достъп."},{status:401,headers});
 try{return NextResponse.json({pages:await prisma.contentPage.findMany({orderBy:{slug:"asc"}})},{headers});}catch{return NextResponse.json({error:"Страниците не могат да се заредят."},{status:503,headers});}
}
export async function PUT(request:Request){
 const user=await authorizeAdmin(request);if(!user)return NextResponse.json({error:"Нямате достъп."},{status:401,headers});
 let input:unknown;try{input=await boundedJson(request,110000);}catch{return NextResponse.json({error:"Невалидни данни."},{status:400,headers});}
 const data=contentInput(input);if(!data)return NextResponse.json({error:"Попълнете заглавие и текст на двата езика."},{status:400,headers});
 const review=legalNeedsReview(data.slug,user.role,(input as Record<string,unknown>).legalApproved);
 try{
 const page=await prisma.$transaction(async tx=>{
  const saved=await tx.contentPage.upsert({where:{slug:data.slug},create:{...data,legalReviewRequired:review},update:{...data,legalReviewRequired:review}});
  await tx.auditEvent.create({data:{actorId:user.id,action:"page.save",targetId:data.slug}});return saved;
 });return NextResponse.json({page},{headers});
 }catch{return NextResponse.json({error:"Страницата не е запазена."},{status:503,headers});}
}
