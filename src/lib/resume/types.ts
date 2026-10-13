export type Resume = {
  name: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  links: { label: string; url: string }[];
  summary: string;
  education: { degree: string; institution: string; location: string; dates: string; score: string; details: string }[];
  skills: { group: string; items: string[] }[];
  experience: { role: string; organization: string; location: string; dates: string; bullets: string[] }[];
  projects: { name: string; tech: string; link: string; bullets: string[] }[];
  certifications: { name: string; issuer: string; date: string }[];
  achievements: string[];
  activities: string[];
};

export type ResumeTemplate = "classic" | "modern" | "minimal";

export const TEMPLATES: Record<ResumeTemplate, { label: string; hint: string; accent: string; docFont: string; heading: string }> = {
  classic: { label: "Classic", hint: "Timeless black & white", accent: "#111111", docFont: "Cambria", heading: "#111111" },
  modern: { label: "Modern", hint: "Maroon accents", accent: "#7A1526", docFont: "Calibri", heading: "#7A1526" },
  minimal: { label: "Minimal", hint: "Clean & airy", accent: "#444444", docFont: "Arial", heading: "#555555" },
};

const clean = <T,>(arr?: (T | null | undefined)[]) => (arr ?? []).filter(Boolean) as T[];

/** Normalises a (possibly partial) AI result into a complete resume. */
export function normaliseResume(r: Partial<Resume> | null | undefined): Resume {
  return {
    name: r?.name ?? "",
    title: r?.title ?? "",
    email: r?.email ?? "",
    phone: r?.phone ?? "",
    location: r?.location ?? "",
    links: clean(r?.links).filter((l) => l.url || l.label),
    summary: r?.summary ?? "",
    education: clean(r?.education).filter((e) => e.degree || e.institution),
    skills: clean(r?.skills).filter((s) => s.items?.length),
    experience: clean(r?.experience).filter((e) => e.role || e.organization),
    projects: clean(r?.projects).filter((p) => p.name),
    certifications: clean(r?.certifications).filter((c) => c.name),
    achievements: clean(r?.achievements),
    activities: clean(r?.activities),
  };
}

export const contactLine = (r: Resume) => [r.email, r.phone, r.location].filter(Boolean);
