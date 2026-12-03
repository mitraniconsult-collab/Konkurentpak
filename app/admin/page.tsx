"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { ProductRelations } from "./product-relations";
import { ProductCover } from "./product-cover";

import {materials,flutes,colours,attributeLabels} from "../../lib/product-attributes";

type Category = { id: string; nameBg: string; slug: string };
type Product = { id: string; sku: string; slug: string; nameBg: string; nameEn: string | null; descriptionBg: string | null; descriptionEn: string | null; priceCents: number; stock: number; status: "DRAFT" | "ACTIVE" | "ARCHIVED"; categoryId: string; coverImageKey?: string | null;material?:string|null;flute?:string|null;colour?:string|null;lengthMm?:number|null;widthMm?:number|null;heightMm?:number|null };
type FormProduct = Omit<Product, "id"> & { id?: string };

const empty: FormProduct = { sku: "", slug: "", nameBg: "", nameEn: "", descriptionBg: "", descriptionEn: "", priceCents: 0, stock: 0, status: "DRAFT", categoryId: "" };
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export default function AdminPage() {
  const client = useMemo<SupabaseClient | null>(() => url && key ? createClient(url, key) : null, []);
  const [token, setToken] = useState("");
  const [role, setRole] = useState("");
  const [categoryForm, setCategoryForm] = useState({ nameBg: "", nameEn: "", slug: "" });
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [categoryMessage, setCategoryMessage] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordSetup, setPasswordSetup] = useState(false);
  const [q, setQ] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<FormProduct | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!client) return;
    const sessionState = (session: import("@supabase/supabase-js").Session | null) => {
      setToken(session?.access_token ?? "");
      setRole(session?.user.app_metadata?.role ?? "");
      if (!session) { setProducts([]); setCategories([]); setForm(null); setNewPassword(""); setConfirmPassword(""); }
    };
    client.auth.getSession().then(({ data }) => sessionState(data.session));
    const { data: listener } = client.auth.onAuthStateChange((event, session) => {
      sessionState(session);
      if (event === "PASSWORD_RECOVERY") setPasswordSetup(true);
    });
    return () => listener.subscription.unsubscribe();
  }, [client]);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const response = await fetch(`/api/admin/catalog?q=${encodeURIComponent(q)}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Грешка при зареждане.");
      setProducts(data.products); setCategories(data.categories); setMessage("");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Неуспешно зареждане."); }
  }, [q, token]);

  useEffect(() => { void load(); }, [load]);

  async function login(event: React.FormEvent) {
    event.preventDefault(); if (!client || busy) return;
    setBusy(true); setMessage("");
    try {
      const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setMessage(error.code === "over_request_rate_limit"
        ? "Твърде много опити за вход. Изчакайте няколко минути и опитайте отново."
        : "Входът е неуспешен. Проверете имейла и паролата или използвайте „Забравена парола“." );
    } catch { setMessage("Не успяхме да се свържем със системата за вход. Проверете връзката си и опитайте отново."); }
    finally { setBusy(false); setPassword(""); }
  }

  async function recoverPassword() {
    if (!client || busy) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setMessage("Първо попълнете служебния си имейл в полето по-горе."); return;
    }
    setBusy(true); setMessage("");
    try {
      // Supabase's exact Site URL is the stable preview /admin address. Do not construct redirects from user input.
      const { error } = await client.auth.resetPasswordForEmail(email.trim());
      if (error?.code === "over_email_send_rate_limit") {
        setMessage("Достигнат е лимитът за изпращане на имейли. Проверете последния получен имейл за смяна на паролата, включително в Спам, и използвайте неговия линк. Ако нямате писмо, изчакайте до един час, преди да поискате ново.");
      } else if (error?.code === "over_request_rate_limit") {
        setMessage("Има твърде много заявки. Изчакайте поне минута, преди да поискате нов линк.");
      } else if (error) {
        setMessage("Линкът не е изпратен от услугата за имейли. Свържете се с администратора, ако проблемът продължава.");
      } else {
        setMessage("Ако имейлът е регистриран, ще получите линк за нова парола. Проверете и папка Спам. Отворете линка и задайте новата парола в администрацията.");
      }
    } catch { setMessage("Линкът не е изпратен. Проверете връзката си и опитайте отново."); }
    finally { setBusy(false); }
  }

  async function setAccountPassword(event: React.FormEvent) {
    event.preventDefault();
    if (!client || !token) return;
    if (newPassword.length < 12 || newPassword !== confirmPassword) {
      setPasswordMessage("Използвайте поне 12 символа и повторете същата парола.");
      return;
    }
    setPasswordBusy(true); setPasswordMessage("");
    try {
      const { error } = await client.auth.updateUser({ password: newPassword });
      setPasswordMessage(error ? "Паролата не е запазена. Влезте отново чрез актуалната покана и опитайте пак." : "Паролата е запазена. Можете да влизате с имейла и новата парола.");
      if (!error) { setNewPassword(""); setConfirmPassword(""); }
    } catch { setPasswordMessage("Няма потвърждение за промяната. Проверете връзката си."); }
    finally { setPasswordBusy(false); }
  }

  async function createCategory(event: React.FormEvent) {
    event.preventDefault(); if (!token || categoryBusy) return;
    setCategoryBusy(true); setCategoryMessage("");
    try {
      const response = await fetch("/api/admin/categories", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(categoryForm)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Категорията не е записана.");
      setCategoryForm({ nameBg: "", nameEn: "", slug: "" });
      await load(); setCategoryMessage("Категорията е създадена.");
    } catch (error) { setCategoryMessage(error instanceof Error ? error.message : "Категорията не е записана."); }
    finally { setCategoryBusy(false); }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault(); if (!form || !token) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/catalog", {
        method: form.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(form)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Записът е неуспешен.");
      setForm(null); await load(); setMessage("Продуктът е записан успешно.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Записът е неуспешен."); }
    finally { setBusy(false); }
  }

  const update = (changes: Partial<FormProduct>) => setForm(current => current ? { ...current, ...changes } : null);

  return <main className="admin">
    <style>{`
      .admin{font:15px/1.5 Arial,sans-serif;background:#f2f5f4;color:#253f40;min-height:100vh;padding:32px max(20px,calc((100vw - 1180px)/2))}
      .admin h1{font-size:34px;letter-spacing:-1px;margin:0}.admin h2{font-size:23px;margin:0 0 16px}
      .admin .muted{color:#637271}.admin .panel{background:white;border:1px solid #d9e2de;border-radius:12px;padding:24px;margin-top:22px}
      .admin input,.admin select,.admin textarea{width:100%;border:1px solid #bdcbc7;border-radius:7px;padding:11px;font:inherit;background:white;color:#253f40}
      .admin label{display:block;font-weight:600;margin:0 0 12px}.admin label input,.admin label select,.admin label textarea{margin-top:5px}
      .admin button{border:0;border-radius:7px;background:#245253;color:white;padding:11px 17px;font:inherit;font-weight:600;cursor:pointer}
      .admin button.secondary{background:#e2eae7;color:#245253}.admin button:disabled{opacity:.5;cursor:wait}
      .admin .toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
      .admin table{width:100%;border-collapse:collapse;text-align:left}.admin th,.admin td{padding:12px;border-bottom:1px solid #e2eae7}
      .admin .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
      .admin .status{display:inline-block;padding:3px 8px;border-radius:5px;background:#e2eae7;font-size:12px}
      .admin .notice{padding:12px;background:#fff0d6;border-radius:7px;margin-top:15px}
      @media(max-width:700px){.admin{padding:20px 12px}.admin .grid{grid-template-columns:1fr}.admin .panel{padding:15px}.admin .table-wrap{overflow-x:auto}}
    `}</style>
    <div className="toolbar"><div><h1>Конкурент Пак</h1><div className="muted">Управление на продуктовия каталог</div></div><div className="toolbar"><a href="/admin/chat" style={{color:"#245253"}}>Чат</a><a href="/admin/analytics" style={{color:"#245253"}}>Статистика</a><a href="/admin/pages" style={{color:"#245253"}}>Страници</a><a href="/admin/privacy" style={{color:"#245253"}}>Лични данни</a><a href="/admin/audit" style={{color:"#245253"}}>История</a><a href="/admin/quotes" style={{color:"#245253"}}>Запитвания</a><a href="/" style={{color:"#245253"}}>Към магазина ↗</a></div></div>
    {!client ? <section className="panel"><h2>Предстои свързване</h2><p>Администрацията ще стане достъпна след конфигуриране на Supabase Auth и базата данни.</p></section>
    : !token ? <section className="panel" style={{maxWidth:440}}><h2>Вход за служители</h2><form onSubmit={login}>
      <label>Имейл<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label>Парола<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <button disabled={busy}>Вход</button></form><button type="button" className="secondary" style={{marginTop:12}} disabled={busy} onClick={()=>void recoverPassword()}>Забравена парола</button></section>
    : <>
      <section className="panel"><details open={passwordSetup} onToggle={e=>setPasswordSetup(e.currentTarget.open)}><summary style={{cursor:"pointer",fontWeight:600}}>Задайте парола след покана или сменете текущата</summary>
        <p className="muted">След първото влизане чрез покана задайте собствена парола за следващите влизания.</p>
        <form onSubmit={setAccountPassword} style={{maxWidth:440}}>
          <label>Нова парола<input type="password" autoComplete="new-password" required minLength={12} value={newPassword} onChange={e=>setNewPassword(e.target.value)}/></label>
          <label>Повторете новата парола<input type="password" autoComplete="new-password" required minLength={12} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)}/></label>
          <button disabled={passwordBusy}>{passwordBusy?"Запазване…":"Запази паролата"}</button>
          {passwordMessage && <p role="status">{passwordMessage}</p>}
        </form>
      </details></section>
      <section className="panel"><div className="toolbar"><h2>Продукти</h2><div className="toolbar"><input aria-label="Търсене" placeholder="Търси по име или SKU" value={q} onChange={e=>setQ(e.target.value)}/><button disabled={!categories.length} onClick={()=>setForm({...empty,categoryId:categories[0]?.id??""})}>+ Нов продукт</button><button className="secondary" onClick={()=>void client.auth.signOut()}>Изход</button></div></div>
        <div className="table-wrap"><table><thead><tr><th>SKU</th><th>Продукт</th><th>Цена</th><th>Наличност</th><th>Статус</th><th></th></tr></thead><tbody>{products.map(p=><tr key={p.id}><td>{p.sku}</td><td>{p.nameBg}</td><td>{(p.priceCents/100).toFixed(2)} €</td><td>{p.stock}</td><td><span className="status">{p.status}</span></td><td><button className="secondary" onClick={()=>setForm({...p})}>Редакция</button></td></tr>)}</tbody></table></div>
        <p className="muted">Показват се до 100 последно редактирани продукта. Новите продукти по подразбиране са чернови.</p>
      </section>
      {!categories.length && <p className="notice">За да добавите продукт, първо създайте категория.{role !== "admin" && " Свържете се с администратора."}</p>}
      {role === "admin" && <section className="panel"><h2>Категории</h2>
        {categories.length > 0 && <ul>{categories.map(c=><li key={c.id}>{c.nameBg} <span className="muted">/{c.slug}</span></li>)}</ul>}
        <form onSubmit={createCategory}><div className="grid">
          <label>Име на категорията<input required maxLength={250} value={categoryForm.nameBg} onChange={e=>setCategoryForm({...categoryForm,nameBg:e.target.value})}/></label>
          <label>Име на категорията на английски<input maxLength={250} value={categoryForm.nameEn} onChange={e=>setCategoryForm({...categoryForm,nameEn:e.target.value})}/></label>
          <label>URL на категорията<input required maxLength={120} pattern="[a-z0-9][a-z0-9-]*" value={categoryForm.slug} onChange={e=>setCategoryForm({...categoryForm,slug:e.target.value})}/></label>
        </div><button disabled={categoryBusy}>{categoryBusy?"Създаване…":"Създай категория"}</button></form>
        {categoryMessage && <p role="status">{categoryMessage}</p>}
      </section>}
      {form && <section className="panel"><div className="toolbar"><h2>{form.id?"Редакция":"Нов продукт"}</h2><button className="secondary" onClick={()=>setForm(null)}>Затвори</button></div>
        <form onSubmit={save}><div className="grid">
          <label>SKU<input required maxLength={80} value={form.sku} onChange={e=>update({sku:e.target.value})}/></label>
          <label>URL адрес (slug)<input required pattern="[a-zA-Z0-9][a-zA-Z0-9-]*" value={form.slug} onChange={e=>update({slug:e.target.value})}/></label>
          <label>Име на български<input required value={form.nameBg} onChange={e=>update({nameBg:e.target.value})}/></label>
          <label>Име на английски<input value={form.nameEn??""} onChange={e=>update({nameEn:e.target.value})}/></label>
          <label>Категория<select required value={form.categoryId} onChange={e=>update({categoryId:e.target.value})}><option value="">Изберете</option>{categories.map(c=><option value={c.id} key={c.id}>{c.nameBg}</option>)}</select></label>
          <label>Статус<select value={form.status} onChange={e=>update({status:e.target.value as FormProduct["status"]})}><option value="DRAFT">Чернова</option><option value="ACTIVE">Активен</option><option value="ARCHIVED">Архивиран</option></select></label>
          <label>Цена (€)<input type="number" min="0" max="1000000" step="0.01" required value={(form.priceCents/100).toFixed(2)} onChange={e=>update({priceCents:Math.round(Number(e.target.value)*100)})}/></label>
          <label>Наличност<input type="number" min="0" max="10000000" step="1" required value={form.stock} onChange={e=>update({stock:Number(e.target.value)})}/></label>
          {([['material','Материал',materials],['flute','Вълна',flutes],['colour','Цвят',colours]] as const).map(([field,label,values])=><label key={field}>{label}<select value={form[field]??""} onChange={e=>update({[field]:e.target.value||null})}><option value="">Не е зададено</option>{values.map(value=><option key={value} value={value}>{attributeLabels.bg[value as keyof typeof attributeLabels.bg]??value}</option>)}</select></label>)}
          {([['lengthMm','Дължина (mm)'],['widthMm','Ширина (mm)'],['heightMm','Височина (mm)']] as const).map(([field,label])=><label key={field}>{label}<input type="number" min="1" max="10000" step="1" value={form[field]??""} onChange={e=>update({[field]:e.target.value===""?null:Number(e.target.value)})}/></label>)}
          <label>Описание на български<textarea rows={5} value={form.descriptionBg??""} onChange={e=>update({descriptionBg:e.target.value})}/></label>
          <label>Описание на английски<textarea rows={5} value={form.descriptionEn??""} onChange={e=>update({descriptionEn:e.target.value})}/></label>
        </div><button disabled={busy}>{busy?"Записване…":"Запази продукта"}</button></form>
        {form.id && <ProductRelations key={`related-${form.id}`} id={form.id} token={token}/>}
        {form.id ? <ProductCover key={form.id} id={form.id} hasCover={Boolean(form.coverImageKey)} token={token}/> : <p className="muted">Запазете продукта, за да добавите основна снимка.</p>}
      </section>}
    </>}
    {message && <div className="notice" role="status">{message}</div>}
  </main>;
}
