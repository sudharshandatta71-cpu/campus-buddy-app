"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { LayoutDashboard, LogOut, Menu, Search, TrendingUp, UserRound, X } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Aurora } from "@/components/fx/aurora";
import { FEATURES, FEATURE_GROUPS } from "@/components/app/features";
import { Avatar } from "@/components/app/avatar";
import { CopyAccountId } from "@/components/app/copy-account-id";
import { signOut } from "@/app/auth/actions";
import { GlobalHistorySearch } from "@/components/history/history-panel";
import { cn } from "@/lib/utils";

export type ShellUser = { name: string; email: string; avatarUrl: string | null; accountId: string | null };

type NavItem = { href: string; title: string; icon: typeof LayoutDashboard };
const NAV: NavItem[] = [
  { href: "/dashboard", title: "Dashboard", icon: LayoutDashboard },
  { href: "/performance", title: "Performance", icon: TrendingUp },
  ...FEATURES.map((f) => ({ href: f.href, title: f.title, icon: f.icon })),
];
const NAV_SECTIONS: { label: string; items: NavItem[] }[] = [
  { label: "Home", items: [NAV[0], NAV[1]] },
  ...FEATURE_GROUPS.map((g) => ({
    label: g,
    items: FEATURES.filter((f) => f.group === g).map((f) => ({ href: f.href, title: f.title, icon: f.icon })),
  })),
];

function SidebarContent({ user, onNavigate, onSearch }: { user: ShellUser; onNavigate?: () => void; onSearch: () => void }) {
  const pathname = usePathname();

  return (
    <div className="grain relative flex h-full flex-col overflow-hidden bg-[linear-gradient(180deg,#4a0b16_0%,#2e060d_55%,#1f0408_100%)] text-beige-100">
      <Aurora className="opacity-40" />
      <div className="relative z-10 flex h-full flex-col">
        <div className="px-6 pt-7 pb-6">
          <Link href="/dashboard" onClick={onNavigate} aria-label="Campus Buddy home">
            <Logo tone="light" />
          </Link>
        </div>

        <div className="px-3.5 pb-4">
          <button
            onClick={onSearch}
            className="flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.07] px-3.5 text-[13.5px] text-beige-200/75 transition hover:bg-white/[0.12] hover:text-beige-50"
          >
            <Search className="size-4" />
            <span className="flex-1 text-left">Search all chats</span>
            <kbd className="rounded-md border border-white/15 px-1.5 py-0.5 font-mono text-[10px] text-beige-300/60">Ctrl K</kbd>
          </button>
        </div>
        <nav className="scroll-thin flex-1 overflow-y-auto px-3.5" aria-label="Main">
          {NAV_SECTIONS.map((section) => (
            <div key={section.label} className="mb-3">
          <p className="px-3 pb-1.5 text-[10.5px] font-bold tracking-[0.22em] text-beige-300/45 uppercase">{section.label}</p>
          <ul className="space-y-0.5">
            {section.items.map((item, i) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <motion.li
                  key={item.href}
                  initial={{ opacity: 0, x: -14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.03 + i * 0.03, duration: 0.3 }}
                >
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-2xl px-3 py-2 text-[13.5px] font-medium transition-colors duration-200",
                      active ? "text-white" : "text-beige-200/70 hover:bg-white/[0.05] hover:text-beige-50",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-active"
                        className="absolute inset-0 rounded-2xl border border-white/10 bg-[linear-gradient(110deg,rgb(255_255_255/0.14),rgb(255_255_255/0.04))] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]"
                        transition={{ type: "spring", stiffness: 380, damping: 34 }}
                      >
                        <span className="absolute top-1/2 -left-3.5 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-gold-300 to-gold-500 shadow-[0_0_12px_rgb(240_212_154/0.8)]" />
                      </motion.span>
                    )}
                    <span
                      className={cn(
                        "relative grid size-7 place-items-center rounded-lg transition-all duration-300",
                        active
                          ? "bg-gradient-to-br from-gold-300 to-gold-500 text-maroon-900 shadow-[0_4px_14px_-2px_rgb(226_184_106/0.6)]"
                          : "bg-white/[0.06] text-beige-200/80 group-hover:scale-105 group-hover:bg-white/10",
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="relative">{item.title}</span>
                  </Link>
                </motion.li>
              );
            })}
          </ul>
            </div>
          ))}
        </nav>

        <div className="p-3.5">
          <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-3 backdrop-blur-xl">
            <Link
              href="/profile"
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-2xl p-1.5 transition hover:bg-white/[0.06]",
                pathname === "/profile" && "bg-white/[0.08]",
              )}
            >
              <Avatar name={user.name} src={user.avatarUrl} className="size-10 ring-2 ring-gold-300/40" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-semibold text-beige-50">{user.name}</span>
                <span className="block truncate text-[11px] text-beige-300/55">{user.email}</span>
              </span>
              <UserRound className="size-4 text-beige-300/50" />
            </Link>
            {user.accountId && (
              <div className="mt-1.5 flex items-center gap-1.5 rounded-xl bg-black/20 py-1 pr-1 pl-2.5" title="Your unique Account ID">
                <span className="text-[9px] font-bold tracking-[0.14em] text-beige-300/50 uppercase">ID</span>
                <span className="min-w-0 flex-1 font-mono text-[11px] font-semibold tracking-tight whitespace-nowrap text-gold-300">{user.accountId}</span>
                <CopyAccountId accountId={user.accountId} className="size-6 text-beige-300/60 hover:bg-white/10 hover:text-beige-50" />
              </div>
            )}
            <form action={signOut} className="mt-1.5">
              <button
                type="submit"
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-3 py-2 text-[13px] font-semibold text-beige-200/75 transition hover:bg-maroon-500/25 hover:text-white"
              >
                <LogOut className="size-4" /> Sign out
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AppShell({ user, children }: { user: ShellUser; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const current = NAV.find((n) => pathname === n.href || pathname.startsWith(`${n.href}/`));

  return (
    <div className="min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-40 hidden w-[272px] lg:block">
        <SidebarContent user={user} onSearch={() => setSearchOpen(true)} />
      </aside>

      {/* Mobile top bar */}
      <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between border-b border-maroon-900/10 bg-beige-100/80 px-4 backdrop-blur-xl lg:hidden">
        <button
          onClick={() => setOpen(true)}
          className="grid size-10 place-items-center rounded-xl text-maroon-900 transition hover:bg-maroon-900/5"
          aria-label="Open menu"
        >
          <Menu className="size-5" />
        </button>
        <span className="truncate px-2 font-display text-lg font-semibold text-maroon-900">{current?.title ?? "Campus Buddy"}</span>
        <Link href="/profile" aria-label="Your profile">
          <Avatar name={user.name} src={user.avatarUrl} className="size-9" />
        </Link>
      </header>

      {/* Mobile drawer */}
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              className="fixed inset-0 z-50 bg-maroon-950/50 backdrop-blur-sm lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 w-[290px] max-w-[85vw] shadow-2xl lg:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
            >
              <SidebarContent
                user={user}
                onNavigate={() => setOpen(false)}
                onSearch={() => {
                  setOpen(false);
                  setSearchOpen(true);
                }}
              />
              <button
                onClick={() => setOpen(false)}
                className="absolute top-6 right-4 z-20 grid size-9 place-items-center rounded-xl text-beige-100 hover:bg-white/10"
                aria-label="Close menu"
              >
                <X className="size-5" />
              </button>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <GlobalHistorySearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelect={(it) => router.push(`/${it.tool}?c=${it.id}`)}
      />

      <main className="relative lg:pl-[272px] print:pl-0">{children}</main>
    </div>
  );
}
