import {createHash} from 'node:crypto';
import {prisma} from './prisma';
import {engagementConsentVersion} from './engagement-input';
export const engagementEnvironment=()=>process.env.VERCEL_ENV==='production'?'production':'preview';
export const chatDays=30;
export const chatExpiry=()=>new Date(Date.now()+chatDays*86400000);
export const chatTokenHash=(token:string)=>createHash('sha256').update(token).digest('hex');
export function chatToken(request:Request){const header=request.headers.get('authorization')??'';return /^Chat [a-f0-9]{64}$/.test(header)?header.slice(5):null;}
// Analytics needs a current, server-recorded consent. Chat does not: the visitor starts it themselves.
export async function consentAllows(consentId:string,purpose:'analytics'){
 const record=await prisma.consentRecord.findFirst({where:{consentId,environment:engagementEnvironment()},orderBy:[{createdAt:'desc'},{id:'desc'}],select:{version:true,analytics:true,chat:true,createdAt:true}});
 return record?.version===engagementConsentVersion&&record.createdAt>=new Date(Date.now()-180*86400000)&&record[purpose]===true;
}
export const publicMessages={id:true,clientId:true,author:true,body:true,createdAt:true} as const;
export async function visitorConversation(request:Request){
 const token=chatToken(request);if(!token)return null;
 const conversation=await prisma.chatConversation.findUnique({where:{tokenHash:chatTokenHash(token)},select:{id:true,status:true,expiresAt:true,environment:true}});
 if(!conversation||conversation.environment!==engagementEnvironment()||conversation.expiresAt<=new Date())return null;
 return conversation;
}
