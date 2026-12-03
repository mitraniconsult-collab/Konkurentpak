import {NextResponse} from 'next/server';
import {authorizeAdmin} from '../../../../../lib/admin-auth';
import {prisma} from '../../../../../lib/prisma';
import {boundedJson} from '../../../../../lib/request-body';
import {chatInput} from '../../../../../lib/engagement-input';
import {publicMessages,chatExpiry,engagementEnvironment} from '../../../../../lib/engagement';
export const dynamic='force-dynamic';
type Context={params:Promise<{id:string}>};const headers={'Cache-Control':'no-store'};
export async function GET(request:Request,{params}:Context){
 if(!await authorizeAdmin(request))return NextResponse.json({error:'Нямате достъп.'},{status:401,headers});
 const {id}=await params;try{const conversation=await prisma.chatConversation.findFirst({where:{id,environment:engagementEnvironment(),expiresAt:{gt:new Date()}},select:{id:true,status:true,messages:{orderBy:[{createdAt:'asc'},{id:'asc'}],take:200,select:publicMessages}}});return NextResponse.json(conversation?{conversation}:{error:'Няма такъв разговор.'},{status:conversation?200:404,headers});}catch{return NextResponse.json({error:'Разговорът не е достъпен.'},{status:503,headers});}
}
export async function POST(request:Request,{params}:Context){
 const user=await authorizeAdmin(request);if(!user)return NextResponse.json({error:'Нямате достъп.'},{status:401,headers});const {id}=await params;
 let raw:Record<string,unknown>;try{raw=await boundedJson(request,10000) as Record<string,unknown>;}catch{return NextResponse.json({error:'Невалидни данни.'},{status:400,headers});}
 const data=chatInput(raw);if(raw?.action!=='close'&&!data)return NextResponse.json({error:'Въведете съобщение до 2000 символа.'},{status:400,headers});
 try{
 const success=await prisma.$transaction(async tx=>{
  const conversation=await tx.chatConversation.findFirst({where:{id,environment:engagementEnvironment(),expiresAt:{gt:new Date()}},select:{id:true,status:true}});if(!conversation)return false;
  if(raw.action==='close'){await tx.chatConversation.update({where:{id},data:{status:'CLOSED',needsReply:false}});await tx.auditEvent.create({data:{actorId:user.id,action:'chat.close',targetId:id}});return true;}
  if(!data||conversation.status!=='OPEN')return false;
  const duplicate=await tx.chatMessage.findUnique({where:{conversationId_clientId:{conversationId:id,clientId:data.clientId}}});if(duplicate)return true;
  if(await tx.chatMessage.count({where:{conversationId:id}})>=200)return false;
  const updated=await tx.chatConversation.updateMany({where:{id,status:'OPEN'},data:{needsReply:false,expiresAt:chatExpiry(),updatedAt:new Date()}});if(!updated.count)return false;
  await tx.chatMessage.upsert({where:{conversationId_clientId:{conversationId:id,clientId:data.clientId}},create:{...data,conversationId:id,author:'STAFF'},update:{}});
  await tx.auditEvent.create({data:{actorId:user.id,action:'chat.reply',targetId:id}});return true;
 });return NextResponse.json(success?{ok:true}:{error:'Разговорът е затворен, изтекъл или е достигнал лимита.'},{status:success?200:409,headers});
 }catch{return NextResponse.json({error:'Действието не е потвърдено.'},{status:503,headers});}
}
