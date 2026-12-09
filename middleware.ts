import {NextResponse,type NextRequest} from "next/server";
export function middleware(request:NextRequest){
 const nonce=crypto.randomUUID().replace(/-/g,''),dev=process.env.NODE_ENV==='development';
 const supabase=process.env.NEXT_PUBLIC_SUPABASE_URL||'https://xszfhoddbcddzdzxdtng.supabase.co';
 const csp=`default-src 'self'; script-src 'self' 'nonce-${nonce}'${dev?" 'unsafe-eval'":""}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' ${supabase} ${dev?'ws:':''}; frame-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'`;
 const headers=new Headers(request.headers);headers.set('x-site-locale',/^\/en(\/|$)/.test(request.nextUrl.pathname)?'en':'bg');headers.set('x-nonce',nonce);headers.set('x-site-path',request.nextUrl.pathname);headers.set('Content-Security-Policy',csp);
 const response=NextResponse.next({request:{headers}});response.headers.set('Content-Security-Policy',csp);return response;
}
export const config={matcher:['/bg/:path*','/en/:path*','/admin/:path*']};
