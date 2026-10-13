// Option lists shared by the UI and the API routes.

export const LANGUAGES = [
  "Python", "Java", "C", "C++", "JavaScript", "TypeScript", "C#", "Go", "Rust", "Kotlin",
  "Swift", "PHP", "Ruby", "Dart", "SQL", "R", "MATLAB", "Bash", "HTML & CSS", "Scala",
  "Perl", "Lua", "Haskell", "Julia", "Assembly (x86-64)", "Solidity",
] as const;
export type Language = (typeof LANGUAGES)[number];

export const QUESTION_TYPES = {
  mcq: { label: "MCQ", hint: "4 options, one correct" },
  very_short: { label: "Very short", hint: "One word or line" },
  short: { label: "Short", hint: "2–4 sentences" },
  long: { label: "Long", hint: "Detailed answers" },
  mixed: { label: "Mixed", hint: "A balanced blend" },
} as const;
export type QuestionType = keyof typeof QUESTION_TYPES;

export const DIFFICULTIES = ["easy", "medium", "hard", "mixed"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const QUESTION_COUNTS = [5, 10, 15, 20, 25, 30, 40, 50] as const;
/** Long answers are expensive to generate, so they are capped lower. */
export const maxQuestionsFor = (type: QuestionType) => (type === "long" ? 25 : 50);

export const SUMMARY_LENGTHS = {
  brief: { label: "Brief", hint: "Essentials only" },
  standard: { label: "Standard", hint: "Balanced" },
  detailed: { label: "Detailed", hint: "Thorough notes" },
} as const;
export type SummaryLength = keyof typeof SUMMARY_LENGTHS;

export type QuizQuestion = {
  type: "mcq" | "very_short" | "short" | "long";
  difficulty: "easy" | "medium" | "hard";
  topic: string;
  question: string;
  options: string[];
  correct_option: number;
  answer: string;
  explanation: string;
};
export type QuizSet = { title: string; questions: QuizQuestion[] };
