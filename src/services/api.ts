import {
  GameDifficulty,
  GameEvaluation,
  MonthlyAssessmentResult,
  MonthlyMeasuredStats,
  ProgramDayProgress,
  ScenarioTemplate,
  SentenceCoachFeedback,
  SkillKey,
  SkillScores,
  SmartRecommendation,
  StoryDecision,
  StoryMemory,
  WeeklyAssessmentResult,
  WritingEvaluation,
} from '../types/storyverse';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.status = status;
  }
}

let authTokenProvider: (() => Promise<string | null>) | null = null;
let authRequiredListener: ((message: string) => void) | null = null;

export function setAuthTokenProvider(fn: () => Promise<string | null>): void {
  authTokenProvider = fn;
}

export function setAuthRequiredListener(fn: ((message: string) => void) | null): void {
  authRequiredListener = fn;
}

const DEFAULT_TIMEOUT_MS = 45000;

async function postJson<T>(
  url: string,
  body: Record<string, unknown>,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authTokenProvider) {
    try {
      const token = await authTokenProvider();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // let backend return clean 401
    }
  }

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError(
        'The request took too long and timed out. Please try again in a moment.',
        408
      );
    }
    throw new ApiError(
      'Unable to reach the server. Check your connection and try again.',
      0
    );
  } finally {
    window.clearTimeout(timer);
  }

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = payload?.error || `Request failed (${res.status}). Please try again.`;
    if (res.status === 401 && authRequiredListener) {
      authRequiredListener(errMsg);
    }
    throw new ApiError(errMsg, res.status);
  }
  if (!payload || typeof payload !== 'object') {
    throw new ApiError('Received an unexpected empty response from the server.', 502);
  }
  return payload as T;
}

function validateEvaluation(raw: Partial<WritingEvaluation>): WritingEvaluation {
  if (!raw || typeof raw !== 'object' || !raw.scores || typeof raw.summary !== 'string') {
    throw new ApiError('AI returned an incomplete writing evaluation. Please try again.', 502);
  }
  return {
    ...(raw as WritingEvaluation),
    scores: {
      grammar: Number(raw.scores.grammar) || 60,
      vocabulary: Number(raw.scores.vocabulary) || 60,
      sentenceConstruction: Number(raw.scores.sentenceConstruction) || 60,
      clarity: Number(raw.scores.clarity) || 60,
      emotionalExpression: Number(raw.scores.emotionalExpression) || 60,
      descriptiveWriting: Number(raw.scores.descriptiveWriting) || 60,
      creativity: Number(raw.scores.creativity) || 60,
      storyStructure: Number(raw.scores.storyStructure) || 60,
      dialogueWriting: Number(raw.scores.dialogueWriting) || 60,
    },
    strengths: Array.isArray(raw.strengths) ? raw.strengths : [],
    improvements: Array.isArray(raw.improvements) ? raw.improvements : [],
    strongestSentences: Array.isArray(raw.strongestSentences) ? raw.strongestSentences : [],
    weakExpressions: Array.isArray(raw.weakExpressions) ? raw.weakExpressions : [],
    unclearSentences: Array.isArray(raw.unclearSentences) ? raw.unclearSentences : [],
    vocabularySuggestions: Array.isArray(raw.vocabularySuggestions)
      ? raw.vocabularySuggestions
      : [],
    alternatives: Array.isArray(raw.alternatives) ? raw.alternatives : [],
    createdAt: new Date().toISOString(),
  };
}

export async function checkServerHealth(): Promise<{
  ok: boolean;
  aiConfigured: boolean;
  authConfigured?: boolean;
}> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch('/api/health', { signal: controller.signal });
    if (!res.ok) {
      return { ok: false, aiConfigured: false, authConfigured: false };
    }
    return res.json();
  } finally {
    window.clearTimeout(timer);
  }
}

export async function generateNewScenario(params: {
  preferredGenre: string;
  existingTitles: string[];
  weakSkill?: SkillKey;
  difficulty?: number;
  personalized?: boolean;
  writingProfileSummary?: string;
  exerciseType?: string;
  recentGenres?: string[];
  recentTargets?: string[];
}): Promise<Omit<ScenarioTemplate, 'id' | 'imageUrl'>> {
  return postJson('/api/story/new-scenario', params);
}

export async function evaluateStoryChapter(params: {
  storyTitle: string;
  chapterNumber: number;
  sceneText: string;
  decision: string;
  writingTask: string;
  userWriting: string;
  previousDraft?: string;
  weakSkills?: string[];
}): Promise<WritingEvaluation> {
  const result = await postJson<Partial<WritingEvaluation>>('/api/story/evaluate', params);
  return validateEvaluation(result);
}

export async function continueStoryChapter(params: {
  storyTitle: string;
  premise: string;
  targetChapters: number;
  chapterHistory: Array<{
    number: number;
    title: string;
    scene: string;
    decision?: string;
    writing?: string;
  }>;
  continuityNotes: string[];
  storyMemory?: StoryMemory;
  latestDecision: string;
  latestUserWriting: string;
}): Promise<{
  chapterTitle: string;
  sceneDescription: string;
  isEndingChapter: boolean;
  writingTaskType: string;
  writingTask: string;
  suggestedWordCount: number;
  decisions: StoryDecision[];
  newContinuityNotes: string[];
  updatedStoryMemory?: StoryMemory;
}> {
  return postJson('/api/story/continue', { ...params, action: 'next' });
}

export async function finalizeStoryReflection(params: {
  storyTitle: string;
  premise: string;
  chapterHistory: Array<{
    number: number;
    title: string;
    scene: string;
    decision?: string;
    writing?: string;
  }>;
  latestUserWriting: string;
}): Promise<{
  subtitle: string;
  reflection: string;
  standoutMotif: string;
  nextGrowthFocus: string;
}> {
  return postJson('/api/story/continue', { ...params, action: 'finalize' });
}

export async function requestMentorReview(params: {
  text: string;
  focus: string;
  genre: string;
  title: string;
  weakSkills?: string[];
}): Promise<WritingEvaluation> {
  const result = await postJson<Partial<WritingEvaluation>>('/api/mentor/review', params);
  return validateEvaluation(result);
}

export async function requestStudioAssist(params: {
  mode: 'sentence-improve' | 'vocabulary' | 'continue-spark';
  text: string;
  context?: string;
}): Promise<{
  heading: string;
  items: Array<{ title: string; suggestion: string; explanation: string }>;
}> {
  return postJson('/api/studio/assist', params);
}

export async function evaluateGameResponse(params: {
  gameName: string;
  prompt: string;
  responseText: string;
  difficulty?: GameDifficulty;
  timedSeconds?: number;
}): Promise<GameEvaluation> {
  return postJson('/api/games/evaluate', params);
}

export async function evaluateProgramDay(params: {
  day: number;
  title: string;
  scenario: string;
  writingExercise: string;
  vocabWord: string;
  improvementTarget: string;
  writingText: string;
  vocabSentence: string;
}): Promise<NonNullable<ProgramDayProgress['feedback']>> {
  return postJson('/api/program/evaluate-day', params);
}

export async function evaluateWeeklyAssessment(params: {
  weekNumber: number;
  descriptivePrompt: string;
  descriptiveWriting: string;
  emotionalPrompt: string;
  emotionalWriting: string;
  storytellingPrompt: string;
  storytellingWriting: string;
  previousSummary?: string;
  skills: SkillScores;
}): Promise<WeeklyAssessmentResult> {
  return postJson('/api/assessment/weekly', params);
}

export async function generateVocabWord(params: {
  category: string;
  existingWords: string[];
}): Promise<{
  word: string;
  pronunciation: string;
  partOfSpeech: string;
  category: string;
  definition: string;
  nuanceNote: string;
  synonyms: string[];
  examples: string[];
  metaphorExample: string;
  challengePrompt: string;
}> {
  return postJson('/api/vocabulary/generate', { action: 'word', ...params });
}

export async function checkVocabSentence(params: {
  word: string;
  sentence: string;
}): Promise<{
  usedNaturally: boolean;
  feedback: string;
  nuanceTip: string;
  polishedExample: string;
  xpEarned: number;
}> {
  return postJson('/api/vocabulary/generate', { action: 'check-sentence', ...params });
}

export async function fetchPersonalizedRecommendations(params: {
  skills: SkillScores;
  stats: Record<string, number | string>;
  recentActivities: string[];
}): Promise<{
  summary: string;
  recommendations: Array<{
    title: string;
    reason: string;
    actionArea: string;
  }>;
}> {
  return postJson('/api/analytics/recommendations', params);
}

export async function requestSentenceCoach(params: {
  sentence: string;
  fullPassage?: string;
  genre?: string;
  storyContext?: string;
}): Promise<SentenceCoachFeedback> {
  return postJson('/api/coach/sentence', params);
}

export async function fetchSmartRecommendation(params: {
  sourceTitle: string;
  latestWriting: string;
  writingProfileSummary: string;
  targetSkill: string;
}): Promise<SmartRecommendation> {
  return postJson('/api/intelligence/recommendation', params);
}

export async function compareWritingSamples(params: {
  earlierTitle: string;
  earlierDate: string;
  earlierText: string;
  laterTitle: string;
  laterDate: string;
  laterText: string;
}): Promise<{
  originalSentence: string;
  improvedSentence: string;
  whatChanged: string;
  whyMoreEffective: string;
  techniqueLearned: string;
}> {
  return postJson('/api/intelligence/compare-samples', params);
}

export async function evaluateMonthlyAssessment(params: {
  monthLabel: string;
  measuredStats: MonthlyMeasuredStats;
  skills: SkillScores;
  writingSamples: Array<{ title: string; date: string; text: string }>;
  previousSummary?: string;
}): Promise<MonthlyAssessmentResult> {
  return postJson('/api/intelligence/monthly-assessment', params, 65000);
}

