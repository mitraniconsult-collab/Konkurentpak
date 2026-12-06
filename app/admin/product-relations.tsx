"use client";
import {useEffect,useState} from "react";

type Choice={id:string;nameBg:string;sku:string;status:string};
export function ProductRelations({id,token}:{id:string;token:string}) {
  const [ids,setIds]=useState<string[]|null>(null);
  const [choices,setChoices]=useState<Record<string,Choice>>({});
  const [candidates,setCandidates]=useState<Choice[]>([]);
  const [q,setQ]=useState("");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      try {
        const response=await fetch(`/api/admin/catalog/${id}/related?q=${encodeURIComponent(q)}`,{headers:{Authorization:`Bearer ${token}`},signal:controller.signal,cache:"no-store"});
        const data=await response.json();
        if(!response.ok)throw Error(data.error||"Неуспешно зареждане.");
        setIds(current=>current??data.ids);
        setCandidates(data.candidates);
        setChoices(current=>({...current,...Object.fromEntries([...data.selected,...data.candidates].map((p:Choice)=>[p.id,p]))}));
      } catch(error) {if(!controller.signal.aborted)setMessage(error instanceof Error?error.message:"Неуспешно зареждане.");}
    },200);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[id,token,q]);
  function toggle(value:string) {
    setIds(current=>current?.includes(value)?current.filter(x=>x!==value):current && current.length<4?[...current,value]:current);
    setMessage("");
  }
  function move(index:number,delta:number) {
    if(!ids)return;
    const next=[...ids];[next[index],next[index+delta]]=[next[index+delta],next[index]];setIds(next);setMessage("");
  }
  async function save() {
    if(!ids||busy)return;
    setBusy(true);setMessage("");
    try {
      const response=await fetch(`/api/admin/catalog/${id}/related`,{method:"PUT",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({ids})});
      const data=await response.json();if(!response.ok)throw Error(data.error||"Промените не са запазени.");
      setMessage("Свързаните продукти са запазени.");
    } catch(error) {setMessage(error instanceof Error?error.message:"Промените не са запазени.");}
    finally{setBusy(false);}
  }
  return <section style={{borderTop:"1px solid #d9e2de",marginTop:24,paddingTop:24}}>
    <h3>Свързани продукти</h3>
    <p className="muted">Изберете до 4 активни продукта. Те се показват първи, в зададения ред. Свободните места се допълват автоматично с продукти от същата категория, след това с други предложения от каталога.</p>
    {!!ids?.length && <ol>{ids.map((value,index)=><li key={value} style={{marginBottom:12}}>
      <span>{choices[value]?.nameBg??value} · {choices[value]?.sku}{choices[value]?.status!=="ACTIVE" && " — неактивен, премахнете от избора"}</span>
      <div className="toolbar" style={{justifyContent:"flex-start",marginTop:6}}>
        <button type="button" className="secondary" disabled={busy||index===0} onClick={()=>move(index,-1)} aria-label={`Премести нагоре: ${choices[value]?.nameBg??value}`}>↑</button>
        <button type="button" className="secondary" disabled={busy||index===ids.length-1} onClick={()=>move(index,1)} aria-label={`Премести надолу: ${choices[value]?.nameBg??value}`}>↓</button>
        <button type="button" className="secondary" disabled={busy} onClick={()=>toggle(value)}>Премахни</button>
      </div>
    </li>)}</ol>}
    <label>Търси свързан продукт по име или SKU<input value={q} maxLength={100} onChange={event=>setQ(event.target.value)}/></label>
    <div style={{maxHeight:280,overflowY:"auto"}}>{candidates.map(p=><label key={p.id} style={{display:"flex",alignItems:"center",gap:10,fontWeight:400}}>
      <input type="checkbox" style={{width:"auto"}} checked={ids?.includes(p.id)??false} disabled={busy||!ids||ids.length>=4&&!ids.includes(p.id)} onChange={()=>toggle(p.id)}/>{p.nameBg} · {p.sku}
    </label>)}</div>
    {ids && !candidates.length && <p className="muted">Няма подходящи активни продукти по това търсене.</p>}
    <p className="muted">Избрани: {ids?.length??0} / 4. Без ръчен избор се използват автоматичните предложения.</p>
    <button type="button" disabled={!ids||busy} onClick={()=>void save()}>{busy?"Запазване…":"Запази свързаните продукти"}</button>
    {message && <p role="status">{message}</p>}
  </section>;
}
