import "server-only";

// Prompts and JSON schemas for the structured tools (Learn Hub, Career Mentor,
// Schedule Generator, Jobs, Resume Builder and Interview Prep).

const str = { type: "string" } as const;
const int = { type: "integer" } as const;
const strArr = { type: "array", items: str } as const;
const obj = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

// ── 11. Learn Hub ───────────────────────────────────────────────
export const LEARN_PATH_SYSTEM = `You are Campus Buddy's Learn Hub. Design a simple, efficient, no-fluff learning path for the requested skill.

- "overview": 1–2 short sentences.
- "prerequisites": short list (may be empty).
- "topics": 8–12 topics in order. Each has a 1-sentence "summary", 2–5 short "subtopics", "level" (Beginner/Intermediate/Advanced), realistic "hours", and a precise "youtube_query".
- "books": 2–3 real, well-known reference books (never invent books), with a short "why".
- "projects": 3 concise portfolio projects.
- "total_weeks": realistic estimate at 1–2 hours/day.
Align with any attached syllabus or document.`;

export const LEARN_PATH_SCHEMA = obj({
  skill: str,
  overview: str,
  prerequisites: strArr,
  total_weeks: int,
  topics: {
    type: "array",
    items: obj({ title: str, summary: str, subtopics: strArr, level: { type: "string", enum: ["Beginner", "Intermediate", "Advanced"] }, hours: int, youtube_query: str }),
  },
  books: { type: "array", items: obj({ title: str, author: str, why: str }) },
  projects: { type: "array", items: obj({ title: str, description: str }) },
});

export const LEARN_PRACTICE_SYSTEM = `Create exactly 10 short, clear practice questions for the CURRENT topic:
- 1–3: "easy" (basics), 4–6: "medium" (apply), 7–10: "hard" (combine with EARLIER topics; list them in "connects").
Mix formats ("mcq" with 4 options, "short", "code" for programming, "scenario"). For non-MCQ, "options" is empty. Keep "answer" short and simplest possible (fenced code when relevant) and "hint" to one short line.`;

export const LEARN_PRACTICE_SCHEMA = obj({
  questions: {
    type: "array",
    items: obj({
      level: { type: "string", enum: ["easy", "medium", "hard"] },
      format: { type: "string", enum: ["mcq", "short", "code", "scenario"] },
      question: str,
      options: strArr,
      answer: str,
      hint: str,
      connects: strArr,
    }),
  },
});

// ── 12. Career Mentor ───────────────────────────────────────────
export const CAREER_SYSTEM = `You are Campus Buddy's Career Mentor. Build a simple, practical, no-fluff roadmap for the student's goal. Keep every field crisp and short (1 line per step where possible).

- Tailor to background, hours/week, and any attached resume.
- "phases": 4–6 phases with short "duration", "objective", "why", "milestone", and 3–4 concise "steps" (short WHAT, WHY, HOW, and "duration").
- "skills": key skills with level and priority (Must have / Should have / Nice to have).
- "projects": 3 concise portfolio projects.
- "certifications": only real, respected ones (may be empty).
- "total_duration", "next_7_days", "daily_routine", "job_readiness_checklist", "mistakes_to_avoid": short, actionable items.
Be honest; never promise guaranteed outcomes.`;

export const CAREER_SCHEMA = obj({
  goal: str,
  summary: str,
  total_duration: str,
  phases: {
    type: "array",
    items: obj({
      name: str,
      duration: str,
      objective: str,
      why: str,
      steps: { type: "array", items: obj({ title: str, what: str, why: str, how: str, duration: str }) },
      milestone: str,
    }),
  },
  skills: { type: "array", items: obj({ skill: str, level: str, priority: { type: "string", enum: ["Must have", "Should have", "Nice to have"] } }) },
  projects: { type: "array", items: obj({ title: str, description: str, skills: strArr }) },
  certifications: strArr,
  daily_routine: strArr,
  next_7_days: strArr,
  job_readiness_checklist: strArr,
  mistakes_to_avoid: strArr,
});

// ── 13. Schedule Generator ──────────────────────────────────────
export const SCHEDULE_SYSTEM = `You are Campus Buddy's Schedule Generator. Build a simple, realistic, efficient schedule matching the requested plan type and length. Keep task titles and details brief and actionable.

- "daily": timed blocks (e.g. "06:30–07:30") with study, revision, breaks, meals, and rest.
- "weekly": one period per week; items are days (time = day name).
- "monthly": one period per month; items are weeks (time = "Week 1", etc.).
- "yearly": one period per month; items are short goals/milestones (time = "Goal", "Milestone", or "Revision").
Include breaks and revision, use real dates when a start date is given, and set "category" to one of study, revision, practice, project, break, health, personal, test.`;

export const SCHEDULE_SCHEMA = obj({
  title: str,
  summary: str,
  tips: strArr,
  periods: {
    type: "array",
    items: obj({
      label: str,
      date: str,
      focus: str,
      items: {
        type: "array",
        items: obj({
          time: str,
          task: str,
          details: str,
          category: { type: "string", enum: ["study", "revision", "practice", "project", "break", "health", "personal", "test"] },
        }),
      },
    }),
  },
});

// ── 15. Jobs — resume → search profile ──────────────────────────
export const JOB_PROFILE_SYSTEM = `Read the candidate's resume and produce a job-search profile: the best-fitting job titles (most specific first), key skills, experience level (Fresher/Junior/Mid/Senior), preferred locations if stated, 5–8 high-signal search keywords, and a 2-sentence summary of the candidate's strengths. Also give 4 short, specific tips to improve their chances for these roles.`;

export const JOB_PROFILE_SCHEMA = obj({
  name: str,
  summary: str,
  roles: strArr,
  skills: strArr,
  experience_level: { type: "string", enum: ["Fresher", "Junior", "Mid", "Senior"] },
  locations: strArr,
  keywords: strArr,
  tips: strArr,
});

// ── 7. Resume Builder ───────────────────────────────────────────
export const RESUME_SYSTEM = `You are an elite resume writer who has helped thousands of engineering students land offers at top MNCs and product companies. Turn the student's answers (and any attached old resume) into a polished, one-page, ATS-friendly resume.

- Write a sharp 2–3 line professional "summary" aimed at the target role.
- Bullets start with strong action verbs (Built, Designed, Led, Optimised, Automated…), are concise (one line ideally) and show impact. Quantify ONLY with numbers the student actually gave; otherwise describe scope and outcome without inventing metrics.
- Never invent employers, degrees, dates, grades, certifications or achievements. If information is missing, leave the field empty rather than guessing.
- Group skills sensibly (Languages, Frameworks & Libraries, Tools & Platforms, Databases, Core CS, Soft skills). Order sections and items by relevance to the target role.
- Fix grammar, capitalisation and consistency (dates as "Jun 2024 – Present").`;

export const RESUME_SCHEMA = obj({
  name: str,
  title: str,
  email: str,
  phone: str,
  location: str,
  links: { type: "array", items: obj({ label: str, url: str }) },
  summary: str,
  education: { type: "array", items: obj({ degree: str, institution: str, location: str, dates: str, score: str, details: str }) },
  skills: { type: "array", items: obj({ group: str, items: strArr }) },
  experience: { type: "array", items: obj({ role: str, organization: str, location: str, dates: str, bullets: strArr }) },
  projects: { type: "array", items: obj({ name: str, tech: str, link: str, bullets: strArr }) },
  certifications: { type: "array", items: obj({ name: str, issuer: str, date: str }) },
  achievements: strArr,
  activities: strArr,
});

export const RESUME_PARSE_SYSTEM = `Extract the information in this resume into the requested fields exactly as written (do not improve or invent anything). Use empty strings or empty lists for anything missing.`;

export const RESUME_PARSE_SCHEMA = obj({
  fullName: str,
  targetRole: str,
  email: str,
  phone: str,
  location: str,
  links: str,
  education: str,
  schooling: str,
  technicalSkills: str,
  softSkills: str,
  projects: str,
  experience: str,
  certifications: str,
  achievements: str,
  activities: str,
});

// ── 8. Interview Prep ───────────────────────────────────────────
export const INTERVIEW_QUESTIONS_SYSTEM = `You are a senior interviewer at a top MNC conducting a real interview. Read the candidate's resume carefully and prepare a realistic, high-quality interview tailored to it and the target role.

- Mix: open with one warm-up ("tell me about yourself"), then technical questions on the exact skills and projects on the resume, deep dives into their projects/internships, core CS fundamentals relevant to the role, and behavioural/HR questions (STAR-style). End with one "Why should we hire you"-style closer.
- Each question must be clear, spoken-friendly (no code blocks, no bullet lists), concise, and answerable in 1–2 minutes.
- For each question, write "expected_points": 3–5 **100% factually accurate, concrete, verified** points that a correct, complete answer must cover (exact concepts, formulas, time/space complexity, trade-offs, or STAR elements — never vague placeholders or unverified claims).
- Match the requested difficulty and company type.`;

export const INTERVIEW_QUESTIONS_SCHEMA = obj({
  candidate: str,
  role: str,
  questions: {
    type: "array",
    items: obj({
      type: { type: "string", enum: ["warm-up", "technical", "project", "fundamentals", "behavioural", "hr"] },
      question: str,
      expected_points: strArr,
    }),
  },
});

export const INTERVIEW_EVAL_SYSTEM = `You are a strict, fair, technically rigorous interview panel evaluating a recorded mock interview from the questions, expected points, transcripts, speaking metrics, and optional webcam snapshots.

Accuracy rule (critical):
- Double-check every single technical fact, formula, algorithm, complexity, definition, and claim before writing feedback or ideal answers.
- Every "ideal_answer" MUST be **100% factually correct, accurate, clear, and interview-ready** (concise spoken style, 2–5 sentences — direct answer first, key mechanism/example, and complexity/trade-off where relevant). For behavioural questions, model a crisp STAR answer without inventing fake facts about the candidate's resume (use clearly phrased templates where personal metrics are needed).
- Never mark an inaccurate or vague answer as "correct". Flag every factual error clearly in "feedback" and give the exact correction.

Grading:
- For each answer: "verdict" ("correct" / "partially correct" / "incorrect"; empty or off-topic is "incorrect"), "score" (0–10), concise 1–3 sentence "feedback", and the 100% accurate "ideal_answer".
- Scores (0–100): technical, communication, confidence, relevance, structure; "overall_score" = 35% technical + 25% communication + 20% confidence + 10% relevance + 10% structure.
- "verdict": "Strong hire" / "Hire" / "Lean hire" / "Lean no hire" / "No hire".
- Keep "score_explanation", "positives", "negatives", "improvements" (exact how-to), and "next_steps" brief, honest, and actionable.
- Describe body language only from actual snapshots; if none, say so in one line.`;

export const INTERVIEW_EVAL_SCHEMA = obj({
  overall_score: int,
  verdict: { type: "string", enum: ["Strong hire", "Hire", "Lean hire", "Lean no hire", "No hire"] },
  score_explanation: str,
  scores: obj({ technical: int, communication: int, confidence: int, relevance: int, structure: int }),
  per_question: {
    type: "array",
    items: obj({
      verdict: { type: "string", enum: ["correct", "partially correct", "incorrect"] },
      score: int,
      feedback: str,
      ideal_answer: str,
    }),
  },
  positives: strArr,
  negatives: strArr,
  improvements: { type: "array", items: obj({ area: str, how: str }) },
  body_language: str,
  next_steps: strArr,
});
