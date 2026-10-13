export type PasswordCheck = { id: string; label: string; test: (pw: string) => boolean };

export const PASSWORD_CHECKS: PasswordCheck[] = [
  { id: "length", label: "at least 8 characters", test: (pw) => pw.length >= 8 },
  { id: "upper", label: "an uppercase letter", test: (pw) => /[A-Z]/.test(pw) },
  { id: "lower", label: "a lowercase letter", test: (pw) => /[a-z]/.test(pw) },
  { id: "number", label: "a number", test: (pw) => /\d/.test(pw) },
  { id: "symbol", label: "a symbol", test: (pw) => /[^A-Za-z0-9]/.test(pw) },
];

export function passwordIssues(pw: string) {
  return PASSWORD_CHECKS.filter((c) => !c.test(pw)).map((c) => c.label);
}

/** 0–4 strength score used by the meter. */
export function passwordScore(pw: string) {
  if (!pw) return 0;
  const passed = PASSWORD_CHECKS.filter((c) => c.test(pw)).length;
  let score = passed >= 5 ? 3 : passed >= 4 ? 2 : passed >= 2 ? 1 : 0;
  if (passed === 5 && pw.length >= 12) score = 4;
  return score;
}
