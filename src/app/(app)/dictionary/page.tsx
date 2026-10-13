import type { Metadata } from "next";
import { DictionaryTool } from "@/components/tools/dictionary-tool";

export const metadata: Metadata = { title: "Dictionary" };

export default function Page() {
  return <DictionaryTool />;
}
