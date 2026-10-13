import type { Metadata } from "next";
import { ArenaProblem } from "@/components/arena/arena-problem";

export const metadata: Metadata = { title: "Programming Arena" };

export default async function Page({ params }: PageProps<"/arena/[id]">) {
  const { id } = await params;
  return <ArenaProblem key={id} id={Number(id)} />;
}
