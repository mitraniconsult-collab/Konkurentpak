import Script from "next/script";
import type { Metadata } from "next";
import { headers } from "next/headers";

export const metadata: Metadata = {
  title: "Конкурент Пак — Опаковки от велпапе",
  robots: { index: false, follow: false }
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const requestHeaders=await headers();
  const nonce=requestHeaders.get("x-nonce")??undefined;
  const locale = requestHeaders.get("x-site-locale") === "en" ? "en" : "bg";
  return <html lang={locale}><head><link rel="stylesheet" href="/consent.css"/></head><body style={{ margin: 0 }}>{children}<Script src="/consent.js" strategy="afterInteractive" nonce={nonce}/></body></html>;
}
