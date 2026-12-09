import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { isProduction, smtpConfig } from "@/lib/env";

/**
 * Outbound email. Requires SMTP_* environment variables (an approved provider
 * with SPF/DKIM/DMARC on the sender domain). When SMTP is not configured:
 *  - development: the message is printed to the server console;
 *  - production: nothing is sent and a warning is logged.
 * Never put enquiry contents in notification emails (data minimisation).
 */
export interface Mail {
  to: string;
  subject: string;
  text: string;
}

let transport: Transporter | null = null;

export function isEmailConfigured(): boolean {
  return smtpConfig() !== null;
}

export async function sendMail(mail: Mail): Promise<{ delivered: boolean }> {
  const cfg = smtpConfig();
  if (!cfg) {
    if (!isProduction) {
      console.info(`\n[email:dev] To: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`);
    } else {
      console.warn("[email] SMTP is not configured — email not sent:", mail.subject);
    }
    return { delivered: false };
  }
  transport ??= nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: cfg.user ? { user: cfg.user, pass: cfg.password } : undefined,
  });
  try {
    await transport.sendMail({ from: cfg.from, to: mail.to, subject: mail.subject, text: mail.text });
    return { delivered: true };
  } catch (err) {
    console.error("[email] send failed:", err instanceof Error ? err.message : err);
    return { delivered: false };
  }
}
