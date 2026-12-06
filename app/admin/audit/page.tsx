"use client";
import {useEffect,useState} from "react";
import {useStaff} from "../use-staff";
import "../tools.css";
type Event={id:string;actorId:string;action:string;targetId:string;createdAt:string};
export default function Audit(){const {token,ready}=useStaff();const [events,setEvents]=useState<Event[]>([]);const [message,setMessage]=useState('');
 useEffect(()=>{if(!token)return;fetch('/api/admin/audit',{headers:{Authorization:`Bearer ${token}`},cache:'no-store'}).then(async response=>{const data=await response.json();if(!response.ok)throw Error(data.error);setEvents(data.events);}).catch(error=>setMessage(error.message));},[token]);
 return <main className="tools"><nav><a href="/admin">Продукти</a><a href="/admin/pages">Страници</a></nav><h1>История на промените</h1>{!ready?<p>Зареждане…</p>:!token?<p>Влезте през <a href="/admin">администрацията</a>.</p>:<section className="panel"><p>Последните 100 действия. Историята пази служебен идентификатор, действие и обект, без пароли и съдържание на клиентски запитвания.</p><div className="table-wrap"><table><thead><tr><th>Дата</th><th>Действие</th><th>Обект</th><th>Служител</th></tr></thead><tbody>{events.map(event=><tr key={event.id}><td>{new Date(event.createdAt).toLocaleString('bg-BG',{timeZone:'Europe/Sofia'})}</td><td>{event.action}</td><td>{event.targetId}</td><td>{event.actorId}</td></tr>)}</tbody></table></div></section>}{message&&<p role="status">{message}</p>}</main>;}
