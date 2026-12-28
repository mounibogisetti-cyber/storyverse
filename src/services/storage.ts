import {
  ComparisonRecord,
  GameAttempt,
  Story,
  StoryVerseState,
  StudioDraft,
  VocabWord,
  WeeklyAssessment,
} from '../types/storyverse';
import {
  buildLast7Days,
  createDailyMissions,
  createInitialState,
  getTodayKey,
} from '../data/seedData';
import { sanitizeRichHtml } from '../utils/sanitizeHtml';

const STORAGE_KEY = 'storyverse_state_v1';
const BACKUP_SNAPSHOT_KEY = 'storyverse_last_good_snapshot_v1';

/**
 * Persistence adapter interface designed for a clean future migration
 * from browser localStorage to Firebase Firestore + Google Sign-In.
 *
 * NOTE: Cloud sync is NOT active in this build. When migrating to Firestore:
 * - Implement `load(uid)` / `save(uid, state)` backed by `users/{uid}` and subcollections:
 *   `stories`, `drafts`, `comparisons`, `programProgress`, `weeklyAssessments`, `vocab`.
 * - Guard writes with debouncing (>= 1s) and never store base64 images inside documents.
 */
export interface PersistenceAdapter {
  load(): StoryVerseState;
  save(state: StoryVerseState): void;
  clear(): void;
  exportJson(state: StoryVerseState): string;
  importJson(raw: string): { state: StoryVerseState; warnings: string[] };
  getStorageSummary(state: StoryVerseState): {
    approxBytes: number;
    storiesCount: number;
    draftsCount: number;
    comparisonsCount: number;
    assessmentsCount: number;
    programDaysCompleted: number;
  };
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function sanitizeStories(raw: unknown): Story[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s): s is Story => {
      return (
        isPlainObject(s) &&
        typeof s.id === 'string' &&
        typeof s.title === 'string' &&
        Array.isArray(s.chapters) &&
        s.chapters.length > 0
      );
    })
    .map((s) => ({
      ...s,
      imageUrl:
        typeof s.imageUrl === 'string' && s.imageUrl.startsWith('/src/assets/images/')
          ? s.imageUrl.replace(/\.jpg$/i, '.webp')
          : s.imageUrl,
    }));
}

function sanitizeDrafts(raw: unknown, fallback: StudioDraft[]): StudioDraft[] {
  if (!Array.isArray(raw)) return fallback;
  const valid = raw
    .filter(
      (d): d is StudioDraft => isPlainObject(d) && typeof d.id === 'string' && typeof d.title === 'string'
    )
    .map((d) => ({
      ...d,
      html: sanitizeRichHtml(typeof d.html === 'string' ? d.html : ''),
      plainText: typeof d.plainText === 'string' ? d.plainText : '',
      history: Array.isArray(d.history)
        ? d.history
            .filter((snap) => isPlainObject(snap) && typeof snap.id === 'string')
            .map((snap) => ({
              ...snap,
              html: sanitizeRichHtml(typeof snap.html === 'string' ? snap.html : ''),
              plainText: typeof snap.plainText === 'string' ? snap.plainText : '',
            }))
        : [],
    }));
  return valid.length > 0 ? valid : fallback;
}

function sanitizeVocab(raw: unknown, fallback: VocabWord[]): VocabWord[] {
  if (!Array.isArray(raw)) return fallback;
  const valid = raw.filter(
    (w): w is VocabWord => isPlainObject(w) && typeof w.id === 'string' && typeof w.word === 'string'
  );
  return valid.length > 0 ? valid : fallback;
}

function sanitizeComparisons(raw: unknown): ComparisonRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (c): c is ComparisonRecord =>
      isPlainObject(c) &&
      typeof c.id === 'string' &&
      typeof c.originalText === 'string' &&
      typeof c.improvedText === 'string'
  );
}

function sanitizeAssessments(raw: unknown): WeeklyAssessment[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (a): a is WeeklyAssessment =>
      isPlainObject(a) && typeof a.id === 'string' && isPlainObject(a.result)
  );
}

function sanitizeGames(raw: unknown): GameAttempt[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (g): g is GameAttempt =>
      isPlainObject(g) &&
      typeof g.id === 'string' &&
      typeof g.gameId === 'string' &&
      isPlainObject(g.result)
  );
}

function hydrateState(parsed: Partial<StoryVerseState>): {
  state: StoryVerseState;
  warnings: string[];
} {
  const warnings: string[] = [];
  const base = createInitialState();
  const today = getTodayKey();

  const existingHistory = Array.isArray(parsed.wordHistory) ? parsed.wordHistory : [];
  const last7 = buildLast7Days().map((point) => {
    const match = existingHistory.find((h) => h && h.date === point.date);
    return match && typeof match.words === 'number' && Number.isFinite(match.words)
      ? { ...point, words: Math.max(0, Math.round(match.words)) }
      : point;
  });

  const missions =
    parsed.missionsDate === today && Array.isArray(parsed.missions) && parsed.missions.length > 0
      ? parsed.missions
      : createDailyMissions();

  const stories = sanitizeStories(parsed.stories);
  if (Array.isArray(parsed.stories) && stories.length < parsed.stories.length) {
    warnings.push('Some malformed story entries were skipped to protect your library.');
  }

  const drafts = sanitizeDrafts(parsed.drafts, base.drafts);
  const vocab = sanitizeVocab(parsed.vocab, base.vocab);
  const comparisons = sanitizeComparisons(parsed.comparisons);
  const weeklyAssessments = sanitizeAssessments(parsed.weeklyAssessments);
  const gameAttempts = sanitizeGames(parsed.gameAttempts);

  const safeProgramProgress = isPlainObject(parsed.programProgress)
    ? (parsed.programProgress as StoryVerseState['programProgress'])
    : {};

  const safeGameBests = isPlainObject(parsed.gameBests)
    ? (parsed.gameBests as Record<string, number>)
    : {};

  const rawSkills: Record<string, unknown> = isPlainObject(parsed.skills) ? parsed.skills : {};
  const mergedSkills = { ...base.skills };
  (Object.keys(base.skills) as Array<keyof typeof base.skills>).forEach((k) => {
    const val = rawSkills[k];
    if (typeof val === 'number' && Number.isFinite(val)) {
      mergedSkills[k] = Math.min(100, Math.max(0, Math.round(val)));
    }
  });

  return {
    state: {
      ...base,
      ...parsed,
      version: 2,
      profile: {
        ...base.profile,
        ...(isPlainObject(parsed.profile) ? parsed.profile : {}),
        programStartDate:
          typeof parsed.profile?.programStartDate === 'string' && parsed.profile.programStartDate
            ? parsed.profile.programStartDate
            : today,
      },
      skills: mergedSkills,
      initialSkills: isPlainObject(parsed.initialSkills)
        ? (parsed.initialSkills as unknown as StoryVerseState['skills'])
        : { ...mergedSkills },
      stories,
      drafts,
      vocab,
      gameAttempts,
      gameBests: safeGameBests,
      mentorSessions: Array.isArray(parsed.mentorSessions) ? parsed.mentorSessions : [],
      comparisons,
      programProgress: safeProgramProgress,
      weeklyAssessments,
      monthlyAssessments: Array.isArray(parsed.monthlyAssessments)
        ? parsed.monthlyAssessments
        : [],
      evolutionComparisons: Array.isArray(parsed.evolutionComparisons)
        ? parsed.evolutionComparisons
        : [],
      smartRecommendationCache: isPlainObject(parsed.smartRecommendationCache)
        ? (parsed.smartRecommendationCache as unknown as StoryVerseState['smartRecommendationCache'])
        : undefined,
      adaptiveScenarioHistory: Array.isArray(parsed.adaptiveScenarioHistory)
        ? parsed.adaptiveScenarioHistory
        : [],
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
      customScenarios: Array.isArray(parsed.customScenarios) ? parsed.customScenarios : [],
      missions,
      missionsDate: today,
      wordHistory: last7,
    },
    warnings,
  };
}

export const localStorageAdapter: PersistenceAdapter = {
  load(): StoryVerseState {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoryVerseState>;
        if (isPlainObject(parsed)) {
          return hydrateState(parsed).state;
        }
      }
    } catch (err) {
      console.warn('Primary StoryVerse storage could not be parsed, attempting recovery:', err);
      try {
        const backupRaw = window.localStorage.getItem(BACKUP_SNAPSHOT_KEY);
        if (backupRaw) {
          const parsedBackup = JSON.parse(backupRaw) as Partial<StoryVerseState>;
          if (isPlainObject(parsedBackup)) {
            return hydrateState(parsedBackup).state;
          }
        }
      } catch {
        // ignore and return fresh state
      }
    }
    return createInitialState();
  },

  save(state: StoryVerseState): void {
    try {
      const serialized = JSON.stringify(state);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      // Keep a safety snapshot of valid state
      if (state.stories.length > 0 || state.drafts.length > 0) {
        window.localStorage.setItem(BACKUP_SNAPSHOT_KEY, serialized);
      }
    } catch (err) {
      console.warn('Could not persist StoryVerse state:', err);
    }
  },

  clear(): void {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(BACKUP_SNAPSHOT_KEY);
    } catch {
      // ignore
    }
  },

  exportJson(state: StoryVerseState): string {
    return JSON.stringify(
      {
        app: 'StoryVerse',
        exportedAt: new Date().toISOString(),
        schemaVersion: 2,
        data: state,
      },
      null,
      2
    );
  },

  importJson(raw: string): { state: StoryVerseState; warnings: string[] } {
    if (!raw || typeof raw !== 'string') {
      throw new Error('Backup file is empty.');
    }
    let parsedEnvelope: unknown;
    try {
      parsedEnvelope = JSON.parse(raw);
    } catch {
      throw new Error('Backup file is not valid JSON.');
    }
    if (!isPlainObject(parsedEnvelope)) {
      throw new Error('Backup file format is unrecognized.');
    }
    const payload = isPlainObject(parsedEnvelope.data)
      ? (parsedEnvelope.data as Partial<StoryVerseState>)
      : (parsedEnvelope as Partial<StoryVerseState>);

    const hasKnownKeys =
      'profile' in payload || 'stories' in payload || 'drafts' in payload || 'vocab' in payload;
    if (!hasKnownKeys) {
      throw new Error('This JSON file does not contain StoryVerse data.');
    }

    return hydrateState(payload);
  },

  getStorageSummary(state: StoryVerseState) {
    let approxBytes = 0;
    try {
      approxBytes = new Blob([JSON.stringify(state)]).size;
    } catch {
      approxBytes = JSON.stringify(state).length;
    }
    return {
      approxBytes,
      storiesCount: state.stories.length,
      draftsCount: state.drafts.length,
      comparisonsCount: state.comparisons.length,
      assessmentsCount: state.weeklyAssessments.length,
      programDaysCompleted: Object.values(state.programProgress).filter((p) => Boolean(p.completedAt))
        .length,
    };
  },
};
