import {NextResponse} from 'next/server';
import {prisma} from '../../../lib/prisma';
import {boundedJson} from '../../../lib/request-body';
import {allowedOrigin,limitRequest} from '../../../lib/security';
import {chatInput,uuid,engagementConsentVersion} from '../../../lib/engagement-input';
import {chatExpiry,chatTokenHash,chatToken,visitorConversation,consentAllows,publicMessages,engagementEnvironment} from '../../../lib/engagement';
export const runtime='nodejs';export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store'};
const reply=(error:string,status:number)=>NextResponse.json({error},{status,headers});
export async function GET(request:Request){
 try{
 const rate=await limitRequest(request,'chat.read',180);if(!rate.allowed)return NextResponse.json({error:'Too many requests'},{status:429,headers:{...headers,'Retry-After':String(rate.retryAfter)}});
 const conversation=await visitorConversation(request);if(!conversation)return reply('Разговорът не е достъпен. Проверете настройките за чат.',401);
 const messages=await prisma.chatMessage.findMany({where:{conversationId:conversation.id},orderBy:[{createdAt:'asc'},{id:'asc'}],take:200,select:publicMessages});
 return NextResponse.json({status:conversation.status,messages,expiresAt:conversation.expiresAt},{headers});
 }catch{return reply('Чатът временно не е достъпен.',503);}
}
export async function POST(request:Request){
 if(!allowedOrigin(request))return reply('Origin not allowed',403);
 let raw:Record<string,unknown>;try{raw=await boundedJson(request,10000) as Record<string,unknown>;}catch{return reply('Invalid data',400);}
 const data=chatInput(raw);if(!data)return reply('Въведете съобщение до 2000 символа.',400);
 try{
 const starting=raw.start===true;const suppliedToken=chatToken(request);if(starting&&!suppliedToken)return reply('Invalid chat key',400);const previouslyStarted=starting&&suppliedToken?await prisma.chatConversation.findUnique({where:{tokenHash:chatTokenHash(suppliedToken)},select:{id:true}}):null;const existing=!starting||!!previouslyStarted;const rate=await limitRequest(request,existing?'chat.send':'chat.start',existing?30:5);
 if(!rate.allowed)return NextResponse.json({error:'Твърде много съобщения. Опитайте след няколко минути.'},{status:429,headers:{...headers,'Retry-After':String(rate.retryAfter)}});
 await prisma.chatConversation.deleteMany({where:{environment:engagementEnvironment(),expiresAt:{lt:new Date()}}});
 if(!existing){
  if(!uuid(raw.consentId)||raw.version!==engagementConsentVersion||!await consentAllows(raw.consentId,'chat'))return reply('Първо разрешете чата в настройките и изчакайте потвърждението.',409);
  const token=suppliedToken!,expiresAt=chatExpiry();
  const conversation=await prisma.chatConversation.create({data:{environment:engagementEnvironment(),tokenHash:chatTokenHash(token),consentId:raw.consentId,locale:raw.locale==='en'?'en':'bg',expiresAt,messages:{create:{...data,author:'VISITOR'}}},select:{id:true,messages:{select:publicMessages}}});
  return NextResponse.json({token,messages:conversation.messages,status:'OPEN',expiresAt},{status:201,headers});
 }
 const conversation=await visitorConversation(request);if(!conversation)return reply('Разговорът не е достъпен. Разрешете чата отново или започнете нов разговор.',401);
 const message=await prisma.$transaction(async tx=>{
  const duplicate=await tx.chatMessage.findUnique({where:{conversationId_clientId:{conversationId:conversation.id,clientId:data.clientId}},select:publicMessages});if(duplicate)return duplicate;
  const count=await tx.chatMessage.count({where:{conversationId:conversation.id}});if(count>=200)return null;
  const changed=await tx.chatConversation.updateMany({where:{id:conversation.id,status:'OPEN',expiresAt:{gt:new Date()}},data:{needsReply:true,expiresAt:chatExpiry(),updatedAt:new Date()}});if(!changed.count)return null;
  return tx.chatMessage.upsert({where:{conversationId_clientId:{conversationId:conversation.id,clientId:data.clientId}},create:{...data,conversationId:conversation.id,author:'VISITOR'},update:{},select:publicMessages});
 });
 if(!message)return reply('Разговорът е затворен или е достигнат лимитът му. Започнете нов.',409);
 return NextResponse.json({message,status:'OPEN',expiresAt:chatExpiry()},{status:201,headers});
 }catch{return reply('Съобщението не е потвърдено. Запазете текста и опитайте отново.',503);}
}
