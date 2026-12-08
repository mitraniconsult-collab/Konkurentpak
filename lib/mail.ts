// Plain-text email through Resend's HTTP API. Without RESEND_API_KEY and MAIL_FROM nothing is sent,
// so the shop keeps working before the client's email account exists.
export const mailConfigured = () => !!process.env.RESEND_API_KEY && !!process.env.MAIL_FROM;

export async function sendMail({ to, subject, text }: { to: string; subject: string; text: string }) {
  if (!mailConfigured()) { console.info("mail_not_configured", { subject }); return false; }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST", signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text, ...(process.env.MAIL_REPLY_TO ? { reply_to: process.env.MAIL_REPLY_TO } : {}) }),
    });
    if (!response.ok) console.error("mail_failed", { status: response.status });
    return response.ok;
  } catch { console.error("mail_failed", { status: 0 }); return false; }
}
