"use client";

import { Braces, Bug, Coffee, FileCode, ScanSearch } from "lucide-react";
import { Workspace } from "@/components/chat/workspace";

const SUGGESTIONS = [
  {
    icon: FileCode,
    label: "Python · recursion",
    prompt: `def fib(n):\n    if n <= 1:\n        return n\n    return fib(n - 1) + fib(n - 2)\n\nfor i in range(8):\n    print(fib(i), end=" ")`,
  },
  {
    icon: Bug,
    label: "C · find the bug",
    prompt: `#include <stdio.h>\n\nint main() {\n    int arr[5] = {4, 2, 9, 1, 7};\n    int max = 0;\n    for (int i = 0; i <= 5; i++)\n        if (arr[i] > max) max = arr[i];\n    printf("Max = %d\\n", max)\n    return 0;\n}`,
  },
  {
    icon: Coffee,
    label: "Java · OOP",
    prompt: `class Account {\n    private double balance;\n    void deposit(double amt) { if (amt > 0) balance += amt; }\n    boolean withdraw(double amt) {\n        if (amt <= balance) { balance -= amt; return true; }\n        return false;\n    }\n    double getBalance() { return balance; }\n}\n\npublic class Main {\n    public static void main(String[] args) {\n        Account a = new Account();\n        a.deposit(500);\n        System.out.println(a.withdraw(200) + " " + a.getBalance());\n    }\n}`,
  },
  {
    icon: Braces,
    label: "JavaScript · async",
    prompt: `const wait = (ms) => new Promise((r) => setTimeout(r, ms));\n\nasync function run() {\n  console.log("start");\n  await wait(100);\n  console.log("after wait");\n}\n\nrun();\nconsole.log("end");`,
  },
];

export function CodeExplainerTool({ openId }: { openId?: string }) {
  return (
    <Workspace
      tool="code-explainer"
      openId={openId}
      className="h-[calc(100dvh-4rem)] lg:h-dvh"
      endpoint="/api/ai/code-explain"
      storageKey="cb:code-explainer"
      title="Code Explainer"
      subtitle="Language detection · step-by-step logic · output · errors"
      icon={ScanSearch}
      emptyTitle="Paste code. Understand everything."
      emptySubtitle="Campus Buddy detects the language, walks through the code step by step, explains the logic and algorithm, shows the output and lists any errors with fixes."
      suggestions={SUGGESTIONS}
      placeholder="Paste your code here (any language)…"
      composerMode="code"
      maxChars={60000}
      messageOptions={{ thinkingLabel: "Reading your code", userVariant: "code", allowCodeDownload: true }}
    />
  );
}
