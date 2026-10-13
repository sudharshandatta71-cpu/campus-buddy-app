import type { Metadata } from "next";
import { LibraryTool } from "@/components/tools/library-tool";

export const metadata: Metadata = { title: "E-Book Library" };

export default async function Page({ searchParams }: PageProps<"/library">) {
  const { q } = await searchParams;
  return <LibraryTool initialQuery={typeof q === "string" ? q.slice(0, 160) : undefined} />;
}
