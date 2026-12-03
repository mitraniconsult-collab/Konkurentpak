import {engagementEnvironment} from "../../../../lib/engagement";
import {NextResponse} from 'next/server';
import {authorizeAdmin} from '../../../../lib/admin-auth';
import {prisma} from '../../../../lib/prisma';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 if(!await authorizeAdmin(request))return NextResponse.json({error:'Нямате достъп.'},{status:401});
 const status=new URL(request.url).searchParams.get('status')||'OPEN';if(!['OPEN','CLOSED'].includes(status))return NextResponse.json({error:'Невалиден статус.'},{status:400});
 try{const conversations=await prisma.chatConversation.findMany({where:{environment:engagementEnvironment(),status,expiresAt:{gt:new Date()}},orderBy:[{needsReply:'desc'},{updatedAt:'desc'}],take:100,select:{id:true,locale:true,status:true,needsReply:true,updatedAt:true,messages:{orderBy:{createdAt:'desc'},take:1,select:{body:true,author:true}}}});return NextResponse.json({conversations},{headers:{'Cache-Control':'no-store'}});}catch{return NextResponse.json({error:'Разговорите не могат да се заредят.'},{status:503});}
}
