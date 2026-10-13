export const ARENA_TOPICS = [
  "Arrays",
  "Strings",
  "Hash Tables",
  "Two Pointers",
  "Sliding Window",
  "Prefix Sums",
  "Sorting",
  "Binary Search",
  "Stacks",
  "Queues & Deques",
  "Linked Lists",
  "Recursion & Backtracking",
  "Binary Trees",
  "Binary Search Trees",
  "Heaps & Priority Queues",
  "Graphs (BFS & DFS)",
  "Shortest Paths",
  "Union-Find",
  "Greedy",
  "Dynamic Programming",
  "Bit Manipulation",
  "Math & Number Theory",
  "Matrices & Grids",
  "Tries & String Matching",
  "Intervals & Simulation",
];

export const PER_DIFFICULTY = 750;

export type Difficulty = "easy" | "medium" | "hard";

export const DIFFICULTY_STYLE: Record<Difficulty, { label: string; text: string; bg: string; ring: string }> = {
  easy: { label: "Easy", text: "text-emerald-700", bg: "bg-emerald-50 text-emerald-700 border-emerald-200", ring: "#10b981" },
  medium: { label: "Medium", text: "text-amber-700", bg: "bg-amber-50 text-amber-700 border-amber-200", ring: "#e2b86a" },
  hard: { label: "Hard", text: "text-maroon-600", bg: "bg-maroon-50 text-maroon-700 border-maroon-200", ring: "#b02a3e" },
};

/** Languages the Arena judge supports (same order as the language picker). */
export const ARENA_LANGUAGES = [
  "python",
  "cpp",
  "java",
  "c",
  "javascript",
  "typescript",
  "csharp",
  "go",
  "rust",
  "ruby",
  "php",
  "perl",
  "lua",
  "haskell",
  "r",
  "julia",
  "bash",
];

export const VERDICT_LABEL: Record<string, string> = {
  accepted: "Accepted",
  wrong_answer: "Wrong Answer",
  runtime_error: "Runtime Error",
  compile_error: "Compilation Error",
  time_limit: "Time Limit Exceeded",
};
