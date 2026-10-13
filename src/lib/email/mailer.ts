import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

let transporter: Transporter | null = null;

export function isMailerConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransporter() {
  if (!isMailerConfigured()) {
    throw new Error("SMTP is not configured (SMTP_HOST, SMTP_USER, SMTP_PASS).");
  }
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 465);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      tls: { minVersion: "TLSv1.2" },
    });
  }
  return transporter;
}

export async function sendMail(message: { to: string; subject: string; html: string; text: string }) {
  const from = process.env.MAIL_FROM || `Campus Buddy <${process.env.SMTP_USER}>`;
  await getTransporter().sendMail({
    from,
    ...message,
    headers: { "X-Entity-Ref-ID": crypto.randomUUID() }, // stops Gmail threading separate emails
  });
}
