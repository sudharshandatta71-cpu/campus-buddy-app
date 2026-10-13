import type { Metadata } from "next";
import { CareerTool } from "@/components/tools/career-tool";

export const metadata: Metadata = { title: "Career Mentor" };

export default async function Page({ searchParams }: PageProps<"/career">) {
  const { c } = await searchParams;
  return <CareerTool openId={typeof c === "string" ? c : undefined} />;
}
