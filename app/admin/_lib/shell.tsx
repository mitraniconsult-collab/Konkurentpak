"use client";
// The admin frame: sign-in, sidebar with queue counts, top bar, command palette.
import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AdminLink, useAdmin } from "./admin";
import { Icon, type IconName } from "./ui";
import { quoteStatusLabel, roleLabel, type Product, type Quote } from "./model";

type NavItem = { href: string; label: string; icon: IconName; count?: number; quiet?: boolean; adminOnly?: boolean } | { group: string };

export function Shell({ children }: { children: React.ReactNode }) {
  const admin = useAdmin(), path = usePathname(), router = useRouter();
  const [menu, setMenu] = useState(false), [palette, setPalette] = useState(false), [userMenu, setUserMenu] = useState(false);
  useEffect(() => { setMenu(false); setUserMenu(false); }, [path]);
  // a password-recovery link signs the user in; send them straight to set the new password
  useEffect(() => { if (admin.recovering && admin.token && path !== "/admin/profile") router.push("/admin/profile"); }, [admin.recovering, admin.token, path, router]);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette(p => !p); } };
    addEventListener("keydown", keys); return () => removeEventListener("keydown", keys);
  }, []);
  if (!admin.ready) return <div className="kpa"><div className="center-screen" aria-busy="true">Зареждане…</div></div>;
  if (!admin.client) return <div className="kpa"><div className="center-screen"><section className="sign-in"><Brand /><h1>Предстои свързване</h1><p className="muted">Администрацията ще стане достъпна след конфигуриране на Supabase Auth и базата данни.</p></section></div></div>;
  if (!admin.token) return <div className="kpa"><SignIn /></div>;
  if (!admin.role) return <div className="kpa"><div className="center-screen"><section className="sign-in"><Brand /><h1>Нямате достъп</h1><p className="muted">Профилът {admin.email} е влязъл, но няма роля на служител. Помолете администратор да ви даде роля „admin“ или „editor“.</p><button className="btn" onClick={() => void admin.client?.auth.signOut()}>Изход</button></section></div></div>;

  const nav: NavItem[] = [
    { href: "/admin", label: "Табло", icon: "home" },
    { group: "Клиенти" },
    { href: "/admin/orders", label: "Поръчки", icon: "cart", count: admin.counts.orders },
    { href: "/admin/quotes", label: "Запитвания", icon: "enquiry", count: admin.counts.quotes },
    { href: "/admin/chat", label: "Чат", icon: "chat", count: admin.counts.chats },
    { group: "Каталог" },
    { href: "/admin/products", label: "Продукти", icon: "box" },
    { href: "/admin/categories", label: "Категории", icon: "folder" },
    { group: "Сайт" },
    { href: "/admin/pages", label: "Страници", icon: "page", count: admin.counts.legal, quiet: true },
    { href: "/admin/analytics", label: "Статистика", icon: "chart" },
    { group: "Администрация" },
    { href: "/admin/privacy", label: "Лични данни", icon: "shield", adminOnly: true },
    { href: "/admin/audit", label: "История", icon: "clock", adminOnly: true },
  ];
  const current = (href: string) => href === "/admin" ? path === "/admin" : path.startsWith(href);
  const visible = nav.filter(n => !("adminOnly" in n && n.adminOnly) || admin.role === "admin");
  return <div className="kpa"><div className={`app ${menu ? "nav-open" : ""}`}>
    <aside className="side" aria-label="Навигация">
      <AdminLink className="brand" href="/admin"><Brand /></AdminLink>
      <nav className="nav">{visible.map((n, i) => "group" in n
        ? (visible[i + 1] && !("group" in visible[i + 1]) ? <h2 key={n.group}>{n.group}</h2> : null)
        : <AdminLink key={n.href} href={n.href} aria-current={current(n.href) ? "page" : undefined}><Icon name={n.icon} /><span>{n.label}</span>{!!n.count && <span className={`count ${n.quiet ? "quiet" : ""}`} aria-label={`${n.count} ${n.quiet ? "за проверка" : "чакат"}`}>{n.count}</span>}</AdminLink>)}</nav>
      <div className="side-foot">
        {userMenu && <div className="user-menu" role="menu">
          <AdminLink role="menuitem" href="/admin/profile"><Icon name="user" />Профил и парола</AdminLink>
          <label className="check" role="menuitemcheckbox" aria-checked={admin.sound}><input type="checkbox" checked={admin.sound} onChange={e => admin.setSound(e.target.checked)} />Звук при нов чат</label>
          <button role="menuitem" onClick={() => admin.confirm({ title: "Изход", text: "Ще трябва да влезете отново с имейл и парола.", ok: "Изход", onOk: () => void admin.client?.auth.signOut() })}><Icon name="logout" />Изход</button>
        </div>}
        <button className="user" aria-expanded={userMenu} aria-haspopup="menu" onClick={() => setUserMenu(v => !v)}>
          <span className="avatar">{initials(admin.email)}</span>
          <div><b>{admin.email}</b><small>{roleLabel(admin.role)}</small></div>
          <Icon name={userMenu ? "down" : "up"} className="chev" />
        </button>
      </div>
    </aside>
    <header className="top">
      <button className="icon-btn menu-btn" aria-label="Меню" aria-expanded={menu} onClick={() => setMenu(v => !v)}><Icon name="menu" /></button>
      <button className="search" aria-label="Търсене и команди (Ctrl K)" onClick={() => setPalette(true)}><Icon name="search" /><span className="placeholder">Търсете продукт, запитване или действие</span><span className="kbd">{typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘K" : "Ctrl K"}</span></button>
      <div className="top-actions">
        <a className="store-link" href="/" target="_blank" rel="noopener"><Icon name="external" /><span>Магазинът</span></a>
        <AdminLink className="icon-btn" href="/admin" aria-label={`Известия: ${admin.counts.orders + admin.counts.quotes + admin.counts.chats} чакат отговор`}><Icon name="bell" />{admin.counts.orders + admin.counts.quotes + admin.counts.chats > 0 && <span className="dot" />}</AdminLink>
      </div>
    </header>
    <main className="sheet" id="sheet">{children}</main>
    {menu && <button className="scrim" aria-label="Затвори менюто" onClick={() => setMenu(false)} />}
  </div>{palette && <Palette close={() => setPalette(false)} />}</div>;
}

const initials = (email: string) => email.split("@")[0].split(/[._-]/).filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase()).join("") || "?";
const Brand = () => <><img src="/img/favicon-192.png" alt="" width={26} height={26} /><div><b>Конкурент Пак</b><span>Онлайн магазин · админ</span></div></>;

function SignIn() {
  const { client } = useAdmin();
  const [email, setEmail] = useState(""), [password, setPassword] = useState(""), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!client || busy) return;
    // Read the fields themselves: a password manager can fill them without React seeing a change.
    const fields = new FormData(event.currentTarget), typedEmail = String(fields.get("email") ?? "").trim(), typedPassword = String(fields.get("password") ?? "");
    setBusy(true); setMessage("");
    try {
      const { error } = await client.auth.signInWithPassword({ email: typedEmail, password: typedPassword });
      if (error) setMessage(error.code === "over_request_rate_limit" ? "Твърде много опити за вход. Изчакайте няколко минути и опитайте отново." : "Входът е неуспешен. Проверете имейла и паролата или използвайте „Забравена парола“.");
    } catch { setMessage("Не успяхме да се свържем със системата за вход. Проверете връзката си и опитайте отново."); }
    finally { setBusy(false); setPassword(""); }
  }
  async function recover() {
    if (!client || busy) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setMessage("Първо попълнете служебния си имейл в полето по-горе."); return; }
    setBusy(true); setMessage("");
    try {
      // Supabase's exact Site URL is the stable /admin address. Do not construct redirects from user input.
      const { error } = await client.auth.resetPasswordForEmail(email.trim());
      if (error?.code === "over_email_send_rate_limit") setMessage("Достигнат е лимитът за изпращане на имейли. Проверете последния получен имейл за смяна на паролата, включително в Спам, и използвайте неговия линк. Ако нямате писмо, изчакайте до един час, преди да поискате ново.");
      else if (error?.code === "over_request_rate_limit") setMessage("Има твърде много заявки. Изчакайте поне минута, преди да поискате нов линк.");
      else if (error) setMessage("Линкът не е изпратен от услугата за имейли. Свържете се с администратора, ако проблемът продължава.");
      else setMessage("Ако имейлът е регистриран, ще получите линк за нова парола. Проверете и папка Спам. Отворете линка и задайте новата парола в администрацията.");
    } catch { setMessage("Линкът не е изпратен. Проверете връзката си и опитайте отново."); }
    finally { setBusy(false); }
  }
  return <div className="center-screen"><form className="sign-in" method="post" onSubmit={login}>
    <div className="brand"><Brand /></div>
    <h1>Вход за служители</h1>
    <div className="field"><label htmlFor="kpa-email">Имейл</label><input id="kpa-email" name="email" className="input" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></div>
    <div className="field"><label htmlFor="kpa-password">Парола</label><input id="kpa-password" name="password" className="input" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></div>
    <button className="btn primary wide" disabled={busy}>{busy ? "Влизане…" : "Вход"}</button>
    <button type="button" className="btn ghost wide" disabled={busy} onClick={() => void recover()}>Забравена парола</button>
    {message && <p className="form-note" role="status">{message}</p>}
  </form></div>;
}

type Option = { label: string; hint: string; href: string };
function Palette({ close }: { close: () => void }) {
  const { api, go, role } = useAdmin();
  const [q, setQ] = useState(""), [index, setIndex] = useState(0), [products, setProducts] = useState<Product[]>([]), [quotes, setQuotes] = useState<Quote[]>([]);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    void api<{ products: Product[] }>("/api/admin/catalog").then(d => setProducts(d.products)).catch(() => {});
    void api<{ quotes: Quote[] }>("/api/admin/quotes").then(d => setQuotes(d.quotes)).catch(() => {});
  }, [api]);
  const groups = useMemo(() => {
    const term = q.trim().toLowerCase(), has = (s: string) => !term || s.toLowerCase().includes(term);
    const actions: Option[] = [
      { label: "Нов продукт", hint: "действие", href: "/admin/products/new" },
      { label: "Запитвания, които чакат отговор", hint: "запитвания", href: "/admin/quotes" },
      { label: "Чат", hint: "разговори", href: "/admin/chat" },
      { label: "Продукти без снимка", hint: "филтър", href: "/admin/products?f=nophoto" },
      { label: "Статистика", hint: "сайт", href: "/admin/analytics" },
      { label: "Профил и парола", hint: "профил", href: "/admin/profile" },
      ...(role === "admin" ? [{ label: "Нова категория", hint: "действие", href: "/admin/categories" }] : []),
    ].filter(a => has(a.label));
    const enquiries = term ? quotes.filter(x => has(`${x.customerName} ${x.company ?? ""} ${x.email}`)).slice(0, 4).map(x => ({ label: x.company || x.customerName, hint: quoteStatusLabel[x.status], href: `/admin/quotes/${x.id}` })) : [];
    const items = products.filter(p => has(`${p.nameBg} ${p.sku}`)).slice(0, term ? 6 : 4).map(p => ({ label: p.nameBg, hint: p.sku, href: `/admin/products/${p.id}` }));
    return ([["Действия", actions], ["Запитвания", enquiries], ["Продукти", items]] as const).filter(([, list]) => list.length);
  }, [q, products, quotes, role]);
  const flat = groups.flatMap(([, list]) => list), pick = (o?: Option) => { if (o) { close(); go(o.href); } };
  useEffect(() => setIndex(0), [q]);
  let n = 0;
  return <div className="overlay" onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="palette" role="dialog" aria-modal="true" aria-label="Търсене и команди">
      <input ref={input} value={q} onChange={e => setQ(e.target.value)} placeholder="Какво търсите? Напр. „кашон 400“, име на клиент, „нов продукт“" role="combobox" aria-expanded="true" aria-controls="kpa-palette-list" aria-activedescendant={`kpa-opt-${index}`}
        onKeyDown={e => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setIndex(i => (i + (e.key === "ArrowDown" ? 1 : -1) + flat.length) % Math.max(1, flat.length)); }
          if (e.key === "Enter") pick(flat[index]);
          if (e.key === "Escape") close();
        }} />
      <ul id="kpa-palette-list" role="listbox">{groups.length ? groups.map(([name, list]) => [<li key={name} className="group" role="presentation">{name}</li>,
        ...list.map(o => { const i = n++; return <li key={o.href + i} id={`kpa-opt-${i}`} className="opt" role="option" aria-selected={i === index} onMouseEnter={() => setIndex(i)} onClick={() => pick(o)}>{o.label}<small>{o.hint}</small></li>; })])
        : <li className="group">Нищо не е намерено</li>}</ul>
      <footer><span>↑↓ избор</span><span>Enter отваряне</span><span>Esc затваряне</span></footer>
    </div>
  </div>;
}
