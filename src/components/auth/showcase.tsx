"use client";

import { Fragment, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { KeyRound, LockKeyhole, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Aurora, GridPattern } from "@/components/fx/aurora";
import { FEATURES } from "@/components/app/features";

const HEADLINE = ["Learn", "smarter.", "Build", "faster.", "Score", "higher."];

function Typewriter({ text, delay = 0 }: { text: string; delay?: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let i = 0;
    let interval: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      interval = setInterval(() => {
        i += 1;
        setShown(i);
        if (i >= text.length && interval) clearInterval(interval);
      }, 22);
    }, delay);
    return () => {
      clearTimeout(start);
      if (interval) clearInterval(interval);
    };
  }, [text, delay]);
  return (
    <>
      {text.slice(0, shown)}
      {shown < text.length && <span className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[2px] animate-caret bg-gold-300" />}
    </>
  );
}

export function AuthShowcase() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setIndex((i) => (i + 1) % FEATURES.length), 4200);
    return () => clearInterval(t);
  }, []);
  const feature = FEATURES[index];
  const Icon = feature.icon;

  return (
    <div className="grain relative flex h-full flex-col overflow-hidden bg-[radial-gradient(120%_80%_at_0%_0%,#7a1526_0%,#430a14_45%,#26040a_100%)] p-10 text-beige-50 xl:p-14">
      <Aurora />
      <GridPattern light />

      {/* Orbiting ring */}
      <div aria-hidden className="absolute top-1/2 left-1/2 size-[680px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.06]" />
      <div aria-hidden className="absolute top-1/2 left-1/2 size-[480px] -translate-x-1/2 -translate-y-1/2 animate-spin-slow rounded-full border border-dashed border-gold-300/15" />

      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="relative z-10">
        <Logo tone="light" />
      </motion.div>

      <div className="relative z-10 mt-auto mb-auto max-w-xl py-10">
        <h1 className="font-display text-5xl leading-[1.04] font-semibold tracking-tight xl:text-[4.1rem]">
          {HEADLINE.map((word, i) => (
            <Fragment key={word + i}>
              <motion.span
                initial={{ opacity: 0, y: 28, filter: "blur(10px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ delay: 0.15 + i * 0.09, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className={i % 2 === 1 ? "text-gradient-cream inline-block pr-[0.08em] italic" : "mr-[0.25em] inline-block"}
              >
                {word}
              </motion.span>
              {i % 2 === 1 && <br />}
            </Fragment>
          ))}
        </h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.9, duration: 0.8 }}
          className="mt-6 max-w-md text-[15px] leading-relaxed text-beige-200/80"
        >
          23 study tools in one beautiful workspace — from instant answers and flawless code to complete
          website blueprints and exam-ready question papers.
        </motion.p>

        {/* Live feature preview */}
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 1.05, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="relative mt-10 max-w-md"
        >
          <div className="absolute -inset-px rounded-[26px] bg-gradient-to-br from-gold-300/40 via-white/10 to-maroon-400/30" />
          <div className="relative overflow-hidden rounded-[25px] bg-maroon-950/55 p-5 shadow-2xl backdrop-blur-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex gap-1.5">
                {FEATURES.map((f, i) => (
                  <button
                    key={f.slug}
                    onClick={() => setIndex(i)}
                    aria-label={`Show ${f.title}`}
                    className="group relative h-1.5 w-7 overflow-hidden rounded-full bg-white/15"
                  >
                    {i === index && (
                      <motion.span
                        layoutId="showcase-progress"
                        className="absolute inset-0 rounded-full bg-gold-300"
                        transition={{ type: "spring", stiffness: 400, damping: 35 }}
                      />
                    )}
                  </button>
                ))}
              </div>
              <span className="text-[11px] font-semibold tracking-[0.2em] text-beige-300/70 uppercase">Live preview</span>
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={feature.slug}
                initial={{ opacity: 0, x: 24, filter: "blur(6px)" }}
                animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: -24, filter: "blur(6px)" }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-gold-300 to-gold-500 text-maroon-900 shadow-lg">
                    <Icon className="size-5" />
                  </span>
                  <div>
                    <p className="font-display text-lg leading-tight">{feature.title}</p>
                    <p className="text-[12.5px] text-beige-300/70">{feature.description}</p>
                  </div>
                </div>
                <div className="mt-4 space-y-2.5 font-mono text-[12.5px]">
                  <div className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-md bg-white/12 px-3.5 py-2 text-beige-100">
                    {feature.demo.prompt}
                  </div>
                  <div className="min-h-[3.2rem] w-fit max-w-[92%] rounded-2xl rounded-bl-md border border-gold-300/20 bg-maroon-900/60 px-3.5 py-2 text-gold-300">
                    <Typewriter key={feature.slug} text={feature.demo.reply} delay={350} />
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.4 }}
        className="relative z-10 flex flex-wrap gap-x-6 gap-y-2 text-[12px] font-medium text-beige-300/75"
      >
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="size-4 text-gold-300" /> Encrypted sessions
        </span>
        <span className="inline-flex items-center gap-1.5">
          <KeyRound className="size-4 text-gold-300" /> 80-bit unique Account IDs
        </span>
        <span className="inline-flex items-center gap-1.5">
          <LockKeyhole className="size-4 text-gold-300" /> Row-level data security
        </span>
      </motion.div>
    </div>
  );
}
