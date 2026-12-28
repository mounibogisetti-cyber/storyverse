import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';

function resolveFirebaseProjectId(): string {
  if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_PROJECT_ID.trim()) {
    return process.env.FIREBASE_PROJECT_ID.trim();
  }
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { projectId?: string };
      if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
        return parsed.projectId;
      }
    }
  } catch (err) {
    console.warn('[StoryVerse Auth] Could not read firebase-applet-config.json:', err);
  }
  return '';
}

const FIREBASE_PROJECT_ID = resolveFirebaseProjectId();
const adminApp = FIREBASE_PROJECT_ID
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: FIREBASE_PROJECT_ID })
  : null;
const adminAuth = adminApp ? getAuth(adminApp) : null;

interface AuthenticatedUser {
  uid: string;
  email?: string;
  emailVerified: boolean;
}

type AuthedRequest = Request & { authUser?: AuthenticatedUser };

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Safe HTTP response headers (intentionally omits X-Frame-Options so AI Studio preview iframe works)
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use(express.json({ limit: '256kb' }));

// Graceful JSON parsing / oversized payload error responses
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err && typeof err === 'object') {
    const httpErr = err as { type?: string; status?: number };
    if (httpErr.type === 'entity.too.large' || httpErr.status === 413) {
      return res.status(413).json({
        error: 'Your submission is too large. Please shorten it and try again.',
      });
    }
    if (httpErr.type === 'entity.parse.failed' || err instanceof SyntaxError) {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
  }
  return next(err);
});

// Defense-in-depth per-IP burst ceiling + per-user AI usage quotas (in-memory for single-instance beta)
const RATE_WINDOW_MS = 60 * 1000;
const IP_MINUTE_LIMIT = Math.max(5, Number(process.env.AI_IP_MINUTE_LIMIT) || 30);
const USER_MINUTE_LIMIT = Math.max(3, Number(process.env.AI_PER_MINUTE_LIMIT) || 12);
const USER_DAILY_QUOTA = Math.max(10, Number(process.env.AI_DAILY_QUOTA) || 100);

const ipBuckets = new Map<string, number[]>();
const userMinuteBuckets = new Map<string, number[]>();
const userDailyBuckets = new Map<string, { day: string; count: number }>();

function getUtcDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getNextUtcMidnightIso(): string {
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
  return next.toISOString();
}

function getUserQuotaSnapshot(uid: string) {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const minuteRecent = (userMinuteBuckets.get(uid) ?? []).filter((t) => t > cutoff);
  const today = getUtcDayKey();
  const dailyRec = userDailyBuckets.get(uid);
  const dailyUsed = dailyRec && dailyRec.day === today ? dailyRec.count : 0;
  return {
    minuteUsed: minuteRecent.length,
    minuteLimit: USER_MINUTE_LIMIT,
    dailyUsed,
    dailyLimit: USER_DAILY_QUOTA,
    dailyRemaining: Math.max(0, USER_DAILY_QUOTA - dailyUsed),
    resetsAt: getNextUtcMidnightIso(),
  };
}

const pruneTimer = setInterval(() => {
  const cutoff = Date.now() - RATE_WINDOW_MS;
  const today = getUtcDayKey();
  for (const [key, timestamps] of ipBuckets.entries()) {
    const recent = timestamps.filter((t) => t > cutoff);
    if (recent.length === 0) ipBuckets.delete(key);
    else ipBuckets.set(key, recent);
  }
  for (const [key, timestamps] of userMinuteBuckets.entries()) {
    const recent = timestamps.filter((t) => t > cutoff);
    if (recent.length === 0) userMinuteBuckets.delete(key);
    else userMinuteBuckets.set(key, recent);
  }
  for (const [key, rec] of userDailyBuckets.entries()) {
    if (rec.day !== today) userDailyBuckets.delete(key);
  }
}, RATE_WINDOW_MS);
if (typeof pruneTimer.unref === 'function') pruneTimer.unref();

// IP burst ceiling on /api/* (excludes /api/health)
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  if (req.path === '/health') return next();
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  const existing = (ipBuckets.get(clientIp) ?? []).filter((t) => t > cutoff);

  if (existing.length >= IP_MINUTE_LIMIT) {
    const oldest = existing[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_WINDOW_MS - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    return res.status(429).json({
      error: `Too many requests from this network. Please wait ${retryAfterSec}s and try again.`,
    });
  }

  existing.push(now);
  ipBuckets.set(clientIp, existing);
  return next();
});

// Verify Firebase ID Token (verifyIdToken requires no IAM role on any project)
async function requireVerifiedFirebaseUser(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
) {
  if (!adminAuth) {
    return res.status(503).json({
      error: 'Authentication is not configured on this server.',
    });
  }
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1]) {
    return res.status(401).json({
      error: 'Please sign in with your StoryVerse account to use AI coaching features.',
    });
  }
  try {
    const decoded = await adminAuth.verifyIdToken(match[1].trim());
    req.authUser = {
      uid: decoded.uid,
      email: decoded.email,
      emailVerified: Boolean(decoded.email_verified),
    };
    if (!req.authUser.emailVerified) {
      return res.status(403).json({
        error: 'Please verify your email address before using AI coaching features.',
      });
    }
    return next();
  } catch {
    return res.status(401).json({
      error: 'Your session expired or is invalid. Please sign in again.',
    });
  }
}

function enforceUserAiQuota(req: AuthedRequest, res: Response, next: NextFunction) {
  const uid = req.authUser?.uid;
  if (!uid) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const recent = (userMinuteBuckets.get(uid) ?? []).filter((t) => t > cutoff);
  if (recent.length >= USER_MINUTE_LIMIT) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_WINDOW_MS - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    return res.status(429).json({
      error: `Per-minute AI limit reached (${USER_MINUTE_LIMIT}/min). Please wait ${retryAfterSec}s.`,
    });
  }

  const today = getUtcDayKey();
  const currentDaily = userDailyBuckets.get(uid);
  const dailyUsed = currentDaily && currentDaily.day === today ? currentDaily.count : 0;
  if (dailyUsed >= USER_DAILY_QUOTA) {
    return res.status(429).json({
      error: `Daily AI coaching quota reached (${USER_DAILY_QUOTA}/day). Your quota resets at midnight UTC.`,
    });
  }

  recent.push(now);
  userMinuteBuckets.set(uid, recent);
  userDailyBuckets.set(uid, { day: today, count: dailyUsed + 1 });
  res.setHeader('X-Quota-Daily-Remaining', String(Math.max(0, USER_DAILY_QUOTA - (dailyUsed + 1))));
  return next();
}

// Protect all /api/* AI routes (health is public, quota checks auth only without decrementing quota)
app.use('/api', (req: AuthedRequest, res: Response, next: NextFunction) => {
  if (req.path === '/health') return next();
  void requireVerifiedFirebaseUser(req, res, () => {
    if (req.path === '/quota') return next();
    enforceUserAiQuota(req, res, next);
  });
});

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in the Settings > Secrets panel.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function handleApiError(res: Response, err: unknown, fallbackMessage: string) {
  const message = err instanceof Error ? err.message : fallbackMessage;
  console.error('[StoryVerse API Error]', err);
  const lower = message.toLowerCase();
  let status = 500;
  let userMessage = fallbackMessage;

  if (
    lower.includes('api_key') ||
    lower.includes('gemini_api_key') ||
    lower.includes('permission_denied')
  ) {
    status = 403;
    userMessage =
      'The Gemini API key is missing or invalid. Please check your key in the Settings > Secrets panel.';
  } else if (
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('429')
  ) {
    status = 429;
    userMessage =
      'Gemini API rate limit or quota was reached. Please wait a moment and try again.';
  } else if (lower.includes('not_found') || lower.includes('404')) {
    status = 404;
    userMessage = 'The requested AI model endpoint was not found.';
  } else if (lower.includes('json')) {
    status = 502;
    userMessage = 'The AI returned a malformed response. Please try submitting again.';
  }

  return res.status(status).json({ error: userMessage });
}

function capText(value: unknown, maxChars: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxChars);
}

function clampScore(value: unknown, fallback = 60): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(100, Math.max(1, Math.round(num)));
}

function asStringArray(value: unknown, max = 8, maxItemLen = 300): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim().slice(0, maxItemLen))
    .slice(0, max);
}

function extractJson<T>(raw: string | undefined, context: string): T {
  if (!raw || !raw.trim()) {
    throw new Error(`Empty response received from Gemini while ${context}.`);
  }
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

async function runStructuredJson<T>(
  ai: GoogleGenAI,
  opts: {
    system_instruction: string;
    input: string;
    schema: Record<string, unknown>;
    context: string;
  }
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        store: false,
        system_instruction: opts.system_instruction,
        input: opts.input,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: opts.schema,
        },
        generation_config: { thinking_level: 'low' },
      });
      return extractJson<T>(interaction.output_text, opts.context);
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      // Do not retry auth/quota errors
      if (msg.includes('api_key') || msg.includes('permission_denied') || msg.includes('quota')) {
        throw err;
      }
    }
  }
  throw lastError;
}

function sanitizeEvaluation(raw: Record<string, unknown>, isRewrite: boolean) {
  const s = (raw.scores ?? {}) as Record<string, unknown>;
  const tip = (raw.learningTip ?? {}) as Record<string, unknown>;
  const rawAlts = Array.isArray(raw.alternatives) ? raw.alternatives : [];
  const alternatives = rawAlts
    .filter((a) => a && typeof a === 'object')
    .map((a) => {
      const obj = a as Record<string, unknown>;
      return {
        original: typeof obj.original === 'string' ? obj.original.trim() : '',
        improved: typeof obj.improved === 'string' ? obj.improved.trim() : '',
        whyItWorks: typeof obj.whyItWorks === 'string' ? obj.whyItWorks.trim() : '',
      };
    })
    .filter((a) => a.original && a.improved)
    .slice(0, 4);

  const rawComp = raw.comparisonAnalysis as Record<string, unknown> | undefined;
  const comparisonAnalysis =
    isRewrite && rawComp && typeof rawComp === 'object'
      ? {
          grammar: String(rawComp.grammar ?? ''),
          vocabulary: String(rawComp.vocabulary ?? ''),
          emotionalExpression: String(rawComp.emotionalExpression ?? ''),
          descriptiveWriting: String(rawComp.descriptiveWriting ?? ''),
          overallSummary: String(rawComp.overallSummary ?? ''),
        }
      : undefined;

  return {
    scores: {
      grammar: clampScore(s.grammar),
      vocabulary: clampScore(s.vocabulary),
      sentenceConstruction: clampScore(s.sentenceConstruction),
      clarity: clampScore(s.clarity),
      emotionalExpression: clampScore(s.emotionalExpression),
      descriptiveWriting: clampScore(s.descriptiveWriting),
      creativity: clampScore(s.creativity),
      storyStructure: clampScore(s.storyStructure),
      dialogueWriting: clampScore(s.dialogueWriting, clampScore(s.emotionalExpression)),
    },
    summary: String(raw.summary ?? 'Thoughtful writing submitted for review.'),
    strongestSentences: asStringArray(raw.strongestSentences, 3),
    weakExpressions: asStringArray(raw.weakExpressions, 4),
    unclearSentences: asStringArray(raw.unclearSentences, 3),
    demonstratedTechnique:
      typeof raw.demonstratedTechnique === 'string' ? raw.demonstratedTechnique.trim() : undefined,
    strengths: asStringArray(raw.strengths, 4),
    improvements: asStringArray(raw.improvements, 4),
    grammarNotes: String(raw.grammarNotes ?? ''),
    vocabularySuggestions: asStringArray(raw.vocabularySuggestions, 6),
    emotionalFeedback: String(raw.emotionalFeedback ?? ''),
    descriptiveFeedback: String(raw.descriptiveFeedback ?? ''),
    creativityFeedback: String(raw.creativityFeedback ?? ''),
    dialogueFeedback:
      typeof raw.dialogueFeedback === 'string' ? raw.dialogueFeedback.trim() : undefined,
    alternatives,
    learningTip: {
      title: String(tip.title ?? 'Craft Focus'),
      explanation: String(tip.explanation ?? ''),
    },
    practiceChallenge: String(raw.practiceChallenge ?? ''),
    comparisonNote: typeof raw.comparisonNote === 'string' ? raw.comparisonNote.trim() : undefined,
    comparisonAnalysis,
  };
}

const evaluationSchema = {
  type: 'object',
  properties: {
    scores: {
      type: 'object',
      properties: {
        grammar: { type: 'integer', description: 'Approximate indicator 1-100 for grammar and mechanics.' },
        vocabulary: { type: 'integer', description: 'Approximate indicator 1-100 for word selection and variety.' },
        sentenceConstruction: { type: 'integer', description: 'Approximate indicator 1-100 for sentence rhythm and flow.' },
        clarity: { type: 'integer', description: 'Approximate indicator 1-100 for clarity and coherence.' },
        emotionalExpression: { type: 'integer', description: 'Approximate indicator 1-100 for emotional resonance.' },
        descriptiveWriting: { type: 'integer', description: 'Approximate indicator 1-100 for sensory and descriptive detail.' },
        creativity: { type: 'integer', description: 'Approximate learning indicator 1-100 for originality.' },
        storyStructure: { type: 'integer', description: 'Approximate indicator 1-100 for pacing and narrative arc.' },
        dialogueWriting: { type: 'integer', description: 'Approximate indicator 1-100 for natural voice/subtext (or internal voice if no dialogue).' },
      },
      required: [
        'grammar',
        'vocabulary',
        'sentenceConstruction',
        'clarity',
        'emotionalExpression',
        'descriptiveWriting',
        'creativity',
        'storyStructure',
        'dialogueWriting',
      ],
    },
    summary: { type: 'string' },
    strongestSentences: {
      type: 'array',
      items: { type: 'string' },
      description: '1-2 exact quoted sentences directly from the user submission that stood out.',
    },
    weakExpressions: {
      type: 'array',
      items: { type: 'string' },
      description: 'Exact short repetitive or weak words/phrases found in the submission (empty array if none).',
    },
    unclearSentences: {
      type: 'array',
      items: { type: 'string' },
      description: 'Any exact sentence or clause that felt ambiguous or rushed (empty array if clear).',
    },
    demonstratedTechnique: {
      type: 'string',
      description: 'Name and 1-line explanation of a writing technique the user actually demonstrated.',
    },
    strengths: { type: 'array', items: { type: 'string' } },
    improvements: { type: 'array', items: { type: 'string' } },
    grammarNotes: { type: 'string' },
    vocabularySuggestions: { type: 'array', items: { type: 'string' } },
    emotionalFeedback: { type: 'string' },
    descriptiveFeedback: { type: 'string' },
    creativityFeedback: { type: 'string' },
    dialogueFeedback: { type: 'string' },
    alternatives: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          original: { type: 'string' },
          improved: { type: 'string' },
          whyItWorks: { type: 'string' },
        },
        required: ['original', 'improved', 'whyItWorks'],
      },
    },
    learningTip: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        explanation: { type: 'string' },
      },
      required: ['title', 'explanation'],
    },
    practiceChallenge: { type: 'string' },
    comparisonNote: { type: 'string' },
    comparisonAnalysis: {
      type: 'object',
      properties: {
        grammar: { type: 'string' },
        vocabulary: { type: 'string' },
        emotionalExpression: { type: 'string' },
        descriptiveWriting: { type: 'string' },
        overallSummary: { type: 'string' },
      },
      required: ['grammar', 'vocabulary', 'emotionalExpression', 'descriptiveWriting', 'overallSummary'],
    },
  },
  required: [
    'scores',
    'summary',
    'strongestSentences',
    'weakExpressions',
    'unclearSentences',
    'demonstratedTechnique',
    'strengths',
    'improvements',
    'grammarNotes',
    'vocabularySuggestions',
    'emotionalFeedback',
    'descriptiveFeedback',
    'creativityFeedback',
    'dialogueFeedback',
    'alternatives',
    'learningTip',
    'practiceChallenge',
  ],
};

function summarizeHistoryForLongStory(
  chapterHistory: Array<{ number: number; title: string; scene: string; decision?: string; writing?: string }>
): string {
  if (!Array.isArray(chapterHistory) || chapterHistory.length === 0) return 'No prior chapters yet.';
  // For longer stories (> 4 chapters), compress older chapters to preserve context window & clarity
  if (chapterHistory.length > 4) {
    const older = chapterHistory.slice(0, -2);
    const recent = chapterHistory.slice(-2);
    const compressedOlder = older
      .map(
        (c) =>
          `Ch.${c.number} "${c.title}" — Decision: ${c.decision ?? 'N/A'} | User wrote (excerpt): ${(c.writing ?? '').slice(0, 180)}`
      )
      .join('\n');
    const detailedRecent = recent
      .map(
        (c) =>
          `Chapter ${c.number}: ${c.title}\nScene: ${c.scene}\nDecision: ${c.decision ?? 'None'}\nUser's contribution: ${c.writing ?? 'None'}`
      )
      .join('\n---\n');
    return `Earlier story summary:\n${compressedOlder}\n\nMost recent chapters:\n${detailedRecent}`;
  }
  return chapterHistory
    .map(
      (c) =>
        `Chapter ${c.number}: ${c.title}\nScene: ${c.scene}\nDecision: ${c.decision ?? 'None'}\nUser's contribution: ${c.writing ?? 'None'}`
    )
    .join('\n---\n');
}

const storyMemorySchema = {
  type: 'object',
  properties: {
    characters: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          personality: { type: 'string' },
          motivation: { type: 'string' },
          relationship: { type: 'string' },
        },
        required: ['name', 'personality', 'motivation', 'relationship'],
      },
    },
    locations: { type: 'array', items: { type: 'string' } },
    importantEvents: { type: 'array', items: { type: 'string' } },
    previousDecisions: { type: 'array', items: { type: 'string' } },
    relationships: { type: 'array', items: { type: 'string' } },
    unresolvedMysteries: { type: 'array', items: { type: 'string' } },
    timeline: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'characters',
    'locations',
    'importantEvents',
    'previousDecisions',
    'relationships',
    'unresolvedMysteries',
    'timeline',
  ],
};

// Health check (minimal surface: do not disclose internal model identifiers or project IDs)
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    authConfigured: Boolean(adminAuth),
  });
});

// Caller-only AI usage quota endpoint (requires verified Firebase ID token)
app.get('/api/quota', (req: AuthedRequest, res: Response) => {
  const uid = req.authUser?.uid;
  if (!uid) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  return res.json(getUserQuotaSnapshot(uid));
});

// 1. Generate a Personalized Daily Challenge or New Story Scenario
app.post('/api/story/new-scenario', async (req: Request, res: Response) => {
  try {
    const {
      preferredGenre = 'Mystery',
      existingTitles = [],
      weakSkill,
      difficulty = 2,
      personalized = false,
      writingProfileSummary,
      exerciseType,
      recentGenres = [],
      recentTargets = [],
    } = req.body ?? {};
    const ai = getAiClient();

    const safeGenre = capText(preferredGenre, 60) || 'Mystery';
    const safeWeakSkill = capText(weakSkill, 60);
    const safeExerciseType = capText(exerciseType, 80);
    const safeProfile = capText(writingProfileSummary, 2000);
    const safeExistingTitles = asStringArray(existingTitles, 25, 100);
    const safeRecentGenres = asStringArray(recentGenres, 6, 60);
    const safeRecentTargets = asStringArray(recentTargets, 6, 60);

    const safeDifficulty = Math.min(5, Math.max(1, Math.round(Number(difficulty) || 2)));
    const skillCoachingGuidance = safeWeakSkill
      ? `Target weak skill to strengthen: "${safeWeakSkill}".${safeExerciseType ? ` Exercise style: ${safeExerciseType}.` : ''} Design the Chapter 1 scene and writing task specifically to practice "${safeWeakSkill}" (e.g., if emotionalExpression, create layered feelings and forbid simply naming basic emotion words; if descriptiveWriting, require rich multi-sensory detail; if dialogueWriting, begin with a tense or delicate conversation; if sentenceConstruction, challenge varied rhythm and sentence openers; if clarity, ask for crisp, grounded storytelling).`
      : 'Balance imagery, emotion, and narrative intrigue.';
    const profileNote = safeProfile
      ? `Writer's measured Writing Fingerprint:\n${safeProfile}`
      : '';
    const varietyNote =
      safeRecentGenres.length > 0
        ? `Keep daily variety fresh. Recent genres used: ${safeRecentGenres.slice(0, 4).join(', ')}. Recent targeted skills: ${safeRecentTargets.slice(0, 4).join(', ') || 'none'}. Give this scenario a distinct mood, setting, and opening hook.`
        : '';

    const data = await runStructuredJson<Record<string, unknown>>(ai, {
      context: 'generating scenario',
      system_instruction:
        'You are StoryVerse’s literary creative director and storytelling game master. Create original, vivid, emotionally authentic story scenarios across genres (Mystery, Thriller, Fantasy, Romance, Adventure, Emotional & Realistic, Psychological, Science Fiction, Everyday Life). Adapt the scenario strictly to the writer’s measured text patterns—never invent assumptions about their personality or intelligence. Never write the whole story—only create Chapter 1 with 4 meaningfully distinct decisions and one focused writing task.',
      input: `Generate one brand-new interactive storytelling scenario.
Genre: ${safeGenre}.
Difficulty level: ${safeDifficulty} out of 5 (gradually richer nuance and subtext at higher levels).
${personalized ? 'This is a PERSONALIZED DAILY CHALLENGE tailored to help the writer grow.' : ''}
${skillCoachingGuidance}
${profileNote}
${varietyNote}
Avoid repeating any of these titles: ${safeExistingTitles.length > 0 ? safeExistingTitles.join(', ') : 'none'}.
Keep openingScene vivid and literary (95-135 words), second person present tense.
Include structured storyMemory tracking characters (name, personality, motivation, relationship), locations, importantEvents, previousDecisions (empty or opening), relationships, unresolvedMysteries, and timeline.`,
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          tagline: { type: 'string' },
          genre: { type: 'string' },
          mood: { type: 'string' },
          difficulty: { type: 'integer' },
          targetSkill: { type: 'string' },
          personalizedReason: { type: 'string' },
          targetChapters: { type: 'integer' },
          openingTitle: { type: 'string' },
          openingScene: { type: 'string' },
          writingTaskType: { type: 'string' },
          writingTask: { type: 'string' },
          suggestedWordCount: { type: 'integer' },
          decisions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                label: { type: 'string' },
                description: { type: 'string' },
              },
              required: ['id', 'label', 'description'],
            },
          },
          continuitySeeds: { type: 'array', items: { type: 'string' } },
          storyMemory: storyMemorySchema,
        },
        required: [
          'title',
          'tagline',
          'genre',
          'mood',
          'targetChapters',
          'openingTitle',
          'openingScene',
          'writingTaskType',
          'writingTask',
          'suggestedWordCount',
          'decisions',
          'continuitySeeds',
          'storyMemory',
        ],
      },
    });

    res.json({
      ...data,
      difficulty: safeDifficulty,
      targetSkill: weakSkill || data.targetSkill || 'storytelling',
      targetChapters: Math.min(6, Math.max(4, Number(data.targetChapters) || 5)),
    });
  } catch (err) {
    handleApiError(res, err, 'Could not generate a new story scenario.');
  }
});

// 2. Evaluate Story Chapter Writing (plus Before & After Comparison Analysis)
app.post('/api/story/evaluate', async (req: Request, res: Response) => {
  try {
    const {
      storyTitle,
      chapterNumber,
      sceneText,
      decision,
      writingTask,
      userWriting,
      previousDraft,
      weakSkills = [],
    } = req.body ?? {};

    if (!userWriting || typeof userWriting !== 'string' || userWriting.trim().length < 10) {
      return res
        .status(400)
        .json({ error: 'Please write at least a couple of sentences before requesting feedback.' });
    }

    const safeUserWriting = capText(userWriting, 8000);
    const safePrevDraft = capText(previousDraft, 8000);
    const safeScene = capText(sceneText, 2500);
    const safeTitle = capText(storyTitle, 200) || 'Untitled Story';
    const safeDecision = capText(decision, 500);
    const safeTask = capText(writingTask, 500);
    const safeWeakSkills = asStringArray(weakSkills, 8, 60);
    const safeChapterNum = Math.min(50, Math.max(1, Math.round(Number(chapterNumber) || 1)));

    const ai = getAiClient();
    const isRewrite = Boolean(safePrevDraft.length > 0);

    const raw = await runStructuredJson<Record<string, unknown>>(ai, {
      context: 'evaluating writing',
      system_instruction:
        'You are StoryVerse’s personalized creative-writing mentor. CRITICAL RULES: (1) Quote ONLY exact words/sentences present in the writer’s submission—never invent or hallucinate quotes. (2) Preserve the writer’s original voice and intent; NEVER rewrite the whole passage. (3) Avoid generic praise—be specific and educational. (4) Scores are approximate learning indicators meant for growth, not objective grades.',
      input: `Story: "${safeTitle}" — Chapter ${safeChapterNum}
Scene context: ${safeScene}
Writer's chosen decision: ${safeDecision}
Writing task: ${safeTask}
${safeWeakSkills.length > 0 ? `Writer's recent focus areas: ${safeWeakSkills.join(', ')}` : ''}
${
  isRewrite
    ? `ORIGINAL DRAFT:\n"""\n${safePrevDraft}\n"""\n\nIMPROVED REWRITE:\n"""\n${safeUserWriting}\n"""\nInclude BOTH comparisonNote AND detailed comparisonAnalysis explaining real changes in grammar, vocabulary, emotionalExpression, descriptiveWriting, and overallSummary.`
    : `WRITER'S SUBMISSION:\n"""\n${safeUserWriting}\n"""`
}

Identify:
- strongestSentences (exact quotes)
- weakExpressions (exact repetitive/flat words found, or empty)
- unclearSentences (exact confusing clauses, or empty)
- demonstratedTechnique (specific technique used)
- 2-3 sentence-level alternatives explaining WHY each works
- dialogueFeedback (note natural voice/subtext if dialogue exists, or internal voice clarity if not)
- one concrete learning tip and one small practice challenge.`,
      schema: evaluationSchema,
    });

    res.json(sanitizeEvaluation(raw, isRewrite));
  } catch (err) {
    handleApiError(res, err, 'Could not evaluate your writing.');
  }
});

// 3. Continue Story with Structured Story Memory & Long-Story Context
app.post('/api/story/continue', async (req: Request, res: Response) => {
  try {
    const {
      storyTitle,
      premise,
      targetChapters = 5,
      chapterHistory = [],
      continuityNotes = [],
      storyMemory,
      latestDecision,
      latestUserWriting,
      action = 'next',
    } = req.body ?? {};

    const ai = getAiClient();
    const safeTitle = capText(storyTitle, 200) || 'Untitled Story';
    const safePremise = capText(premise, 1500);
    const safeDecision = capText(latestDecision, 400);
    const safeLatestWriting = capText(latestUserWriting, 8000);
    const safeTargetChapters = Math.min(12, Math.max(2, Math.round(Number(targetChapters) || 5)));
    const safeContinuity = asStringArray(continuityNotes, 15, 250);
    const safeHistory = Array.isArray(chapterHistory)
      ? chapterHistory.slice(-20).map((c) => ({
          number: Math.min(50, Math.max(1, Math.round(Number(c?.number) || 1))),
          title: capText(c?.title, 150),
          scene: capText(c?.scene, 1200),
          decision: capText(c?.decision, 300),
          writing: capText(c?.writing, 2500),
        }))
      : [];
    const safeMemoryJson = storyMemory ? JSON.stringify(storyMemory).slice(0, 6000) : '';

    if (action === 'finalize') {
      const historySummary = summarizeHistoryForLongStory(safeHistory);
      const data = await runStructuredJson<Record<string, unknown>>(ai, {
        context: 'finalizing story',
        system_instruction:
          'You are StoryVerse’s literary mentor celebrating the writer’s completed original story. Never alter or rewrite their ending. Ground your reflection strictly in the chapters and final ending they wrote.',
        input: `Story Title: "${safeTitle}"
Premise: ${safePremise}
${historySummary}

Final Ending written by the user:
"""
${safeLatestWriting}
"""

Provide a poetic subtitle, a warm 3-sentence reflection on how the user’s exact choices shaped the story, one standout motif or emotional arc they created, and one specific next-step writing focus.`,
        schema: {
          type: 'object',
          properties: {
            subtitle: { type: 'string' },
            reflection: { type: 'string' },
            standoutMotif: { type: 'string' },
            nextGrowthFocus: { type: 'string' },
          },
          required: ['subtitle', 'reflection', 'standoutMotif', 'nextGrowthFocus'],
        },
      });
      return res.json(data);
    }

    const nextChapterNumber = safeHistory.length + 1;
    const isFinalChapter = nextChapterNumber >= safeTargetChapters;
    const historyText = summarizeHistoryForLongStory(safeHistory);

    const data = await runStructuredJson<Record<string, unknown>>(ai, {
      context: 'continuing story',
      system_instruction:
        'You are StoryVerse’s storytelling game master. Continue the narrative with MEANINGFUL CONSEQUENCES driven directly by the user’s exact decision and written passage. STRICT CONTINUITY: Keep every character’s personality, motivation, relationship, location, and timeline consistent with prior chapters. NEVER finish or resolve the story on intermediate chapters. On the final chapter, set up the resonant climax and leave the ending completely in the USER’s hands.',
      input: `Story: "${safeTitle}"
Premise: ${safePremise}
Target chapters: ${safeTargetChapters}
Continuity notes: ${safeContinuity.length > 0 ? safeContinuity.join('; ') : 'none'}
Structured Story Memory: ${safeMemoryJson || 'Use chapter history.'}

${historyText}

Writer's latest decision: ${safeDecision}
Writer's latest written passage:
"""
${safeLatestWriting}
"""

Generate Chapter ${nextChapterNumber} (${
        isFinalChapter
          ? 'FINAL CHAPTER — bring the story to its dramatic, emotionally earned climax and invite the WRITER to craft their own final ending. Do NOT resolve it for them.'
          : 'advance the plot with clear cause-and-effect consequences of the user’s choice and writing, ending on an intriguing decision point with 4 choices.'
      }).
Scene length: 105-150 words, second person present tense.
Also return updatedStoryMemory keeping all prior facts intact, updating character profiles (name, personality, motivation, relationship), locations, events, relationships, mysteries, decisions, and timeline step.`,
      schema: {
        type: 'object',
        properties: {
          chapterTitle: { type: 'string' },
          sceneDescription: { type: 'string' },
          isEndingChapter: { type: 'boolean' },
          writingTaskType: { type: 'string' },
          writingTask: { type: 'string' },
          suggestedWordCount: { type: 'integer' },
          decisions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                label: { type: 'string' },
                description: { type: 'string' },
              },
              required: ['id', 'label', 'description'],
            },
          },
          newContinuityNotes: { type: 'array', items: { type: 'string' } },
          updatedStoryMemory: storyMemorySchema,
        },
        required: [
          'chapterTitle',
          'sceneDescription',
          'isEndingChapter',
          'writingTaskType',
          'writingTask',
          'suggestedWordCount',
          'decisions',
          'newContinuityNotes',
          'updatedStoryMemory',
        ],
      },
    });

    res.json({
      ...data,
      isEndingChapter: isFinalChapter || Boolean(data.isEndingChapter),
    });
  } catch (err) {
    handleApiError(res, err, 'Could not continue the story.');
  }
});

// 4. Dedicated AI Writing Mentor Review (context-aware with weak skills)
app.post('/api/mentor/review', async (req: Request, res: Response) => {
  try {
    const {
      text,
      focus = 'All Skills',
      genre = 'Creative Fiction',
      title = 'Untitled Piece',
      weakSkills = [],
    } = req.body ?? {};
    if (!text || typeof text !== 'string' || text.trim().length < 12) {
      return res
        .status(400)
        .json({ error: 'Please share at least a sentence or two for your mentor to review.' });
    }

    const safeText = capText(text, 8000);
    const safeTitle = capText(title, 200) || 'Untitled Piece';
    const safeGenre = capText(genre, 120) || 'Creative Fiction';
    const safeFocus = capText(focus, 160) || 'All Skills';
    const safeWeakSkills = asStringArray(weakSkills, 8, 60);

    const ai = getAiClient();
    const raw = await runStructuredJson<Record<string, unknown>>(ai, {
      context: 'reviewing your writing',
      system_instruction:
        'You are StoryVerse’s patient, perceptive creative writing mentor. Quote ONLY exact lines present in the user’s submission. Never rewrite their entire piece. Teach craft while protecting the writer’s authentic voice and intention.',
      input: `Piece title: "${safeTitle}"
Genre: ${safeGenre}
Requested coaching focus: ${safeFocus}
${safeWeakSkills.length > 0 ? `Writer's ongoing growth priorities: ${safeWeakSkills.join(', ')}` : ''}

Writer's submission:
"""
${safeText}
"""

Provide an honest, encouraging evaluation across Grammar, Vocabulary, Sentence Construction, Clarity, Emotional Expression, Descriptive Writing, Creativity & Originality, Story Structure, and Dialogue Writing. Quote exact strongestSentences, weakExpressions, unclearSentences, identify demonstratedTechnique, give 2-3 targeted sentence alternatives with explanations, one learning tip, and one practice challenge.`,
      schema: evaluationSchema,
    });

    res.json(sanitizeEvaluation(raw, false));
  } catch (err) {
    handleApiError(res, err, 'Could not complete the mentor review.');
  }
});

// 5. Writing Studio Quick Assistance
app.post('/api/studio/assist', async (req: Request, res: Response) => {
  try {
    const { mode, text, context = '' } = req.body ?? {};
    if (!text || typeof text !== 'string' || text.trim().length < 3) {
      return res.status(400).json({ error: 'Please enter or select text to get suggestions.' });
    }

    const safeText = capText(text, 4000);
    const safeContext = capText(context, 1500);
    const ai = getAiClient();
    const modePrompt =
      mode === 'sentence-improve'
        ? `Offer 3 distinct ways to elevate this exact sentence (sensory, emotional, tighter rhythm). Briefly explain why each works. Do NOT rewrite the whole draft.\nSentence: "${safeText}"\nContext: ${safeContext}`
        : mode === 'vocabulary'
          ? `Suggest 6 contextually accurate, evocative words or phrases to enrich this passage. Include part of speech, nuanced meaning, and a brief usage example.\nPassage: "${safeText}"`
          : `Offer 3 creative questions or next-beat sparks (NOT full story paragraphs) to help the writer decide what happens next.\nPassage: "${safeText}"`;

    const data = await runStructuredJson<Record<string, unknown>>(ai, {
      context: 'generating studio suggestions',
      system_instruction:
        'You are a refined writing assistant in StoryVerse’s Writing Studio. Always empower the writer’s own voice rather than writing the story for them.',
      input: modePrompt,
      schema: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                suggestion: { type: 'string' },
                explanation: { type: 'string' },
              },
              required: ['title', 'suggestion', 'explanation'],
            },
          },
        },
        required: ['heading', 'items'],
      },
    });

    res.json(data);
  } catch (err) {
    handleApiError(res, err, 'Could not generate studio suggestions.');
  }
});

// 5b. Sentence-Level AI Coaching (contextual feedback + 3 style-varied alternatives)
app.post('/api/coach/sentence', async (req: Request, res: Response) => {
  try {
    const { sentence, fullPassage = '', genre = 'Creative Fiction', storyContext = '' } =
      req.body ?? {};
    if (!sentence || typeof sentence !== 'string' || sentence.trim().length < 4) {
      return res.status(400).json({ error: 'Please select a complete sentence to coach.' });
    }

    const safeSentence = capText(sentence, 1000);
    const safePassage = capText(fullPassage, 4000);
    const safeGenre = capText(genre, 120) || 'Creative Fiction';
    const safeStoryContext = capText(storyContext, 1000);

    const ai = getAiClient();
    const data = await runStructuredJson<Record<string, unknown>>(ai, {
      context: 'coaching sentence',
      system_instruction:
        'You are StoryVerse’s precision sentence-level writing coach. Analyze ONLY the selected sentence within its surrounding passage context. Preserve the writer’s exact meaning and intent. Provide EXACTLY 3 alternative expressions in genuinely different writing styles (for example: "Sensory & Atmospheric", "Intimate & Emotional", and "Crisp & Direct"), naming the craft technique and explaining why each works. Do not rewrite the entire passage.',
      input: `Genre: ${safeGenre}
${safeStoryContext ? `Story/scene context: ${safeStoryContext}` : ''}
Full surrounding passage:
"""
${safePassage}
"""

Selected sentence to coach:
"""
${safeSentence}
"""

Identify:
- weakExpressions (exact flat words or clichés found inside the selected sentence, or empty array)
- repetitiveWords (exact words repeated in the sentence or right beside it in the passage, or empty array)
- unclearDescription (specific clarity/imagery note, or say "Clear and grounded.")
- grammarNotes (concise grammar/rhythm note)
- alternatives (EXACTLY 3 distinct styles with style label, rewritten sentence, technique name, and explanation).`,
      schema: {
        type: 'object',
        properties: {
          selectedSentence: { type: 'string' },
          overallNote: { type: 'string' },
          weakExpressions: { type: 'array', items: { type: 'string' } },
          repetitiveWords: { type: 'array', items: { type: 'string' } },
          unclearDescription: { type: 'string' },
          grammarNotes: { type: 'string' },
          alternatives: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                style: { type: 'string' },
                text: { type: 'string' },
                technique: { type: 'string' },
                explanation: { type: 'string' },
              },
              required: ['style', 'text', 'technique', 'explanation'],
            },
          },
        },
        required: [
          'selectedSentence',
          'overallNote',
          'weakExpressions',
          'repetitiveWords',
          'unclearDescription',
          'grammarNotes',
          'alternatives',
        ],
      },
    });

    res.json({
      ...data,
      selectedSentence: sentence.trim(),
      weakExpressions: asStringArray(data.weakExpressions, 5),
      repetitiveWords: asStringArray(data.repetitiveWords, 5),
      alternatives: Array.isArray(data.alternatives) ? data.alternatives.slice(0, 3) : [],
    });
  } catch (err) {
    handleApiError(res, err, 'Could not analyze that sentence.');
  }
});

// 6. Creative Thinking Games Evaluation (with difficulty & timer support)
app.post('/api/games/evaluate', async (req: Request, res: Response) => {
  try {
    const {
      gameName,
      prompt,
      responseText,
      difficulty = 'intermediate',
      timedSeconds,
    } = req.body ?? {};
    if (!responseText || typeof responseText !== 'string' || responseText.trim().length < 5) {
      return res
        .status(400)
        .json({ error: 'Please write your creative response before submitting.' });
    }

    const safeGameName = capText(gameName, 120) || 'Creative Game';
    const safePrompt = capText(prompt, 600);
    const safeResponse = capText(responseText, 4000);
    const safeDiff =
      difficulty === 'beginner' || difficulty === 'advanced' ? difficulty : 'intermediate';
    const safeTimer = timedSeconds && Number.isFinite(Number(timedSeconds))
      ? Math.min(3600, Math.max(0, Math.round(Number(timedSeconds))))
      : 0;

    const ai = getAiClient();
    const diffBonus = safeDiff === 'advanced' ? 12 : safeDiff === 'intermediate' ? 6 : 0;
    const timerBonus = safeTimer > 0 ? 5 : 0;

    const data = await runStructuredJson<Record<string, unknown>>(ai, {
      context: 'evaluating game response',
      system_instruction:
        'You are a lively, encouraging creative writing game host at StoryVerse. Teach the real craft technique behind the game, celebrate specific lines the player actually wrote, and offer one refined alternative spark without rewriting their whole entry.',
      input: `Mini-game: ${safeGameName}
Difficulty: ${safeDiff}${safeTimer ? ` (Completed timed challenge: ${safeTimer}s)` : ''}
Challenge prompt: ${safePrompt}
Player's response:
"""
${safeResponse}
"""`,
      schema: {
        type: 'object',
        properties: {
          praise: { type: 'string' },
          growthTip: { type: 'string' },
          alternativeSpark: { type: 'string' },
          craftPrinciple: { type: 'string' },
          craftLesson: { type: 'string', description: 'One concise craft takeaway explaining how to reuse this technique in real stories.' },
          nextDifficultyTip: { type: 'string', description: 'One suggestion for leveling up on the next round.' },
          xpEarned: { type: 'integer' },
          skillBoosted: {
            type: 'string',
            description:
              'One of: vocabulary, grammar, descriptiveWriting, emotionalExpression, creativity, storytelling, sentenceConstruction, dialogueWriting, clarity',
          },
        },
        required: [
          'praise',
          'growthTip',
          'alternativeSpark',
          'craftPrinciple',
          'craftLesson',
          'nextDifficultyTip',
          'xpEarned',
          'skillBoosted',
        ],
      },
    });

    const baseXp = Math.min(50, Math.max(20, Number(data.xpEarned) || 28));
    res.json({
      ...data,
      xpEarned: Math.min(70, baseXp + diffBonus + timerBonus),
    });
  } catch (err) {
    handleApiError(res, err, 'Could not evaluate your game response.');
  }
});

// 7. 30-Day Program Day Evaluation
app.post('/api/program/evaluate-day', async (req: Request, res: Response) => {
  try {
    const {
      day,
      title,
      scenario,
      writingExercise,
      vocabWord,
      improvementTarget,
      writingText,
      vocabSentence,
    } = req.body ?? {};
    if (!writingText || String(writingText).trim().length < 10) {
      return res.status(400).json({ error: 'Please complete today’s writing exercise first.' });
    }
    const safeDay = Math.min(30, Math.max(1, Math.round(Number(day) || 1)));
    const safeTitle = capText(title, 200);
    const safeScenario = capText(scenario, 800);
    const safeExercise = capText(writingExercise, 800);
    const safeVocabWord = capText(vocabWord, 80);
    const safeTarget = capText(improvementTarget, 400);
    const safeWriting = capText(writingText, 6000);
    const safeVocabSentence = capText(vocabSentence, 600);
    const ai = getAiClient();
    const data = await runStructuredJson<Record<string, unknown>>(ai, {
      context: 'evaluating 30-day program exercise',
      system_instruction:
        'You are StoryVerse’s 30-day writing coach. Quote an exact phrase from the writer’s work, focus tightly on today’s improvementTarget, and evaluate their vocabulary sentence kindly.',
      input: `30-Day Program — Day ${safeDay}: "${safeTitle}"
Scenario: ${safeScenario}
Exercise: ${safeExercise}
Today's improvement target: ${safeTarget}
Target vocabulary word: "${safeVocabWord}"

Writer's exercise response:
"""
${safeWriting}
"""

Writer's vocabulary sentence:
"""
${safeVocabSentence || '(Not provided)'}
"""`,
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          strengthQuote: { type: 'string' },
          improvementNote: { type: 'string' },
          vocabFeedback: { type: 'string' },
          alternativeLine: { type: 'string' },
          nextTip: { type: 'string' },
          xpEarned: { type: 'integer' },
        },
        required: [
          'summary',
          'strengthQuote',
          'improvementNote',
          'vocabFeedback',
          'alternativeLine',
          'nextTip',
          'xpEarned',
        ],
      },
    });
    res.json({
      ...data,
      xpEarned: Math.min(60, Math.max(25, Number(data.xpEarned) || 35)),
    });
  } catch (err) {
    handleApiError(res, err, 'Could not evaluate today’s program exercise.');
  }
});

// 8. Weekly Writing Assessment (3 exercises + comparison with previous progress)
app.post('/api/assessment/weekly', async (req: Request, res: Response) => {
  try {
    const {
      weekNumber = 1,
      descriptivePrompt,
      descriptiveWriting,
      emotionalPrompt,
      emotionalWriting,
      storytellingPrompt,
      storytellingWriting,
      previousSummary,
      skills,
    } = req.body ?? {};

    if (!descriptiveWriting || !emotionalWriting || !storytellingWriting) {
      return res
        .status(400)
        .json({ error: 'Please complete all three weekly assessment exercises.' });
    }

    const safeWeek = Math.min(520, Math.max(1, Math.round(Number(weekNumber) || 1)));
    const safeSkillsJson = JSON.stringify(skills ?? {}).slice(0, 1000);
    const safePrevSummary = capText(previousSummary, 1500);
    const safeDescPrompt = capText(descriptivePrompt, 600);
    const safeDescWrite = capText(descriptiveWriting, 4000);
    const safeEmotPrompt = capText(emotionalPrompt, 600);
    const safeEmotWrite = capText(emotionalWriting, 4000);
    const safeStoryPrompt = capText(storytellingPrompt, 600);
    const safeStoryWrite = capText(storytellingWriting, 4000);

    const ai = getAiClient();
    const data = await runStructuredJson<Record<string, unknown>>(ai, {
      context: 'evaluating weekly writing assessment',
      system_instruction:
        'You are StoryVerse’s senior writing educator conducting a transparent weekly assessment. Never present subjective creativity scores as objective facts. Cite exact short excerpts directly from the user’s submitted exercises and provide concrete next-week exercises.',
      input: `Week ${safeWeek} Writing Assessment
Current skill learning indicators: ${safeSkillsJson}
${safePrevSummary ? `Previous assessment summary for comparison: ${safePrevSummary}` : 'This is the writer’s first baseline assessment.'}

1. Descriptive Exercise Prompt: ${safeDescPrompt}
Submission: """${safeDescWrite}"""

2. Emotional Expression Prompt: ${safeEmotPrompt}
Submission: """${safeEmotWrite}"""

3. Creative Storytelling Prompt: ${safeStoryPrompt}
Submission: """${safeStoryWrite}"""`,
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          skillsImproved: { type: 'array', items: { type: 'string' } },
          skillsNeedingAttention: { type: 'array', items: { type: 'string' } },
          actualWritingExamples: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                excerpt: { type: 'string' },
                note: { type: 'string' },
              },
              required: ['excerpt', 'note'],
            },
          },
          comparisonWithPrevious: { type: 'string' },
          recommendedExercises: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                focus: { type: 'string' },
                prompt: { type: 'string' },
              },
              required: ['title', 'focus', 'prompt'],
            },
          },
          transparencyNote: { type: 'string' },
        },
        required: [
          'summary',
          'skillsImproved',
          'skillsNeedingAttention',
          'actualWritingExamples',
          'comparisonWithPrevious',
          'recommendedExercises',
          'transparencyNote',
        ],
      },
    });

    res.json(data);
  } catch (err) {
    handleApiError(res, err, 'Could not complete the weekly writing assessment.');
  }
});

// 9. Vocabulary Lab
app.post('/api/vocabulary/generate', async (req: Request, res: Response) => {
  try {
    const { action = 'word', category = 'Descriptive', word = '', sentence = '', existingWords = [] } =
      req.body ?? {};
    const ai = getAiClient();

    const safeWord = capText(word, 80);
    const safeSentence = capText(sentence, 600);
    const safeCategory = capText(category, 80) || 'Descriptive';
    const safeExistingWords = asStringArray(existingWords, 40, 60);

    if (action === 'check-sentence') {
      if (!safeWord || safeSentence.length < 5) {
        return res.status(400).json({ error: 'Please write a sentence using the word.' });
      }
      const data = await runStructuredJson<Record<string, unknown>>(ai, {
        context: 'checking vocabulary sentence',
        system_instruction:
          'You are a literary vocabulary tutor at StoryVerse. Evaluate how naturally and vividly the writer used the target word in their sentence.',
        input: `Target word/expression: "${safeWord}"\nWriter's sentence: "${safeSentence}"`,
        schema: {
          type: 'object',
          properties: {
            usedNaturally: { type: 'boolean' },
            feedback: { type: 'string' },
            nuanceTip: { type: 'string' },
            polishedExample: { type: 'string' },
            xpEarned: { type: 'integer' },
          },
          required: ['usedNaturally', 'feedback', 'nuanceTip', 'polishedExample', 'xpEarned'],
        },
      });
      return res.json(data);
    }

    const data = await runStructuredJson<Record<string, unknown>>(ai, {
      context: 'generating vocabulary word',
      system_instruction:
        'You are StoryVerse’s vocabulary curator. Select a rich, usable literary word or poetic expression suited for evocative storytelling.',
      input: `Provide one new evocative vocabulary entry in category: "${safeCategory}".
Avoid repeating: ${safeExistingWords.length > 0 ? safeExistingWords.join(', ') : 'none'}.`,
      schema: {
        type: 'object',
        properties: {
          word: { type: 'string' },
          pronunciation: { type: 'string' },
          partOfSpeech: { type: 'string' },
          category: { type: 'string' },
          definition: { type: 'string' },
          nuanceNote: { type: 'string' },
          synonyms: { type: 'array', items: { type: 'string' } },
          examples: { type: 'array', items: { type: 'string' } },
          metaphorExample: { type: 'string' },
          challengePrompt: { type: 'string' },
        },
        required: [
          'word',
          'pronunciation',
          'partOfSpeech',
          'category',
          'definition',
          'nuanceNote',
          'synonyms',
          'examples',
          'metaphorExample',
          'challengePrompt',
        ],
      },
    });
    res.json(data);
  } catch (err) {
    handleApiError(res, err, 'Could not generate vocabulary content.');
  }
});

// 10. Personalized Analytics Recommendations (grounded in real performance)
app.post('/api/analytics/recommendations', async (req: Request, res: Response) => {
  try {
    const { skills, stats, recentActivities = [] } = req.body ?? {};
    const ai = getAiClient();

    const safeStatsJson = JSON.stringify(stats ?? {}).slice(0, 2000);
    const safeSkillsJson = JSON.stringify(skills ?? {}).slice(0, 1000);
    const safeActivities = asStringArray(recentActivities, 8, 200);

    const data = await runStructuredJson<Record<string, unknown>>(ai, {
      context: 'generating recommendations',
      system_instruction:
        'You are StoryVerse’s writing growth strategist. Base every recommendation strictly on the writer’s recorded stats and weaker skills—no generic motivational fluff. Note clearly that scores are approximate learning indicators.',
      input: `Writer stats: ${safeStatsJson}
Current skill indicators: ${safeSkillsJson}
Recent activity: ${safeActivities.length > 0 ? safeActivities.join('; ') : 'Getting started'}

Give a grounded summary and 3 specific next-step recommendations mapped to StoryVerse features (Daily Story Journey, 30-Day Program, Writing Studio, Creative Thinking Games, Vocabulary Lab, or Weekly Assessment).`,
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          recommendations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                reason: { type: 'string' },
                actionArea: { type: 'string' },
              },
              required: ['title', 'reason', 'actionArea'],
            },
          },
        },
        required: ['summary', 'recommendations'],
      },
    });
    res.json(data);
  } catch (err) {
    handleApiError(res, err, 'Could not generate personalized recommendations.');
  }
});

// 11. Adaptive Smart Writing Recommendation (after a completed activity)
app.post('/api/intelligence/recommendation', async (req: Request, res: Response) => {
  try {
    const {
      sourceTitle = 'Recent writing activity',
      latestWriting = '',
      writingProfileSummary = '',
      targetSkill = '',
    } = req.body ?? {};
    if (!latestWriting || typeof latestWriting !== 'string' || latestWriting.trim().length < 10) {
      return res
        .status(400)
        .json({ error: 'Need a short piece of writing to build a smart recommendation.' });
    }
    const ai = getAiClient();

    const safeSourceTitle = capText(sourceTitle, 200) || 'Recent writing activity';
    const safeTargetSkill = capText(targetSkill, 100) || 'general craft';
    const safeProfileSummary = capText(writingProfileSummary, 2000);
    const safeLatestWriting = capText(latestWriting, 1800);

    const data = await runStructuredJson<Record<string, unknown>>(ai, {
      context: 'generating smart writing recommendation',
      system_instruction:
        'You are StoryVerse’s Adaptive Writing Intelligence coach. Give crisp, specific, craft-based guidance grounded strictly in the user’s actual writing sample and measured habits. NEVER give generic motivational fluff ("keep it up!", "great job!", "believe in yourself"). NEVER speculate about personality or intelligence.',
      input: `Activity completed: "${safeSourceTitle}"
Recommended focus skill: ${safeTargetSkill}
Measured Writing Fingerprint:
${safeProfileSummary || 'Baseline writer (limited history)'}

Latest user writing sample:
"""
${safeLatestWriting}
"""

Return:
- strengthToDevelop (cite one exact habit or phrase the writer actually used well)
- weaknessToWorkOn (cite one specific measurable pattern or flat phrase in this sample)
- newTechnique (name + practical 1-2 sentence explanation suited to this sample)
- practiceExercise (one concrete 3-5 minute rewriting or micro-writing drill)
- suggestedVocabWord (one expressive word tailored to replace a flat habit in their prose, with partOfSpeech, definition, and usageExample).`,
      schema: {
        type: 'object',
        properties: {
          strengthToDevelop: { type: 'string' },
          weaknessToWorkOn: { type: 'string' },
          newTechnique: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              explanation: { type: 'string' },
            },
            required: ['name', 'explanation'],
          },
          practiceExercise: { type: 'string' },
          suggestedVocabWord: {
            type: 'object',
            properties: {
              word: { type: 'string' },
              partOfSpeech: { type: 'string' },
              definition: { type: 'string' },
              usageExample: { type: 'string' },
            },
            required: ['word', 'partOfSpeech', 'definition', 'usageExample'],
          },
        },
        required: [
          'strengthToDevelop',
          'weaknessToWorkOn',
          'newTechnique',
          'practiceExercise',
          'suggestedVocabWord',
        ],
      },
    });
    res.json(data);
  } catch (err) {
    handleApiError(res, err, 'Could not generate a smart writing recommendation.');
  }
});

// 12. Writing Evolution Timeline — Compare two real user writing samples
app.post('/api/intelligence/compare-samples', async (req: Request, res: Response) => {
  try {
    const {
      earlierTitle = 'Earlier Sample',
      earlierDate = '',
      earlierText = '',
      laterTitle = 'Later Sample',
      laterDate = '',
      laterText = '',
    } = req.body ?? {};
    if (
      typeof earlierText !== 'string' ||
      typeof laterText !== 'string' ||
      earlierText.trim().length < 15 ||
      laterText.trim().length < 15
    ) {
      return res
        .status(400)
        .json({ error: 'Please select two writing samples with at least a sentence each.' });
    }
    const ai = getAiClient();

    const safeEarlierTitle = capText(earlierTitle, 150) || 'Earlier Sample';
    const safeEarlierDate = capText(earlierDate, 80);
    const safeLaterTitle = capText(laterTitle, 150) || 'Later Sample';
    const safeLaterDate = capText(laterDate, 80);

    const data = await runStructuredJson<Record<string, unknown>>(ai, {
      context: 'comparing writing evolution samples',
      system_instruction:
        'You are StoryVerse’s literary growth editor. Compare two REAL writing samples strictly using sentences quoted directly from each sample. Be honest: if the samples are similar in level, describe the subtle craft differences rather than fabricating dramatic improvement. Never invent fake quotes.',
      input: `Earlier Sample ("${safeEarlierTitle}", ${safeEarlierDate}):
"""
${capText(earlierText, 1600)}
"""

Later Sample ("${safeLaterTitle}", ${safeLaterDate}):
"""
${capText(laterText, 1600)}
"""

Pick one exact representative sentence from the earlier sample (originalSentence) and one exact contrasting or stronger sentence from the later sample (improvedSentence). Explain:
- whatChanged (concrete craft difference in imagery, syntax, verbs, emotion, or rhythm)
- whyMoreEffective (honest editorial note on reader impact)
- techniqueLearned (specific craft technique demonstrated or emerging).`,
      schema: {
        type: 'object',
        properties: {
          originalSentence: { type: 'string' },
          improvedSentence: { type: 'string' },
          whatChanged: { type: 'string' },
          whyMoreEffective: { type: 'string' },
          techniqueLearned: { type: 'string' },
        },
        required: [
          'originalSentence',
          'improvedSentence',
          'whatChanged',
          'whyMoreEffective',
          'techniqueLearned',
        ],
      },
    });
    res.json(data);
  } catch (err) {
    handleApiError(res, err, 'Could not compare those two writing samples.');
  }
});

// 13. Monthly Creative Assessment across all 9 dimensions
app.post('/api/intelligence/monthly-assessment', async (req: Request, res: Response) => {
  try {
    const {
      monthLabel = 'Current Month',
      measuredStats = {},
      skills = {},
      writingSamples = [],
      previousSummary = '',
    } = req.body ?? {};
    if (!Array.isArray(writingSamples) || writingSamples.length === 0) {
      return res
        .status(400)
        .json({ error: 'Write at least one story chapter or submission before running a monthly assessment.' });
    }
    const ai = getAiClient();

    const safeMonthLabel = capText(monthLabel, 80) || 'Current Month';
    const safeMeasuredJson = JSON.stringify(measuredStats ?? {}).slice(0, 1500);
    const safeSkillsJson = JSON.stringify(skills ?? {}).slice(0, 1000);
    const safePrevSummary = capText(previousSummary, 1500);

    const sampleBlock = writingSamples
      .slice(-8)
      .map(
        (s: { title?: string; date?: string; text?: string }, i: number) =>
          `Sample ${i + 1} (${capText(s?.title, 120) || 'Untitled'}, ${capText(s?.date, 60) || 'undated'}):\n"""${capText(s?.text, 650)}"""`
      )
      .join('\n\n');

    const data = await runStructuredJson<Record<string, unknown>>(ai, {
      context: 'running monthly creative assessment',
      system_instruction:
        'You are StoryVerse’s senior creative writing assessor. Evaluate the writer across all 9 dimensions: Grammar, Vocabulary, Sentence Construction, Clarity & Coherence, Emotional Expression, Descriptive Writing, Creativity, Storytelling, and Dialogue Writing. Quote exact verbatim excerpts from the provided samples as evidence. Clearly separate objective measured writing statistics from subjective AI assessment. Never speculate about personality or intelligence, and never fabricate history that is not present.',
      input: `Monthly Creative Assessment — ${safeMonthLabel}
Objective Measured Statistics (computed from real text): ${safeMeasuredJson}
Current skill indicator bars (0-100 approximate): ${safeSkillsJson}
${safePrevSummary ? `Previous monthly assessment summary for comparison: ${safePrevSummary}` : 'This is the writer’s FIRST monthly assessment — state honestly that no earlier monthly baseline exists yet.'}

Actual writing samples submitted by the user:
${sampleBlock}

Produce:
- summary (honest overview referencing actual habits and growth)
- dimensionNotes (array of EXACTLY 9 items covering every dimension listed above, each with dimension, scoreIndicator 1-100, observation, and exact evidenceExcerpt quoted from the samples above or "Limited sample evidence" if none)
- comparisonWithPrevious (honest comparison or first-month baseline statement)
- measuredVsSubjectiveNote (1-2 sentences clearly distinguishing exact counts like sentence length/diversity from subjective AI craft impressions)
- nextMonthFocus (3 concrete, actionable focus goals for the coming month).`,
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          dimensionNotes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                dimension: { type: 'string' },
                scoreIndicator: { type: 'integer' },
                observation: { type: 'string' },
                evidenceExcerpt: { type: 'string' },
              },
              required: ['dimension', 'scoreIndicator', 'observation', 'evidenceExcerpt'],
            },
          },
          comparisonWithPrevious: { type: 'string' },
          measuredVsSubjectiveNote: { type: 'string' },
          nextMonthFocus: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'summary',
          'dimensionNotes',
          'comparisonWithPrevious',
          'measuredVsSubjectiveNote',
          'nextMonthFocus',
        ],
      },
    });

    const notes = Array.isArray(data.dimensionNotes)
      ? data.dimensionNotes.map((d: Record<string, unknown>) => ({
          dimension: String(d.dimension ?? ''),
          scoreIndicator: clampScore(d.scoreIndicator, 60),
          observation: String(d.observation ?? ''),
          evidenceExcerpt: String(d.evidenceExcerpt ?? ''),
        }))
      : [];

    res.json({
      ...data,
      dimensionNotes: notes,
      nextMonthFocus: asStringArray(data.nextMonthFocus, 4),
    });
  } catch (err) {
    handleApiError(res, err, 'Could not complete the monthly creative assessment.');
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StoryVerse server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
