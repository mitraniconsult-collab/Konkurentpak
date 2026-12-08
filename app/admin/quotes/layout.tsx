"use client";
import { useParams } from "next/navigation";
import { QuotesInbox } from "../_lib/quotes-inbox";

// The inbox lives in the layout so the list stays loaded while the selected enquiry changes.
export default function QuotesLayout({ children }: { children: React.ReactNode }) {
  return <><QuotesInbox id={useParams<{ id?: string }>().id} />{children}</>;
}
