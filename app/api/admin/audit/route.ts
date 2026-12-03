import {NextResponse} from "next/server";
import {authorizeAdmin} from "../../../../lib/admin-auth";
import {prisma} from "../../../../lib/prisma";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 const user=await authorizeAdmin(request);if(!user)return NextResponse.json({error:"Нямате достъп."},{status:401});
 if(user.role!=="admin")return NextResponse.json({error:"Само администратор може да преглежда историята."},{status:403});
 try{return NextResponse.json({events:await prisma.auditEvent.findMany({orderBy:[{createdAt:"desc"},{id:"desc"}],take:100})},{headers:{"Cache-Control":"no-store"}});}catch{return NextResponse.json({error:"Историята не може да се зареди."},{status:503});}
}
