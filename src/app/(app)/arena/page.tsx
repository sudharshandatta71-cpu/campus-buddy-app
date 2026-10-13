import type { Metadata } from "next";
import { ArenaList } from "@/components/arena/arena-list";

export const metadata: Metadata = { title: "Programming Arena" };

export default function Page() {
  return <ArenaList />;
}
