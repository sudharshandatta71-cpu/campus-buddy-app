"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Binary, CodeXml, Database, Gamepad2, Network } from "lucide-react";
import { Workspace } from "@/components/chat/workspace";
import { LanguagePicker } from "@/components/tools/language-picker";
import { LANGUAGES, type Language } from "@/lib/ai/catalog";
import { session } from "@/lib/utils";

const SUGGESTIONS = [
  { icon: Binary, label: "Algorithms", prompt: "Implement merge sort and print the sorted result for a sample array." },
  { icon: Database, label: "Data structures", prompt: "Build a linked list with insert, delete, search and display operations." },
  { icon: Gamepad2, label: "Mini project", prompt: "Create a console-based tic-tac-toe game for two players." },
  { icon: Network, label: "Real-world task", prompt: "Read a CSV of student marks and print each student's grade and the class average." },
];

const STORE = "cb:code-generator:language";

export function CodeGeneratorTool({ openId }: { openId?: string }) {
  const [language, setLanguage] = useState<Language>("Python");
  const languageRef = useRef(language);

  useEffect(() => {
    const saved = session.get<Language>(STORE);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore the tab's last choice
    if (saved && (LANGUAGES as readonly string[]).includes(saved)) setLanguage(saved);
  }, []);

  useEffect(() => {
    languageRef.current = language;
    session.set(STORE, language);
  }, [language]);

  const getMeta = useCallback(() => ({ language: languageRef.current }), []);

  return (
    <Workspace
      tool="code-generator"
      openId={openId}
      className="h-[calc(100dvh-4rem)] lg:h-dvh"
      endpoint="/api/ai/code-generate"
      storageKey="cb:code-generator"
      title="AI Code Generator"
      subtitle="Pick a language, describe it, refine until perfect"
      icon={CodeXml}
      emptyTitle="What should we build?"
      emptySubtitle="Choose a language below, describe the program in detail, and get complete, runnable code. Ask for changes anytime — the code is redesigned to match."
      suggestions={SUGGESTIONS}
      placeholder={`Describe the ${language} program you need…`}
      maxChars={20000}
      getMeta={getMeta}
      accessory={<LanguagePicker value={language} onChange={setLanguage} />}
      messageOptions={{ thinkingLabel: `Writing ${language} code`, allowCodeDownload: true }}
    />
  );
}
