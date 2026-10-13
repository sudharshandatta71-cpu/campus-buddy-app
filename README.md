# Campus Buddy 🎓

An AI study companion in a maroon-and-beige interface. Students sign in with email/password (or their Account ID), Google or GitHub. Every new account immediately receives a secure **Campus Buddy Account ID** by email. After signing in they get 23 tools. Most accept uploaded files. The original six AI tools:

| Tool | What it does |
| --- | --- |
| **AI Chatbot** | Education-only Q&A with short, direct answers. Off-topic questions get a polite decline. You can type or ask by voice. |
| **AI Code Generator** | Pick one of 26 languages and describe the program to get complete, runnable code. Follow-up messages ask for changes, and the full code is rewritten each time. |
| **Code Explainer** | Paste code to get the detected language, a step-by-step explanation, the logic, the algorithm and its complexity, the expected output, and a list of errors with fixes. |
| **AI Web Dev Studio** | Turns an idea into an 11-section build plan: tech stack, database, free API keys, a step-by-step build guide, pushing to GitHub, deployment, and a ready-to-paste AI build prompt. You can keep customising the plan. It also has a directory of 30 tools that link to their official sites. |
| **Document Summarizer** | Accepts PDF, Word, PowerPoint, Excel/CSV, OpenDocument, text or images and returns the key points and highlights. |
| **Doc-to-Questions** | Writes MCQ, very-short, short, long or mixed questions with answers. You choose the count and difficulty. Includes an interactive practice mode with a score, plus copy, download and print. |

The other 17 tools:

| Tool | What it does |
| --- | --- |
| **Research Mode** | Cited, in-depth answers from Wikipedia, OpenAlex and arXiv. |
| **Learn Hub** | A topic path for any skill, with top videos, 2–3 books and 10 practice questions per topic. |
| **E-Book Library** | Search about 986k Open Library titles and read the free ones in the app. |
| **Dictionary** | Meanings, IPA, audio, examples, synonyms and antonyms, plus an AI fallback for technical terms. |
| **Programming Arena** | 2,250 DSA problems (750 each easy, medium, hard), solved in 17 languages and judged on hidden tests that are verified by a reference solution. Tracks solved counts. |
| **Codex** | A VS Code–style workspace with folders and files, 23 languages, an input box and an output box, saved to your account. |
| **Schedule Generator** | Daily, weekly, monthly or yearly plans, exported to .ics, CSV or Markdown. |
| **Resume Builder** | Answer 15 questions to get a resume as PDF or DOCX. |
| **AI Interview Prep** | A spoken, on-camera mock interview with per-answer verdicts and a score out of 100. |
| **Career Mentor** | A phased roadmap explaining what, why and how. |
| **Jobs & Internships** | Live listings plus government and private portals, with resume matching. |
| **Certificates** | 134 certifications from official providers, filterable by free, free to learn, or paid. |
| **Hackathons** | Live open hackathons in India (Unstop and Devfolio). Registration opens in a new tab. |
| **Calculator** | Standard and scientific modes, with memory, history and keyboard support. |
| **Typing Speed Test** | Choose a level and a time to get an AI passage sized to fit. Reports WPM and accuracy. |
| **Chat** | Connect by Account ID with a request and accept step, then chat, share code, files and links, and pair-program live. |
| **Motivational Buddy** | A warm, encouraging friend to talk to. |

**Code execution:** programs run on the free [Wandbox](https://wandbox.org) sandbox, never on the server. Arena submissions compile once and run every test inside a single sandbox request.

**Arena catalogue:** `node scripts/seed-arena.mjs` regenerates the 2,250 problem titles. Each problem's full statement and tests are generated the first time it is opened.

**Database:** run every file in `supabase/migrations/` in order. The latest is `20261014000000_arena_codex_chat.sql`.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Motion · Supabase Auth, Postgres and Realtime · Gemini (default) or Claude · Monaco editor · Nodemailer (SMTP).

---

**History:** every chat, summary and question set is saved to the user's account. Each tool has a **History** panel with search, and **Ctrl+K** searches everything. To enable it, run [`supabase/migrations/20261013000000_conversations.sql`](supabase/migrations/20261013000000_conversations.sql) once in the SQL editor.

## 1. Run it locally

```bash
cd campus-buddy
npm install
cp .env.example .env.local   # then fill in the values (steps below)
npm run fast                 # fastest: production build, http://localhost:3000
# or: npm run dev            # for editing code (slower: compiles each page on first visit)
```

Without Supabase keys the login page still loads, with a "Setup required" notice.

## 2. Supabase (auth + database)

1. Create a free project at [supabase.com](https://supabase.com).
2. **SQL Editor** → paste and run [`supabase/migrations/20261012000000_profiles_and_account_ids.sql`](supabase/migrations/20261012000000_profiles_and_account_ids.sql).
   This creates the `profiles` table, the Account ID generator, the new-user trigger and Row Level Security.
3. **Project Settings → API Keys**: copy the project URL, the publishable key and the secret key into `.env.local`.
4. **Authentication → URL Configuration**:
   - Site URL: `http://localhost:3000` (your production URL later)
   - Redirect URLs: `http://localhost:3000/**` and `https://YOUR-DOMAIN/**`
5. **Authentication → Emails → Templates**: paste in [`supabase/templates/confirm-signup.html`](supabase/templates/confirm-signup.html) and [`reset-password.html`](supabase/templates/reset-password.html). These links work even when opened on a different device.
6. **Authentication → Emails → SMTP Settings**: turn on custom SMTP using the same credentials as step 5 below. Supabase's built-in mailer only sends a few emails per hour.

### Social sign-in (Google, GitHub, Microsoft)

Turn each one on in **Authentication → Sign In / Providers**. Supabase shows a *Callback URL* there (`https://<ref>.supabase.co/auth/v1/callback`), and each provider needs it:

- **Google**: [Google Cloud Console](https://console.cloud.google.com/apis/credentials) → Create OAuth client ID (Web) → add the callback URL as an *Authorized redirect URI* → copy the Client ID and Secret into Supabase.
- **GitHub**: [GitHub → Settings → Developer settings → OAuth Apps](https://github.com/settings/developers) → New OAuth App → set the callback URL as *Authorization callback URL* → copy the Client ID and Secret.
- **Microsoft**: [Azure Portal → App registrations](https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps) → New registration → set the callback URL as a Web redirect URI → create a client secret → copy the IDs into Supabase's *Azure* provider.

`NEXT_PUBLIC_AUTH_PROVIDERS` controls which buttons appear (`google,github,azure`; `discord`, `linkedin_oidc` and `apple` are also supported).

## 3. Claude API

Create a key at [console.anthropic.com](https://console.anthropic.com) and set `ANTHROPIC_API_KEY`. The default model is **Claude Opus 5.5**. Each tool is tuned separately: low effort for fast chat answers, high effort for code generation. Server-side refusal fallback (`fallbacks: "default"`) is enabled, and the system prompts are cached to keep follow-up turns fast and cheap.

## 4. Account ID email (SMTP)

The welcome email with the Account ID is sent by the app itself, so it works for every sign-up method.

- **Gmail**: turn on 2-Step Verification, create an [App Password](https://myaccount.google.com/apppasswords), then set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER=you@gmail.com`, `SMTP_PASS=<app password>`.
- **Resend** (best with your own domain): `SMTP_HOST=smtp.resend.com`, `SMTP_PORT=465`, `SMTP_USER=resend`, `SMTP_PASS=<API key>`.

## 5. Deploy (Vercel)

1. Push the repo to GitHub, then **Import** it at [vercel.com/new](https://vercel.com/new) and set the *Root Directory* to `campus-buddy`.
2. Add every variable from `.env.local`, with `NEXT_PUBLIC_SITE_URL` set to your Vercel URL.
3. In Supabase, add the production URL to *Site URL* and *Redirect URLs*.

---

## How the Account ID works

- On **every** new `auth.users` row (email, Google, GitHub…), a Postgres trigger creates a profile with an ID like `CB-7K2M-QX9V-4NPD-T8HR`. It is 16 symbols drawn from pgcrypto's CSPRNG using the Crockford Base32 alphabet (no I/L/O/U), which gives **80 bits of entropy**. It is unique-constrained and cannot be edited by users because of column-level grants.
- The welcome email is claimed atomically (`account_email_sent_at IS NULL → now()`), so exactly one email goes out. It is sent right after sign-up, and the OAuth callback, email confirmation and sign-in paths retry it if SMTP had failed earlier.
- Users can sign in with their **email or Account ID**, reveal or copy the ID on their profile, and request it again (rate-limited to once every 2 minutes).

## Security notes

- Sessions are HTTP-only cookies managed by `@supabase/ssr`. `src/proxy.ts` refreshes them and protects every page and API route.
- All AI routes require a signed-in user, and the Claude key never leaves the server.
- Documents are parsed **in the browser** (pdf.js via unpdf, mammoth, SheetJS, JSZip). Only the extracted text, or a scanned PDF/image under 3.2 MB, is sent for analysis, and nothing is stored.
- Chat history lives in the tab's `sessionStorage` and is cleared on sign-out.
- Recommended before a public launch: add per-user rate limits or quotas on `/api/ai/*`, and review the Terms/Privacy text in `src/app/legal/page.tsx`.

## Project layout

```
src/
  proxy.ts                      session refresh + route protection
  app/(auth)/                   login, forgot/reset password (split-screen layout)
  app/(app)/                    dashboard, 23 tools, profile (sidebar shell)
  app/api/ai/*                  streaming Claude routes, one per tool
  app/auth/                     server actions, OAuth callback, email-link confirm
  lib/ai/                       Claude client, prompts, option catalogs
  lib/account.ts                Account ID lookup + idempotent email delivery
  lib/documents/                browser-side document extraction
  components/                   UI kit, chat engine, tools, effects
supabase/                       migration + email templates
```
