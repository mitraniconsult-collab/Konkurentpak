import Script from "next/script";
import type { Metadata } from "next";
import { headers } from "next/headers";

export const metadata: Metadata = {
  title: "Конкурент Пак — Опаковки от велпапе",
  robots: { index: false, follow: false }
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const requestHeaders=await headers();
  const staff=(requestHeaders.get("x-site-path")??"").startsWith("/admin");
  const nonce=requestHeaders.get("x-nonce")??undefined;
  const locale = requestHeaders.get("x-site-locale") === "en" ? "en" : "bg";
  return <html lang={locale}><head><link rel="stylesheet" href="/consent.css"/><link rel="stylesheet" href="/engagement.css"/></head><body style={{ margin: 0 }}>{children}{!staff&&<><Script src="/consent.js" strategy="afterInteractive" nonce={nonce}/><Script src="/engagement.js" strategy="afterInteractive" nonce={nonce}/></>}</body></html>;
}
