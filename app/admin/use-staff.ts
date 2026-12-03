"use client";
import {useEffect,useState} from "react";
import {createClient} from "@supabase/supabase-js";
export function useStaff(){
 const [token,setToken]=useState("");const [role,setRole]=useState("");const [ready,setReady]=useState(false);
 useEffect(()=>{
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key){setReady(true);return;}
  const client=createClient(url,key),assign=(session:import('@supabase/supabase-js').Session|null)=>{setToken(session?.access_token??"");setRole(session?.user.app_metadata?.role??"");setReady(true);};
  client.auth.getSession().then(({data})=>assign(data.session));const {data}=client.auth.onAuthStateChange((_event,session)=>assign(session));return()=>data.subscription.unsubscribe();
 },[]);return {token,role,ready};
}
