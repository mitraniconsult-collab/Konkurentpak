"use client";
import { useParams } from "next/navigation";
import { ChatInbox } from "../_lib/chat-inbox";

// Like the enquiries, the conversation list stays loaded while the open conversation changes.
export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return <><ChatInbox id={useParams<{ id?: string }>().id} />{children}</>;
}
