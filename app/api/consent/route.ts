import {engagementEnvironment} from "../../../lib/engagement";
import {boundedJson} from "../../../lib/request-body";
import {NextResponse} from "next/server";
import {prisma} from "../../../lib/prisma";
import {allowedOrigin,limitRequest} from "../../../lib/security";
import {consentInput} from "../../../lib/consent-input";
export const runtime="nodejs";
export async function POST(request:Request){
 if(!allowedOrigin(request))return NextResponse.json({error:"Origin not allowed"},{status:403});
 let input:unknown;try{input=await boundedJson(request,1500);}catch{return NextResponse.json({error:"Invalid data"},{status:400});}
 const data=consentInput(input);if(!data)return NextResponse.json({error:"Invalid preferences"},{status:400});
 try{const rate=await limitRequest(request,'consent',30);if(!rate.allowed)return NextResponse.json({error:"Too many requests"},{status:429,headers:{'Retry-After':String(rate.retryAfter)}});
 const record=await prisma.consentRecord.create({data:{...data,environment:engagementEnvironment()},select:{id:true}});return NextResponse.json({reference:record.id},{status:201,headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({error:"Preference receipt unavailable"},{status:503});}
}
