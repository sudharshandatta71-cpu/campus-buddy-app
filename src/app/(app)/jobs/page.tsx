import type { Metadata } from "next";
import { JobsTool } from "@/components/tools/jobs-tool";

export const metadata: Metadata = { title: "Jobs & Internships" };

export default async function Page({ searchParams }: PageProps<"/jobs">) {
  const { c } = await searchParams;
  return <JobsTool openId={typeof c === "string" ? c : undefined} />;
}
