import {createHmac} from "node:crypto";
import {prisma} from "./prisma";
export {allowedOrigin} from "./request-origin";
export async function limitRequest(request:Request,scope:string,max:number,seconds=600) {
  const now=Date.now(),windowStart=Math.floor(now/(seconds*1000))*seconds*1000;
  // Only trust the client-IP header supplied by Vercel. Local development shares a bucket.
  const ip=process.env.VERCEL?request.headers.get("x-vercel-forwarded-for")||request.headers.get("x-forwarded-for")||"unknown":"local";
  const secret=process.env.RATE_LIMIT_SECRET||process.env.DATABASE_URL;
  if(!secret)throw Error("Rate limit storage unavailable");
  const digest=createHmac("sha256",secret).update(`${process.env.VERCEL_ENV||'development'}:${scope}:${ip.split(',')[0].trim()}:${windowStart}`).digest("hex");
  const row=await prisma.rateLimit.upsert({where:{key:digest},create:{key:digest,hits:1,expiresAt:new Date(windowStart+seconds*1000)},update:{hits:{increment:1}},select:{hits:true}});
  await prisma.rateLimit.deleteMany({where:{expiresAt:{lt:new Date(now-86400000)}}});
  return {allowed:row.hits<=max,retryAfter:Math.max(1,Math.ceil((windowStart+seconds*1000-now)/1000))};
}
