import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import {
  clampNumber,
  clampString,
  clampStringArray,
  LIMITS,
  recommendRequestSchema,
  roadmapRequestSchema,
  skillGapRequestSchema,
} from './src/lib/validation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

// Load Firebase projectId safely without JSON import assertion issues across Node runtimes
function loadFirebaseProjectId(): string {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf-8');
  const parsed = JSON.parse(raw) as { projectId?: string };
  if (!parsed.projectId) {
    throw new Error('Missing projectId in firebase-applet-config.json');
  }
  return parsed.projectId;
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
  )
);

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const ai = GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const CAREER_MODEL = 'gemini-helium';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '256kb' }));

// Reject browser requests from arbitrary origins on state-changing API calls
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});

interface AuthenticatedRequest extends express.Request {
  authUid?: string;
  authEmail?: string;
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing authentication token.' });
    return;
  }

  try {
    const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
    });

    if (!payload.sub || typeof payload.sub !== 'string') {
      res.status(401).json({ error: 'Invalid authentication token subject.' });
      return;
    }

    if (payload.email_verified !== true) {
      res.status(403).json({ error: 'A verified email account is required.' });
      return;
    }

    req.authUid = payload.sub;
    req.authEmail = typeof payload.email === 'string' ? payload.email : undefined;
    next();
  } catch {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
}

// Simple per-user in-memory rate limiter for AI endpoints
const rateBucket = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(uid: string, maxPerWindow = 18, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = rateBucket.get(uid);
  if (!entry || entry.resetAt <= now) {
    rateBucket.set(uid, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxPerWindow) {
    return false;
  }
  entry.count += 1;
  return true;
}

function handleAiError(res: express.Response, err: unknown, fallbackMessage: string) {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID') || message.includes('403')) {
    res.status(502).json({
      error: 'AI service credentials are unavailable or invalid. Please verify GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    res.status(429).json({
      error: 'AI usage limit reached temporarily. Please wait a moment and try again.',
    });
    return;
  }
  console.error('[CareerBridge API Error]', message);
  res.status(502).json({ error: fallbackMessage });
}

function parseJsonSafe(raw: string | undefined): unknown {
  if (!raw) throw new Error('Empty response from Gemini AI.');
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error('Could not parse structured AI response.');
  }
}

function formatProfileContext(profile: {
  fullName: string;
  educationLevel: string;
  institution: string;
  major: string;
  graduationYear: string;
  interests: string[];
  skills: string[];
  careerGoals: string;
  weeklyHours: number;
  preferredWorkStyle: string;
}): string {
  return [
    `Education Level: ${profile.educationLevel}`,
    profile.major ? `Major / Field: ${profile.major}` : 'Major / Field: Undecided / Exploring',
    profile.institution ? `Institution: ${profile.institution}` : '',
    profile.graduationYear ? `Graduation Year: ${profile.graduationYear}` : '',
    `Interests: ${profile.interests.length ? profile.interests.join(', ') : 'None listed yet'}`,
    `Current Skills: ${profile.skills.length ? profile.skills.join(', ') : 'None listed yet'}`,
    `Preferred Work Style: ${profile.preferredWorkStyle}`,
    `Weekly Study Time Available: ${profile.weeklyHours} hours/week`,
    profile.careerGoals ? `Career Goals & Questions: ${profile.careerGoals}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'CareerBridge AI' });
});

app.post('/api/ai/recommendations', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  if (!ai) {
    res.status(503).json({
      error: 'Gemini AI is not configured on the server yet. Add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }
  if (!req.authUid || !checkRateLimit(req.authUid)) {
    res.status(429).json({ error: 'Too many AI requests. Please wait a minute before trying again.' });
    return;
  }

  const parsed = recommendRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid student profile payload.',
    });
    return;
  }

  const { profile, focusPrompt } = parsed.data;
  const prompt = [
    'Act like a friendly, practical personal career assistant for a student in India. Recommend exactly 3 most relevant career paths for their profile.',
    'Write in short, simple, everyday sentences. Avoid jargon and long paragraphs.',
    '- rationale: ONE short sentence (max 15 words) explaining why this matches them.',
    '- averageSalary: Approximate INR entry-level range (e.g., "₹6–10 LPA (approx., varies by city)").',
    '- demandOutlook: Short 2-3 word outlook (e.g., "Strong demand").',
    '- coreSkills: 4 short skill names.',
    '- dailyWork: 2 brief bullet lines separated by "\\n" (max 8 words each).',
    '- nextStep: ONE simple action to do this week (max 14 words).',
    '- summary: ONE short encouraging sentence pointing to the best starting role (max 16 words).',
    '',
    'STUDENT PROFILE:',
    formatProfileContext(profile),
    focusPrompt ? `\nSTUDENT PREFERENCE:\n${focusPrompt}` : '',
  ].join('\n');

  try {
    const interaction = await ai.interactions.create({
      model: CAREER_MODEL,
      system_instruction:
        'You are CareerBridge AI, a calm, friendly personal career assistant for students in India. Keep every response brief, simple, and actionable. Default salaries to approximate INR ranges (LPA) and note they vary by city. Return strictly valid JSON.',
      input: prompt,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            summary: { type: 'string' },
            recommendations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  domain: { type: 'string' },
                  fitScore: { type: 'number' },
                  rationale: { type: 'string' },
                  averageSalary: { type: 'string' },
                  demandOutlook: { type: 'string' },
                  coreSkills: { type: 'array', items: { type: 'string' } },
                  dailyWork: { type: 'string' },
                  nextStep: { type: 'string' },
                },
                required: [
                  'title',
                  'domain',
                  'fitScore',
                  'rationale',
                  'averageSalary',
                  'demandOutlook',
                  'coreSkills',
                  'dailyWork',
                  'nextStep',
                ],
              },
            },
          },
          required: ['title', 'summary', 'recommendations'],
        },
      },
    });

    const raw = parseJsonSafe(interaction.output_text) as {
      title?: unknown;
      summary?: unknown;
      recommendations?: unknown[];
    };

    const items = Array.isArray(raw.recommendations) ? raw.recommendations.slice(0, 3) : [];
    const recommendations = items
      .map((item) => {
        const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        return {
          title: clampString(obj.title, 120, 'Career Path'),
          domain: clampString(obj.domain, 80, 'Interdisciplinary'),
          fitScore: clampNumber(obj.fitScore, 40, 99, 78),
          rationale: clampString(obj.rationale, 500, ''),
          averageSalary: clampString(obj.averageSalary, 80, 'Approx. varies by role & city (INR)'),
          demandOutlook: clampString(obj.demandOutlook, 80, 'Steady demand · India'),
          coreSkills: clampStringArray(obj.coreSkills, 6, 48),
          dailyWork: clampString(obj.dailyWork, 360, ''),
          nextStep: clampString(obj.nextStep, 280, ''),
        };
      })
      .filter((item) => item.title.length > 0 && item.rationale.length > 0);

    if (recommendations.length === 0) {
      throw new Error('AI returned no career recommendations.');
    }

    res.json({
      title: clampString(raw.title, LIMITS.assessmentTitleMax, 'Personalized Career Assessment'),
      summary: clampString(raw.summary, LIMITS.assessmentSummaryMax, 'Career path guidance tailored to your profile.'),
      recommendations,
    });
  } catch (err) {
    handleAiError(res, err, 'Failed to generate career recommendations. Please try again.');
  }
});

app.post('/api/ai/skill-gap', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  if (!ai) {
    res.status(503).json({
      error: 'Gemini AI is not configured on the server yet. Add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }
  if (!req.authUid || !checkRateLimit(req.authUid)) {
    res.status(429).json({ error: 'Too many AI requests. Please wait a minute before trying again.' });
    return;
  }

  const parsed = skillGapRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid skill gap request.',
    });
    return;
  }

  const { profile, targetRole } = parsed.data;
  const prompt = [
    `Act like a friendly personal career assistant in India. Compare this student's skills against entry-level expectations for: "${targetRole}".`,
    'Use short, simple sentences with zero jargon.',
    '- summary: ONE short line naming their readiness and best first skill to learn (max 16 words).',
    '- strengths: 3-4 short skill names they already have.',
    '- gaps: 5-7 skills with realistic currentLevel (0-100), targetLevel (60-95), priority ("High", "Medium", or "Foundational"), estimatedHours, and ONE simple actionHint (max 12 words).',
    '- recommendedProjects: 3 tiny practical project ideas (max 14 words description each).',
    '',
    'STUDENT PROFILE:',
    formatProfileContext(profile),
  ].join('\n');

  try {
    const interaction = await ai.interactions.create({
      model: CAREER_MODEL,
      system_instruction:
        'You are CareerBridge AI, a simple, friendly personal career assistant for students in India. Keep answers brief, visual, and action-oriented. Return strictly valid JSON.',
      input: prompt,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            targetRole: { type: 'string' },
            readinessScore: { type: 'number' },
            summary: { type: 'string' },
            strengths: { type: 'array', items: { type: 'string' } },
            gaps: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  skill: { type: 'string' },
                  category: { type: 'string' },
                  currentLevel: { type: 'number' },
                  targetLevel: { type: 'number' },
                  priority: { type: 'string', enum: ['High', 'Medium', 'Foundational'] },
                  estimatedHours: { type: 'number' },
                  actionHint: { type: 'string' },
                },
                required: [
                  'skill',
                  'category',
                  'currentLevel',
                  'targetLevel',
                  'priority',
                  'estimatedHours',
                  'actionHint',
                ],
              },
            },
            recommendedProjects: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  description: { type: 'string' },
                  skillsCovered: { type: 'array', items: { type: 'string' } },
                },
                required: ['title', 'description', 'skillsCovered'],
              },
            },
          },
          required: ['targetRole', 'readinessScore', 'summary', 'strengths', 'gaps', 'recommendedProjects'],
        },
      },
    });

    const raw = parseJsonSafe(interaction.output_text) as {
      targetRole?: unknown;
      readinessScore?: unknown;
      summary?: unknown;
      strengths?: unknown;
      gaps?: unknown[];
      recommendedProjects?: unknown[];
    };

    const allowedPriorities = new Set(['High', 'Medium', 'Foundational']);
    const gaps = (Array.isArray(raw.gaps) ? raw.gaps.slice(0, LIMITS.gapsMax) : [])
      .map((item) => {
        const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const rawPriority = typeof obj.priority === 'string' ? obj.priority : 'Medium';
        const priority = allowedPriorities.has(rawPriority)
          ? (rawPriority as 'High' | 'Medium' | 'Foundational')
          : 'Medium';
        const targetLevel = clampNumber(obj.targetLevel, 30, 100, 80);
        const currentLevel = clampNumber(obj.currentLevel, 0, targetLevel, 25);
        return {
          skill: clampString(obj.skill, 80, 'Core Skill'),
          category: clampString(obj.category, 60, 'Core'),
          currentLevel,
          targetLevel,
          priority,
          estimatedHours: clampNumber(obj.estimatedHours, 2, 160, 20),
          actionHint: clampString(obj.actionHint, 280, ''),
        };
      })
      .filter((g) => g.skill.length > 0);

    if (gaps.length === 0) {
      throw new Error('AI returned no skill gap items.');
    }

    const recommendedProjects = (
      Array.isArray(raw.recommendedProjects) ? raw.recommendedProjects.slice(0, LIMITS.projectsMax) : []
    )
      .map((item) => {
        const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        return {
          title: clampString(obj.title, 120, 'Applied Portfolio Project'),
          description: clampString(obj.description, 400, ''),
          skillsCovered: clampStringArray(obj.skillsCovered, 6, 48),
        };
      })
      .filter((p) => p.title.length > 0 && p.description.length > 0);

    res.json({
      targetRole: clampString(raw.targetRole, LIMITS.targetRoleMax, targetRole),
      readinessScore: clampNumber(raw.readinessScore, 0, 100, 45),
      summary: clampString(raw.summary, LIMITS.gapSummaryMax, 'Skill gap review complete.'),
      strengths: clampStringArray(raw.strengths, LIMITS.strengthsMax, 80),
      gaps,
      recommendedProjects,
    });
  } catch (err) {
    handleAiError(res, err, 'Failed to generate skill gap analysis. Please try again.');
  }
});

app.post('/api/ai/roadmap', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  if (!ai) {
    res.status(503).json({
      error: 'Gemini AI is not configured on the server yet. Add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }
  if (!req.authUid || !checkRateLimit(req.authUid)) {
    res.status(429).json({ error: 'Too many AI requests. Please wait a minute before trying again.' });
    return;
  }

  const parsed = roadmapRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid roadmap request.',
    });
    return;
  }

  const { profile, targetRole, durationWeeks, skillGaps } = parsed.data;
  const prompt = [
    `Create a simple weekly action plan for "${targetRole}" (India context) over ${durationWeeks} weeks at ${profile.weeklyHours} hrs/week.`,
    'Organize into 3 short stages with 2 to 3 weekly action steps each (6 to 9 steps total).',
    '- weekLabel: Clear sequential weekly label (e.g., "Week 1", "Week 2", "Weeks 3–4").',
    '- title: Short action starting with a verb (e.g., "Build a basic SQL report").',
    '- description: ONE simple sentence telling them exactly what to do (max 15 words).',
    '- summary: ONE short line naming the goal and first step (max 18 words).',
    '- resources: 1–2 short suggestions (no invented URLs).',
    skillGaps.length > 0
      ? `\nFOCUS ON THESE GAPS FIRST:\n${skillGaps.join(', ')}`
      : '',
    '',
    'STUDENT PROFILE:',
    formatProfileContext(profile),
  ].join('\n');

  try {
    const interaction = await ai.interactions.create({
      model: CAREER_MODEL,
      system_instruction:
        'You are CareerBridge AI, a friendly personal career assistant. Turn learning into simple, practical weekly action steps with plain everyday words. Never invent URLs. Return strictly valid JSON.',
      input: prompt,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            targetRole: { type: 'string' },
            title: { type: 'string' },
            summary: { type: 'string' },
            totalWeeks: { type: 'number' },
            milestones: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  order: { type: 'number' },
                  phase: { type: 'string' },
                  weekLabel: { type: 'string' },
                  title: { type: 'string' },
                  description: { type: 'string' },
                  skills: { type: 'array', items: { type: 'string' } },
                  estimatedHours: { type: 'number' },
                  resources: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        title: { type: 'string' },
                        type: {
                          type: 'string',
                          enum: ['Course', 'Guide', 'Project', 'Documentation', 'Practice'],
                        },
                        note: { type: 'string' },
                      },
                      required: ['title', 'type', 'note'],
                    },
                  },
                },
                required: [
                  'order',
                  'phase',
                  'weekLabel',
                  'title',
                  'description',
                  'skills',
                  'estimatedHours',
                  'resources',
                ],
              },
            },
          },
          required: ['targetRole', 'title', 'summary', 'totalWeeks', 'milestones'],
        },
      },
    });

    const raw = parseJsonSafe(interaction.output_text) as {
      targetRole?: unknown;
      title?: unknown;
      summary?: unknown;
      totalWeeks?: unknown;
      milestones?: unknown[];
    };

    const allowedResourceTypes = new Set(['Course', 'Guide', 'Project', 'Documentation', 'Practice']);
    const rawMilestones = Array.isArray(raw.milestones)
      ? raw.milestones.slice(0, 12)
      : [];

    const milestones = rawMilestones
      .map((item, idx) => {
        const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const rawResources = Array.isArray(obj.resources)
          ? obj.resources.slice(0, LIMITS.resourcesMax)
          : [];
        const resources = rawResources
          .map((r) => {
            const robj = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
            const t = typeof robj.type === 'string' && allowedResourceTypes.has(robj.type)
              ? (robj.type as 'Course' | 'Guide' | 'Project' | 'Documentation' | 'Practice')
              : 'Guide';
            return {
              title: clampString(robj.title, 120, 'Focused Learning Resource'),
              type: t,
              note: clampString(robj.note, 200, ''),
            };
          })
          .filter((r) => r.title.length > 0);

        return {
          order: idx + 1,
          phase: clampString(obj.phase, LIMITS.phaseMax, `Phase ${Math.floor(idx / 2) + 1}`),
          weekLabel: clampString(obj.weekLabel, LIMITS.weekLabelMax, `Week ${idx + 1}`),
          title: clampString(obj.title, LIMITS.milestoneTitleMax, `Milestone ${idx + 1}`),
          description: clampString(obj.description, LIMITS.milestoneDescMax, ''),
          skills: clampStringArray(obj.skills, LIMITS.milestoneSkillsMax, 48),
          estimatedHours: clampNumber(obj.estimatedHours, LIMITS.estimatedHoursMin, LIMITS.estimatedHoursMax, 8),
          resources,
        };
      })
      .filter((m) => m.title.length > 0 && m.description.length > 0);

    if (milestones.length === 0) {
      throw new Error('AI returned no roadmap milestones.');
    }

    res.json({
      targetRole: clampString(raw.targetRole, LIMITS.targetRoleMax, targetRole),
      title: clampString(raw.title, LIMITS.roadmapTitleMax, `${targetRole} Learning Roadmap`),
      summary: clampString(raw.summary, LIMITS.roadmapSummaryMax, 'Structured step-by-step learning plan.'),
      totalWeeks: clampNumber(raw.totalWeeks, LIMITS.totalWeeksMin, LIMITS.totalWeeksMax, durationWeeks),
      weeklyHours: profile.weeklyHours,
      milestones,
    });
  } catch (err) {
    handleAiError(res, err, 'Failed to generate learning roadmap. Please try again.');
  }
});

// Return JSON 404 for unknown API paths
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CareerBridge AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
