import type { Metadata } from "next";
import { PerformanceTool } from "@/components/tools/performance-tool";

export const metadata: Metadata = { title: "Performance" };

export default function Page() {
  return <PerformanceTool />;
}
