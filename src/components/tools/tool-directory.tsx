"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

type Tool = { name: string; url: string; domain: string; tagline: string; category: Category };
type Category = "AI app builders" | "AI coding" | "Design" | "Backend & database" | "Deploy & hosting";

const TOOLS: Tool[] = [
  { name: "Base44", url: "https://base44.com", domain: "base44.com", tagline: "Build full apps from a prompt", category: "AI app builders" },
  { name: "Lovable", url: "https://lovable.dev", domain: "lovable.dev", tagline: "AI full-stack app builder", category: "AI app builders" },
  { name: "Bolt", url: "https://bolt.new", domain: "bolt.new", tagline: "Prompt, run & deploy web apps", category: "AI app builders" },
  { name: "Replit", url: "https://replit.com", domain: "replit.com", tagline: "Cloud IDE with Replit Agent", category: "AI app builders" },
  { name: "Manus", url: "https://manus.im", domain: "manus.im", tagline: "Autonomous general AI agent", category: "AI app builders" },
  { name: "v0", url: "https://v0.app", domain: "v0.app", tagline: "Generate UIs & apps by Vercel", category: "AI app builders" },
  { name: "Firebase Studio", url: "https://firebase.studio", domain: "firebase.studio", tagline: "Google's AI app workspace", category: "AI app builders" },
  { name: "Google AI Studio", url: "https://aistudio.google.com", domain: "aistudio.google.com", tagline: "Prototype with Gemini", category: "AI app builders" },

  { name: "Cursor", url: "https://cursor.com", domain: "cursor.com", tagline: "The AI code editor", category: "AI coding" },
  { name: "Claude Code", url: "https://claude.com/product/claude-code", domain: "claude.com", tagline: "Agentic coding by Anthropic", category: "AI coding" },
  { name: "Freebuff", url: "https://freebuff.com", domain: "freebuff.com", tagline: "Free AI coding agent", category: "AI coding" },
  { name: "Windsurf", url: "https://windsurf.com", domain: "windsurf.com", tagline: "Agentic AI IDE", category: "AI coding" },
  { name: "GitHub Copilot", url: "https://github.com/features/copilot", domain: "github.com", tagline: "AI pair programmer", category: "AI coding" },
  { name: "VS Code", url: "https://code.visualstudio.com", domain: "code.visualstudio.com", tagline: "Free code editor", category: "AI coding" },

  { name: "Figma", url: "https://www.figma.com", domain: "figma.com", tagline: "Collaborative UI design", category: "Design" },
  { name: "Canva", url: "https://www.canva.com", domain: "canva.com", tagline: "Logos, graphics & mockups", category: "Design" },
  { name: "Framer", url: "https://www.framer.com", domain: "framer.com", tagline: "Design & publish websites", category: "Design" },
  { name: "Stitch", url: "https://stitch.withgoogle.com", domain: "stitch.withgoogle.com", tagline: "AI UI design by Google", category: "Design" },
  { name: "Dribbble", url: "https://dribbble.com", domain: "dribbble.com", tagline: "Design inspiration", category: "Design" },

  { name: "Supabase", url: "https://supabase.com", domain: "supabase.com", tagline: "Postgres, auth & storage", category: "Backend & database" },
  { name: "Firebase", url: "https://firebase.google.com", domain: "firebase.google.com", tagline: "Google's app backend", category: "Backend & database" },
  { name: "MongoDB Atlas", url: "https://www.mongodb.com/atlas", domain: "mongodb.com", tagline: "Cloud document database", category: "Backend & database" },
  { name: "Neon", url: "https://neon.com", domain: "neon.com", tagline: "Serverless Postgres", category: "Backend & database" },
  { name: "Clerk", url: "https://clerk.com", domain: "clerk.com", tagline: "Drop-in authentication", category: "Backend & database" },

  { name: "GitHub", url: "https://github.com", domain: "github.com", tagline: "Host code & collaborate", category: "Deploy & hosting" },
  { name: "Vercel", url: "https://vercel.com", domain: "vercel.com", tagline: "Deploy frontends instantly", category: "Deploy & hosting" },
  { name: "Netlify", url: "https://www.netlify.com", domain: "netlify.com", tagline: "Build & host websites", category: "Deploy & hosting" },
  { name: "Render", url: "https://render.com", domain: "render.com", tagline: "Web services & databases", category: "Deploy & hosting" },
  { name: "Railway", url: "https://railway.com", domain: "railway.com", tagline: "Deploy apps in clicks", category: "Deploy & hosting" },
  { name: "Cloudflare Pages", url: "https://pages.cloudflare.com", domain: "cloudflare.com", tagline: "Fast global hosting", category: "Deploy & hosting" },
];

const CATEGORIES = ["All", "AI app builders", "AI coding", "Design", "Backend & database", "Deploy & hosting"] as const;

function ToolLogo({ tool }: { tool: Tool }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-2xl border border-maroon-900/8 bg-white shadow-soft transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6">
      {failed ? (
        <span className="font-display text-lg font-bold text-maroon-700">{tool.name[0]}</span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- official favicons from each product's own domain
        <img
          src={`https://www.google.com/s2/favicons?domain=${tool.domain}&sz=128`}
          alt={`${tool.name} logo`}
          width={30}
          height={30}
          loading="lazy"
          className="size-[30px] object-contain"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}

export function ToolDirectory() {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("All");
  const visible = category === "All" ? TOOLS : TOOLS.filter((t) => t.category === category);

  return (
    <section className="mx-auto max-w-[1380px] px-4 pt-14 pb-16 sm:px-8 lg:px-12" aria-labelledby="tools-heading">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-bold tracking-[0.2em] text-maroon-500 uppercase">Build & ship</p>
          <h2 id="tools-heading" className="mt-1 font-display text-3xl font-semibold tracking-tight text-maroon-900">
            Tools to bring your website to life
          </h2>
          <p className="mt-1.5 max-w-xl text-[14px] text-ink-500">
            Paste your AI Build Prompt into a builder, design in Figma or Canva, store data in Supabase or Firebase, and ship
            on Vercel, Netlify or Render. Each card opens the official site.
          </p>
        </div>
      </div>

      <div className="scroll-thin -mx-1 mt-6 flex gap-2 overflow-x-auto px-1 pb-2" role="tablist" aria-label="Filter tools">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            role="tab"
            aria-selected={category === c}
            onClick={() => setCategory(c)}
            className={cn(
              "relative h-9 shrink-0 cursor-pointer rounded-full px-4 text-[13px] font-semibold transition-colors duration-300",
              category === c ? "text-beige-50" : "border border-maroon-900/12 bg-white/70 text-ink-600 hover:text-maroon-800",
            )}
          >
            {category === c && (
              <motion.span
                layoutId="tool-cat"
                className="absolute inset-0 rounded-full bg-gradient-to-br from-maroon-600 to-maroon-800 shadow-[0_6px_16px_-6px_rgb(122_21_38/0.7)]"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative">{c}</span>
          </button>
        ))}
      </div>

      <motion.div layout className="mt-5 grid grid-cols-1 gap-3.5 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <AnimatePresence mode="popLayout" initial={false}>
          {visible.map((tool, i) => (
            <motion.a
              key={tool.name}
              layout
              href={tool.url}
              target="_blank"
              rel="noopener noreferrer"
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0, transition: { delay: Math.min(i * 0.025, 0.3) } }}
              exit={{ opacity: 0, scale: 0.92 }}
              whileHover={{ y: -4 }}
              className="group relative flex items-center gap-3.5 overflow-hidden rounded-3xl border border-maroon-900/10 bg-beige-50/90 p-3.5 shadow-soft transition-[box-shadow,border-color] duration-300 hover:border-maroon-500/30 hover:shadow-lift focus-visible:ring-4 focus-visible:ring-maroon-500/25 focus-visible:outline-none"
            >
              <span
                aria-hidden
                className="absolute inset-0 bg-[radial-gradient(240px_circle_at_0%_50%,rgb(176_42_62/0.08),transparent_70%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100"
              />
              <ToolLogo tool={tool} />
              <span className="relative min-w-0 flex-1">
                <span className="block truncate text-[14.5px] font-bold text-ink-900">{tool.name}</span>
                <span className="block truncate text-[12.5px] text-ink-500">{tool.tagline}</span>
              </span>
              <ArrowUpRight className="relative size-4 shrink-0 text-ink-400 transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-maroon-600" />
            </motion.a>
          ))}
        </AnimatePresence>
      </motion.div>
    </section>
  );
}
