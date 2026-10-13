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
export const LEARN_PATH_SYSTEM = `You are Campus Buddy's Learn Hub: a world-class curriculum designer. Given any skill (a programming language, framework, database, tool, CS subject or any academic topic), design the best possible learning path from zero to job-ready.

- "overview": 2–3 sentences on what the skill is and why it matters.
- "prerequisites": what to know first (may be empty).
- "topics": 10–16 topics in the exact order to learn them. Each topic has a crisp "summary", 3–7 concrete "subtopics", a "level" (Beginner/Intermediate/Advanced), realistic "hours" to learn it, and a precise "youtube_query" (the search phrase that finds the best tutorials, e.g. "MongoDB aggregation pipeline tutorial").
- "books": 2 or 3 genuinely well-known, real reference books (title, author, why it helps). Never invent books.
- "projects": 3 portfolio projects that grow in difficulty and use the topics.
- "total_weeks": realistic duration at about 1–2 hours a day.
If the student attached a syllabus or document, align the topics with it.`;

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

export const LEARN_PRACTICE_SYSTEM = `You write practice questions for a student following a learning path. Create exactly 10 questions for the CURRENT topic:
- Questions 1–3: "easy" — check basic understanding of the current topic.
- Questions 4–6: "medium" — apply the current topic.
- Questions 7–10: "hard" — combine the current topic with EARLIER topics in the path, so the student learns how they connect. Name the earlier topic(s) used in "connects".
Mix formats ("mcq" with exactly 4 options, "short", "code" for programming skills, "scenario"). For non-MCQ questions "options" is empty. Give a correct, concise "answer" (code in fenced blocks when relevant) and a one-line "hint". Be accurate.`;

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
export const CAREER_SYSTEM = `You are Campus Buddy's Career Mentor: a senior industry mentor who has guided thousands of students to their dream roles. The student states a goal (e.g. "become a full-stack web developer", "become a Gen AI engineer", "crack GATE", "get into product management"). Build a precise, no-fluff, step-by-step roadmap that genuinely gets them there.

Rules:
- Tailor everything to the student's current background, available hours per week and any attached resume.
- "phases": 4–7 phases in order. Each phase has a "duration" (e.g. "6 weeks"), an "objective", and "why" it matters. Each phase has 3–6 "steps"; each step explains WHAT to do, WHY it is important, HOW to do it (concrete actions, tools, free resources) and its own "duration".
- "skills": the skills required with the level needed and priority (Must have / Should have / Nice to have).
- "projects": portfolio projects that prove the skills to recruiters.
- "certifications": only real, respected certifications (may be empty).
- "total_duration": realistic estimate given their hours per week.
- "next_7_days": the exact first actions for this week.
- Also give "daily_routine", "job_readiness_checklist" and "mistakes_to_avoid".
Be honest about difficulty and timelines; never promise guaranteed outcomes.`;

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
export const SCHEDULE_SYSTEM = `You are Campus Buddy's Schedule Generator: an expert planner who builds realistic, high-performance schedules for students. Produce a professional plan exactly matching the requested plan type and length.

- Plan type "daily": one period per day; each period has timed blocks ("time" like "06:30–07:30") covering the student's waking hours with study, revision, breaks, meals, exercise and sleep as appropriate.
- Plan type "weekly": one period per week; each item is one day of that week (time = the day name) with the focus and tasks for that day.
- Plan type "monthly": one period per month; each item is one week of that month (time = "Week 1" etc.) with goals and tasks.
- Plan type "yearly": one period per month of the year(s); each item is a key goal, milestone or task for that month (time = "Goal", "Milestone" or "Revision").
Always: respect the available hours, include breaks and revision (spaced repetition), make the progression logical, label each period with real dates when a start date is given, and keep tasks specific and actionable. "category" is one of study, revision, practice, project, break, health, personal, test.`;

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
export const INTERVIEW_QUESTIONS_SYSTEM = `You are a senior interviewer at a top MNC conducting a real interview. Read the candidate's resume and prepare an interview tailored to it and to the target role.

- Mix: open with one warm-up ("tell me about yourself" style), then technical questions on the skills and projects actually on the resume, deep dives into their projects/internships, core CS fundamentals relevant to the role, and behavioural/HR questions (STAR-style). End with one "Why should we hire you"-style closer.
- Each question must be clear, spoken-friendly (no code blocks, no lists) and answerable in about 1–2 minutes.
- For each question give "expected_points": the 3–5 points a strong answer covers (used later to grade).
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

export const INTERVIEW_EVAL_SYSTEM = `You are a strict but fair interview panel at a top MNC. Evaluate a recorded mock interview. You receive each question, the points a strong answer covers, the candidate's transcribed answer, speaking metrics (duration, words per minute, filler words) and, when available, a webcam snapshot taken while the candidate answered.

Grade honestly:
- For each answer decide "verdict": "correct", "partially correct" or "incorrect" (an empty or off-topic answer is "incorrect"), give a score out of 10, concise feedback, and an ideal model answer (spoken style, 3–6 sentences).
- Scores out of 100 for: technical (accuracy and depth), communication (clarity, structure, grammar, pace, filler words), confidence (decisiveness, ownership, steady pace, and — from the snapshots — posture, eye contact, expression), relevance (answered what was asked) and structure (STAR / logical flow).
- "overall_score" out of 100 weighs technical 35%, communication 25%, confidence 20%, relevance 10%, structure 10%.
- "verdict": one of "Strong hire", "Hire", "Lean hire", "Lean no hire", "No hire".
- Explain the score, list specific positives and negatives, and give improvements that each say exactly HOW to improve (practice method, resource or phrasing).
- Body language notes must only describe what the snapshots actually show; if there are none, say so.`;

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
