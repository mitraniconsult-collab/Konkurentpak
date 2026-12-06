"use client";
import {useEffect,useState} from "react";
import {coverMaxBytes,coverTypes} from "../../lib/product-media";

export function ProductCover({id,hasCover,token}:{id:string;hasCover:boolean;token:string}) {
  const [present,setPresent]=useState(hasCover);
  const [revision,setRevision]=useState(0);
  const [image,setImage]=useState("");
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");
  const endpoint=`/api/admin/catalog/${id}/image`;

  useEffect(()=>{
    if (!present) return;
    const controller=new AbortController();
    let objectUrl="";
    fetch(endpoint,{headers:{Authorization:`Bearer ${token}`},signal:controller.signal,cache:"no-store"})
      .then(async response=>{
        if (!response.ok) return;
        const blob=await response.blob();
        if (controller.signal.aborted) return;
        objectUrl=URL.createObjectURL(blob);
        setImage(objectUrl);
      }).catch(()=>{});
    return ()=>{controller.abort();if(objectUrl) URL.revokeObjectURL(objectUrl);};
  },[endpoint,present,revision,token]);

  async function upload(file:File) {
    if (busy) return;
    if (!coverTypes.some(type=>type===file.type)||!file.size||file.size>coverMaxBytes) {
      setStatus("Изберете JPG, PNG или WebP до 2 MB.");return;
    }
    setBusy(true);setStatus("Качване…");
    try {
      const response=await fetch(endpoint,{method:"PUT",body:file,headers:{Authorization:`Bearer ${token}`,"Content-Type":file.type}});
      const data=await response.json();
      if (!response.ok||!data.saved) throw new Error(data.error||"Снимката не беше качена.");
      setImage("");setPresent(true);setRevision(n=>n+1);setStatus("Снимката е запазена.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Качването е неуспешно.");
    } finally {setBusy(false);}
  }
  return <div style={{marginTop:20}}>
    <h3>Основна снимка</h3>
    {image && <img src={image} alt="Текуща основна снимка" width={200} style={{display:"block",maxWidth:"100%",height:"auto",marginBottom:12}}/>}
    <label>{present?"Смени снимката":"Качи снимка"}
      <input type="file" accept={coverTypes.join(",")} disabled={busy} onChange={event=>{
        const file=event.target.files?.[0];event.target.value="";if(file)void upload(file);
      }}/>
    </label>
    <p className="muted">JPG, PNG или WebP, до 2 MB. Снимката се вижда публично само при активен продукт.</p>
    {status && <p role="status">{status}</p>}
  </div>;
}
