"use client";

import { motion } from "motion/react";

/** Re-mounts on every navigation inside the app: a quick fade so pages feel instant. */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15, ease: "easeOut" }}>
      {children}
    </motion.div>
  );
}
