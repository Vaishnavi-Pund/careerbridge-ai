import { z } from 'zod';

// ---- Validation Constants synchronized verbatim with firebase-blueprint.json ----
export const LIMITS = {
  idMax: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  emailMax: 200,
  fullNameMax: 120,
  institutionMax: 160,
  majorMax: 140,
  graduationYearPattern: /^(|[0-9]{4})$/,
  graduationYearMax: 10,
  interestsMax: 12,
  skillsMax: 20,
  skillItemMax: 60,
  careerGoalsMax: 1000,
  weeklyHoursMin: 1,
  weeklyHoursMax: 60,
  assessmentTitleMax: 160,
  assessmentSummaryMax: 1600,
  educationSnapshotMax: 240,
  focusPromptMax: 500,
  recommendationsMax: 6,
  targetRoleMax: 140,
  gapSummaryMax: 1600,
  strengthsMax: 12,
  gapsMax: 12,
  projectsMax: 6,
  roadmapTitleMax: 160,
  roadmapSummaryMax: 1200,
  totalWeeksMin: 1,
  totalWeeksMax: 52,
  totalMilestonesMin: 1,
  totalMilestonesMax: 50,
  phaseMax: 80,
  weekLabelMax: 40,
  milestoneTitleMax: 140,
  milestoneDescMax: 800,
  milestoneSkillsMax: 8,
  estimatedHoursMin: 1,
  estimatedHoursMax: 200,
  resourcesMax: 5,
  notesMax: 500,
} as const;

export const EDUCATION_LEVELS = [
  'High School',
  'Associate Degree',
  'Undergraduate',
  "Graduate / Master's",
  'PhD / Research',
  'Bootcamp / Self-Taught',
  'Recent Graduate',
] as const;

export const WORK_STYLES = [
  'Collaborative Teams',
  'Independent Deep Work',
  'Research & Analysis',
  'Creative & Design',
  'Leadership & Strategy',
  'Hands-On Building',
] as const;

export type EducationLevel = (typeof EDUCATION_LEVELS)[number];
export type WorkStyle = (typeof WORK_STYLES)[number];

export const studentProfileInputSchema = z.object({
  fullName: z.string().trim().min(1, 'Full name is required').max(LIMITS.fullNameMax),
  educationLevel: z.enum(EDUCATION_LEVELS),
  institution: z.string().trim().max(LIMITS.institutionMax),
  major: z.string().trim().max(LIMITS.majorMax),
  graduationYear: z
    .string()
    .trim()
    .max(LIMITS.graduationYearMax)
    .regex(LIMITS.graduationYearPattern, 'Use a 4-digit year (e.g., 2027) or leave blank'),
  interests: z
    .array(z.string().trim().min(1).max(LIMITS.skillItemMax))
    .max(LIMITS.interestsMax, `Add up to ${LIMITS.interestsMax} interests`),
  skills: z
    .array(z.string().trim().min(1).max(LIMITS.skillItemMax))
    .max(LIMITS.skillsMax, `Add up to ${LIMITS.skillsMax} skills`),
  careerGoals: z.string().trim().max(LIMITS.careerGoalsMax),
  weeklyHours: z.coerce
    .number()
    .finite()
    .min(LIMITS.weeklyHoursMin)
    .max(LIMITS.weeklyHoursMax),
  preferredWorkStyle: z.enum(WORK_STYLES),
});

export type StudentProfileInput = z.infer<typeof studentProfileInputSchema>;

export const recommendRequestSchema = z.object({
  profile: studentProfileInputSchema,
  focusPrompt: z.string().trim().max(LIMITS.focusPromptMax).optional().default(''),
});

export const skillGapRequestSchema = z.object({
  profile: studentProfileInputSchema,
  targetRole: z.string().trim().min(2, 'Enter a target career role').max(LIMITS.targetRoleMax),
});

export const roadmapRequestSchema = z.object({
  profile: studentProfileInputSchema,
  targetRole: z.string().trim().min(2, 'Enter a target career role').max(LIMITS.targetRoleMax),
  durationWeeks: z.coerce.number().int().min(4).max(LIMITS.totalWeeksMax).default(12),
  skillGaps: z.array(z.string().trim().min(1).max(80)).max(12).optional().default([]),
});

export function clampString(value: unknown, maxLen: number, fallback = ''): string {
  const str = typeof value === 'string' ? value.trim() : fallback;
  return str.slice(0, maxLen);
}

export function clampStringArray(value: unknown, maxItems: number, maxItemLen: number): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().slice(0, maxItemLen);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}
