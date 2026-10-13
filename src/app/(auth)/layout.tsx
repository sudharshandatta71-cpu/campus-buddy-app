import { AuthShowcase } from "@/components/auth/showcase";
import { Aurora } from "@/components/fx/aurora";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.08fr_1fr]">
      <aside className="sticky top-0 hidden h-dvh lg:block">
        <AuthShowcase />
      </aside>
      <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10 sm:px-8">
        <Aurora tone="beige" className="opacity-80" />
        <div className="relative z-10 w-full max-w-[460px]">{children}</div>
      </main>
    </div>
  );
}
