import {engagementEnvironment} from "../../../../lib/engagement";
import {NextResponse} from 'next/server';
import {authorizeAdmin} from '../../../../lib/admin-auth';
import {prisma} from '../../../../lib/prisma';
import {analyticsPath} from '../../../../lib/engagement-input';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 if(!await authorizeAdmin(request))return NextResponse.json({error:'Нямате достъп.'},{status:401});
 const query=new URL(request.url).searchParams,days=Number(query.get('days')||30),path=query.get('path')||'/';
 if(![7,30,90].includes(days)||!analyticsPath(path))return NextResponse.json({error:'Невалиден период или страница.'},{status:400});
 const environment=engagementEnvironment();
 const since=new Date(Date.now()-days*86400000);
 try{
 const [types,pages,daily,sessions,heatmap]=await Promise.all([
  prisma.analyticsEvent.groupBy({by:['type'],where:{environment,createdAt:{gte:since}},_count:{_all:true}}),
  prisma.analyticsEvent.groupBy({by:['path'],where:{environment,createdAt:{gte:since},type:'pageview'},_count:{_all:true},orderBy:{_count:{path:'desc'}},take:30}),
  prisma.$queryRaw<{day:string;views:number}[]>`SELECT ("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Sofia')::date::text AS day,COUNT(*)::int AS views FROM "AnalyticsEvent" WHERE environment=${environment} AND "createdAt">=${since} AND type='pageview' GROUP BY day ORDER BY day`,
  prisma.$queryRaw<{count:number}[]>`SELECT COUNT(DISTINCT "sessionId")::int AS count FROM "AnalyticsEvent" WHERE environment=${environment} AND "createdAt">=${since} AND type='pageview'`,
  prisma.analyticsEvent.groupBy({by:['x','y'],where:{environment,createdAt:{gte:since},type:'click',path},_count:{_all:true}})
 ]);
 return NextResponse.json({days,types,pages,daily,sessions:sessions[0]?.count??0,heatmap,path},{headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({error:'Статистиката временно не е достъпна.'},{status:503});}
}
