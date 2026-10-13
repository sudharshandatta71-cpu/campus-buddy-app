import type { Metadata } from "next";
import { CalculatorTool } from "@/components/tools/calculator-tool";

export const metadata: Metadata = { title: "Calculator" };

export default function Page() {
  return <CalculatorTool />;
}
