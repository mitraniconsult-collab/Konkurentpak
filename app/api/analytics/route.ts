import {NextResponse} from 'next/server';
import {prisma} from '../../../lib/prisma';
import {boundedJson} from '../../../lib/request-body';
import {allowedOrigin,limitRequest} from '../../../lib/security';
import {analyticsInput} from '../../../lib/engagement-input';
import {consentAllows,engagementEnvironment} from '../../../lib/engagement';
export const runtime='nodejs';
export async function POST(request:Request){
 if(!allowedOrigin(request))return new NextResponse(null,{status:403});
 let raw:unknown;try{raw=await boundedJson(request,1500);}catch{return new NextResponse(null,{status:400});}
 const data=analyticsInput(raw);if(!data)return new NextResponse(null,{status:400});
 try{
 const rate=await limitRequest(request,'analytics',120);if(!rate.allowed)return new NextResponse(null,{status:429,headers:{'Retry-After':String(rate.retryAfter)}});
 if(!await consentAllows(data.consentId,'analytics'))return new NextResponse(null,{status:403});
 await prisma.analyticsEvent.create({data:{...data.event,environment:engagementEnvironment()}});
 await prisma.analyticsEvent.deleteMany({where:{environment:engagementEnvironment(),createdAt:{lt:new Date(Date.now()-90*86400000)}}});
 return new NextResponse(null,{status:204,headers:{'Cache-Control':'no-store'}});
 }catch{return new NextResponse(null,{status:503});}
}
