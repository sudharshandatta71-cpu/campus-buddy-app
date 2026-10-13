import type { Metadata } from "next";
import { QuizTool } from "@/components/tools/quiz-tool";

export const metadata: Metadata = { title: "Doc-to-Questions Generator" };

export default async function QuizPage({ searchParams }: PageProps<"/quiz">) {
  const { c } = await searchParams;
  return <QuizTool openId={typeof c === "string" ? c : undefined} />;
}
