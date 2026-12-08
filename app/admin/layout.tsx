"use client";
import "./admin.css";
import { AdminProvider } from "./_lib/admin";
import { Shell } from "./_lib/shell";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminProvider><Shell>{children}</Shell></AdminProvider>;
}
