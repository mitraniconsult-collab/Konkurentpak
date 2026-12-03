import {NextResponse} from "next/server";
import {prisma} from "../../../../lib/prisma";
import {pageSlugs} from "../../../../lib/content-input";
export const dynamic="force-dynamic";
export async function GET(_request:Request,{params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;if(!(pageSlugs as readonly string[]).includes(slug))return NextResponse.json({error:"Not found"},{status:404});
 try{const page=await prisma.contentPage.findFirst({where:{slug,published:true}});return NextResponse.json(page?{page}:{error:"Not found"},{status:page?200:404,headers:{"Cache-Control":"no-store"}});}catch{return NextResponse.json({error:"Unavailable"},{status:503});}
}
