import type { Metadata } from "next";
import { headers } from "next/headers";

export const metadata: Metadata = {
  title: "Конкурент Пак — Опаковки от велпапе",
  robots: { index: false, follow: false }
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = (await headers()).get("x-site-locale") === "en" ? "en" : "bg";
  return <html lang={locale}><body style={{ margin: 0 }}>{children}</body></html>;
}
