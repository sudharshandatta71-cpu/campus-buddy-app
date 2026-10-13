import { cn } from "@/lib/utils";

/** Slow-drifting luminous blobs. Pure CSS, GPU friendly, respects reduced motion. */
export function Aurora({ className, tone = "maroon" }: { className?: string; tone?: "maroon" | "beige" }) {
  const blobs =
    tone === "maroon"
      ? ["bg-maroon-500/55", "bg-gold-400/30", "bg-maroon-300/35", "bg-maroon-700/70"]
      : ["bg-maroon-300/25", "bg-gold-300/35", "bg-maroon-200/30", "bg-beige-400/40"];

  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div className={cn("absolute -top-1/4 -left-1/4 size-[70%] rounded-full blur-[90px] animate-aurora", blobs[0])} />
      <div
        className={cn("absolute top-1/3 -right-1/4 size-[60%] rounded-full blur-[100px] animate-aurora", blobs[1])}
        style={{ animationDelay: "-6s", animationDuration: "22s" }}
      />
      <div
        className={cn("absolute -bottom-1/3 left-1/5 size-[65%] rounded-full blur-[110px] animate-aurora", blobs[2])}
        style={{ animationDelay: "-11s", animationDuration: "26s" }}
      />
      <div
        className={cn("absolute top-1/4 left-1/3 size-[35%] rounded-full blur-[80px] animate-aurora", blobs[3])}
        style={{ animationDelay: "-3s", animationDuration: "16s" }}
      />
    </div>
  );
}

/** Faint academic grid that fades toward the edges. */
export function GridPattern({ className, light }: { className?: string; light?: boolean }) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0", className)}
      style={{
        backgroundImage: `linear-gradient(${light ? "rgb(255 255 255 / 0.06)" : "rgb(122 21 38 / 0.06)"} 1px, transparent 1px), linear-gradient(90deg, ${light ? "rgb(255 255 255 / 0.06)" : "rgb(122 21 38 / 0.06)"} 1px, transparent 1px)`,
        backgroundSize: "44px 44px",
        maskImage: "radial-gradient(ellipse at center, black 30%, transparent 75%)",
        WebkitMaskImage: "radial-gradient(ellipse at center, black 30%, transparent 75%)",
      }}
    />
  );
}
