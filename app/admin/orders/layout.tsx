"use client";
import { useParams } from "next/navigation";
import { OrdersInbox } from "../_lib/orders-inbox";

// The inbox lives in the layout so the list stays loaded while the selected order changes.
export default function OrdersLayout({ children }: { children: React.ReactNode }) {
  return <><OrdersInbox id={useParams<{ id?: string }>().id} />{children}</>;
}
