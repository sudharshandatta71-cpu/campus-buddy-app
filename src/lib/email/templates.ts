import "server-only";

const PROVIDER_LABELS: Record<string, string> = {
  email: "Email & password",
  google: "Google",
  github: "GitHub",
  azure: "Microsoft",
  discord: "Discord",
  linkedin_oidc: "LinkedIn",
  apple: "Apple",
};

export function providerLabel(provider: string | null | undefined) {
  return PROVIDER_LABELS[provider ?? "email"] ?? provider ?? "Email & password";
}

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

type AccountIdEmail = {
  name: string;
  email: string;
  accountId: string;
  provider: string;
  createdAt: Date;
  siteUrl: string;
  kind: "welcome" | "reminder";
};

export function accountIdEmail(data: AccountIdEmail) {
  const firstName = (data.name || data.email.split("@")[0]).split(" ")[0];
  const method = providerLabel(data.provider);
  const isPassword = data.provider === "email";
  const created = data.createdAt.toLocaleString("en-GB", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "UTC",
  });

  const subject =
    data.kind === "welcome"
      ? `Welcome to Campus Buddy — your Account ID is ${data.accountId}`
      : `Your Campus Buddy Account ID`;

  const intro =
    data.kind === "welcome"
      ? "Your Campus Buddy account has been created successfully. Below is your unique Account ID — it permanently identifies your account."
      : "As requested, here is the Account ID linked to your Campus Buddy account.";

  const usage = isPassword
    ? "You can sign in with this Account ID <em>or</em> your email address, together with your password."
    : `You signed up with ${escape(method)}. Keep this ID safe — it identifies your account whenever you contact support.`;

  const row = (label: string, value: string) => `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #EFE4D2;color:#8A7366;font-size:13px;width:42%;">${label}</td>
      <td style="padding:10px 0;border-bottom:1px solid #EFE4D2;color:#2B1B17;font-size:13px;font-weight:600;text-align:right;">${value}</td>
    </tr>`;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${escape(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#F4ECDD;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your Campus Buddy Account ID: ${data.accountId}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4ECDD;padding:32px 12px;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#FFFCF6;border-radius:20px;overflow:hidden;border:1px solid #E8D9BF;box-shadow:0 12px 40px rgba(94,15,28,0.12);">

      <!-- Header -->
      <tr><td style="background:#5E0F1C;background-image:linear-gradient(135deg,#2A050C 0%,#7A1526 55%,#A3243A 100%);padding:36px 40px 32px;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td style="width:44px;height:44px;border-radius:12px;background:#F8F1E4;text-align:center;vertical-align:middle;font-family:Georgia,'Times New Roman',serif;font-weight:700;font-size:18px;color:#7A1526;">CB</td>
          <td style="padding-left:14px;font-family:Georgia,'Times New Roman',serif;font-size:22px;color:#F8F1E4;letter-spacing:0.3px;">Campus Buddy</td>
        </tr></table>
        <p style="margin:28px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.25;color:#FFFFFF;">
          ${data.kind === "welcome" ? `Welcome aboard, ${escape(firstName)}.` : `Hello, ${escape(firstName)}.`}
        </p>
        <p style="margin:10px 0 0;font-size:14px;line-height:1.6;color:#F1D9C9;">${intro}</p>
      </td></tr>

      <!-- Account ID -->
      <tr><td style="padding:34px 40px 8px;">
        <p style="margin:0 0 10px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#8A7366;font-weight:700;">Your Account ID</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F8F1E4;border:1.5px dashed #B88A5A;border-radius:14px;">
          <tr><td align="center" style="padding:22px 12px;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:24px;font-weight:700;letter-spacing:3px;color:#5E0F1C;">${data.accountId}</td></tr>
        </table>
        <p style="margin:14px 0 0;font-size:13px;line-height:1.6;color:#5C463B;">${usage}</p>
      </td></tr>

      <!-- Details -->
      <tr><td style="padding:22px 40px 6px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          ${row("Email", escape(data.email))}
          ${row("Sign-in method", escape(method))}
          ${row("Account created", `${escape(created)} UTC`)}
        </table>
      </td></tr>

      <!-- CTA -->
      <tr><td align="center" style="padding:30px 40px 8px;">
        <a href="${data.siteUrl}/dashboard" style="display:inline-block;background:#7A1526;background-image:linear-gradient(135deg,#7A1526,#A3243A);color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:14px 34px;border-radius:999px;box-shadow:0 8px 20px rgba(122,21,38,0.3);">Open Campus Buddy →</a>
      </td></tr>

      <!-- Security -->
      <tr><td style="padding:28px 40px 34px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FBF3EE;border-left:4px solid #A3243A;border-radius:10px;">
          <tr><td style="padding:16px 18px;font-size:12.5px;line-height:1.65;color:#5C463B;">
            <strong style="color:#5E0F1C;">Security notice.</strong> Campus Buddy will never ask for your password, Account ID or one-time codes by email, phone or chat.
            If you did not create this account, you can safely ignore this email — no further action is needed.
          </td></tr>
        </table>
      </td></tr>

      <!-- Footer -->
      <tr><td style="background:#F8F1E4;padding:22px 40px;border-top:1px solid #EFE4D2;">
        <p style="margin:0;font-size:11.5px;line-height:1.6;color:#8A7366;">
          This is an automated message from Campus Buddy, sent to ${escape(data.email)} because an account was created with this address.
          Please do not reply to this email.
        </p>
      </td></tr>

    </table>
  </td></tr>
</table>
</body>
</html>`;

  const text = [
    data.kind === "welcome" ? `Welcome to Campus Buddy, ${firstName}.` : `Hello ${firstName},`,
    "",
    intro,
    "",
    `YOUR ACCOUNT ID: ${data.accountId}`,
    "",
    isPassword
      ? "You can sign in with this Account ID or your email address, together with your password."
      : `You signed up with ${method}. Keep this ID safe — it identifies your account whenever you contact support.`,
    "",
    `Email: ${data.email}`,
    `Sign-in method: ${method}`,
    `Account created: ${created} UTC`,
    "",
    `Open Campus Buddy: ${data.siteUrl}/dashboard`,
    "",
    "Security notice: Campus Buddy will never ask for your password, Account ID or one-time codes by email, phone or chat. If you did not create this account, you can safely ignore this email.",
  ].join("\n");

  return { subject, html, text };
}

export type AuthLinkKind = "signup" | "verify" | "recovery";

/** "Verify your email" / "Reset your password" — a single button linking to /auth/confirm. */
export function authLinkEmail(data: { kind: AuthLinkKind; name: string; email: string; link: string }) {
  const firstName = (data.name || data.email.split("@")[0]).split(" ")[0];
  const copy = {
    signup: {
      subject: "Verify your email to activate Campus Buddy",
      title: `One click to go, ${escape(firstName)}.`,
      intro: "Thanks for creating your Campus Buddy account. Verify your email address to activate it — you'll be signed in straight away.",
      button: "Verify email & sign in",
      note: "This link works once and expires in 24 hours. If you didn't create this account, ignore this email and nothing will happen.",
    },
    verify: {
      subject: "Your Campus Buddy verification link",
      title: `Finish signing in, ${escape(firstName)}.`,
      intro: "Your email address hasn't been verified yet. Click below to verify it and sign in to Campus Buddy.",
      button: "Verify email & sign in",
      note: "This link works once and expires soon. If you didn't try to sign in, you can safely ignore this email.",
    },
    recovery: {
      subject: "Reset your Campus Buddy password",
      title: `Reset your password, ${escape(firstName)}.`,
      intro: "We received a request to reset the password for your Campus Buddy account. Click below to choose a new one.",
      button: "Choose a new password",
      note: "This link works once and expires in one hour. If you didn't ask for a reset, ignore this email — your password won't change.",
    },
  }[data.kind];

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${escape(copy.subject)}</title></head>
<body style="margin:0;padding:0;background:#F4ECDD;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4ECDD;padding:32px 12px;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFCF6;border-radius:20px;overflow:hidden;border:1px solid #E8D9BF;box-shadow:0 12px 40px rgba(94,15,28,0.12);">
      <tr><td style="background:#5E0F1C;background-image:linear-gradient(135deg,#2A050C 0%,#7A1526 55%,#A3243A 100%);padding:34px 40px 30px;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td style="width:44px;height:44px;border-radius:12px;background:#F8F1E4;text-align:center;vertical-align:middle;font-family:Georgia,'Times New Roman',serif;font-weight:700;font-size:18px;color:#7A1526;">CB</td>
          <td style="padding-left:14px;font-family:Georgia,'Times New Roman',serif;font-size:22px;color:#F8F1E4;">Campus Buddy</td>
        </tr></table>
        <p style="margin:26px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;color:#FFFFFF;">${copy.title}</p>
        <p style="margin:10px 0 0;font-size:14px;line-height:1.6;color:#F1D9C9;">${copy.intro}</p>
      </td></tr>
      <tr><td align="center" style="padding:34px 40px 10px;">
        <a href="${escape(data.link)}" style="display:inline-block;background:#7A1526;background-image:linear-gradient(135deg,#7A1526,#A3243A);color:#FFFFFF;text-decoration:none;font-weight:700;font-size:15px;padding:15px 36px;border-radius:999px;box-shadow:0 8px 20px rgba(122,21,38,0.3);">${copy.button} →</a>
      </td></tr>
      <tr><td style="padding:18px 40px 8px;font-size:12px;line-height:1.6;color:#8A7366;">
        Button not working? Copy this link into your browser:<br>
        <a href="${escape(data.link)}" style="color:#7A1526;word-break:break-all;">${escape(data.link)}</a>
      </td></tr>
      <tr><td style="padding:22px 40px 32px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FBF3EE;border-left:4px solid #A3243A;border-radius:10px;">
          <tr><td style="padding:14px 18px;font-size:12.5px;line-height:1.65;color:#5C463B;">${copy.note}</td></tr>
        </table>
      </td></tr>
      <tr><td style="background:#F8F1E4;padding:20px 40px;border-top:1px solid #EFE4D2;font-size:11.5px;line-height:1.6;color:#8A7366;">
        Sent to ${escape(data.email)} by Campus Buddy. Please do not reply to this email.
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;

  const text = [`${copy.title.replace(/&[^;]+;/g, "")}`, "", copy.intro, "", `${copy.button}: ${data.link}`, "", copy.note].join("\n");
  return { subject: copy.subject, html, text };
}
