import type { Metadata } from "next";
import { HackathonsTool } from "@/components/tools/hackathons-tool";

export const metadata: Metadata = { title: "Hackathons" };

export default function Page() {
  return <HackathonsTool />;
}
