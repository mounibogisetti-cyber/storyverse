import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Award, Loader2, Menu, X } from 'lucide-react';
import {
  ActivityItem,
  AppSection,
  ComparisonRecord,
  EvolutionComparison,
  GameAttempt,
  MentorSession,
  MonthlyAssessment,
  ProgramDayProgress,
  ScenarioTemplate,
  SkillKey,
  SkillScores,
  Story,
  StoryVerseState,
  StudioDraft,
  UserProfile,
  VocabWord,
  WeeklyAssessment,
  WritingEvaluation,
} from './types/storyverse';
import { ACHIEVEMENT_DEFINITIONS, computeUnlockedAchievements } from './data/achievements';
import { buildWritingFingerprint } from './utils/writingIntelligence';
import { fetchSmartRecommendation, setAuthRequiredListener } from './services/api';
import { pushWorkspaceToCloud } from './services/cloudSync';
import {
  INITIAL_SCENARIOS,
  SKILL_LABELS,
  countWords,
  createInitialState,
  getLevelInfo,
  getTodayKey,
} from './data/seedData';
import { localStorageAdapter } from './services/storage';
import { useAuth } from './contexts/AuthContext';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { AuthModal } from './components/AuthModal';

const DailyStoryJourneyView = lazy(() =>
  import('./components/DailyStoryJourneyView').then((m) => ({ default: m.DailyStoryJourneyView }))
);
const WritingStudioView = lazy(() =>
  import('./components/WritingStudioView').then((m) => ({ default: m.WritingStudioView }))
);
const CreativeGamesView = lazy(() =>
  import('./components/CreativeGamesView').then((m) => ({ default: m.CreativeGamesView }))
);
const VocabularyLabView = lazy(() =>
  import('./components/VocabularyLabView').then((m) => ({ default: m.VocabularyLabView }))
);
const AIMentorView = lazy(() =>
  import('./components/AIMentorView').then((m) => ({ default: m.AIMentorView }))
);
const MyStoriesView = lazy(() =>
  import('./components/MyStoriesView').then((m) => ({ default: m.MyStoriesView }))
);
const ProgressAnalyticsView = lazy(() =>
  import('./components/ProgressAnalyticsView').then((m) => ({ default: m.ProgressAnalyticsView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);

function SectionLoader() {
  return (
    <div className="flex items-center justify-center min-h-[320px] text-[#734FA8] gap-2.5 text-sm">
      <Loader2 className="w-4 h-4 animate-spin" />
      <span>Loading section...</span>
    </div>
  );
}

function computeStreak(profile: UserProfile): UserProfile {
  const today = getTodayKey();
  if (profile.lastActiveDate === today) return profile;
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(
    yesterday.getDate()
  ).padStart(2, '0')}`;
  return {
    ...profile,
    streak: profile.lastActiveDate === yKey ? profile.streak + 1 : 1,
    lastActiveDate: today,
  };
}

function blendSkills(current: SkillScores, evalScores: WritingEvaluation['scores']): SkillScores {
  const blend = (prev: number, incoming: number) =>
    Math.round(Math.min(100, Math.max(10, prev * 0.72 + incoming * 0.28)));
  return {
    vocabulary: blend(current.vocabulary, evalScores.vocabulary),
    grammar: blend(current.grammar, evalScores.grammar),
    descriptiveWriting: blend(current.descriptiveWriting, evalScores.descriptiveWriting),
    emotionalExpression: blend(current.emotionalExpression, evalScores.emotionalExpression),
    creativity: blend(current.creativity, evalScores.creativity),
    storytelling: blend(current.storytelling, evalScores.storyStructure),
    sentenceConstruction: blend(current.sentenceConstruction, evalScores.sentenceConstruction),
    dialogueWriting: blend(
      current.dialogueWriting,
      evalScores.dialogueWriting ?? evalScores.emotionalExpression
    ),
    clarity: blend(current.clarity, evalScores.clarity),
  };
}

function addTodayWords(state: StoryVerseState, delta: number): StoryVerseState['wordHistory'] {
  if (delta <= 0) return state.wordHistory;
  const today = getTodayKey();
  return state.wordHistory.map((point) =>
    point.date === today ? { ...point, words: point.words + delta } : point
  );
}

function prependActivity(activities: ActivityItem[], item: Omit<ActivityItem, 'id' | 'timestamp'>) {
  return [
    {
      ...item,
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    },
    ...activities,
  ].slice(0, 30);
}

function markMission(
  missions: StoryVerseState['missions'],
  kind: StoryVerseState['missions'][number]['kind']
) {
  return missions.map((m) => (m.kind === kind ? { ...m, completed: true } : m));
}

export default function App() {
  const { user, emailVerified, openAuthPrompt, refreshQuota, refreshUser } = useAuth();
  const [state, setState] = useState<StoryVerseState>(() => localStorageAdapter.load());
  const [section, setSection] = useState<AppSection>('dashboard');
  const [journeyTab, setJourneyTab] = useState<'story' | 'program'>('story');
  const [analyticsTab, setAnalyticsTab] = useState<
    'overview' | 'intelligence' | 'assessments' | 'monthly' | 'portfolio'
  >('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [smartRecLoading, setSmartRecLoading] = useState(false);
  const [smartRecError, setSmartRecError] = useState<string | null>(null);
  const [toastAchievement, setToastAchievement] = useState<{
    title: string;
    evidence: string;
  } | null>(null);

  const [cloudSyncEnabled, setCloudSyncEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('storyverse_cloud_sync_enabled') === 'true';
    } catch {
      return false;
    }
  });
  const [syncRevision, setSyncRevision] = useState<number>(() => {
    try {
      return Number(window.localStorage.getItem('storyverse_sync_revision')) || 0;
    } catch {
      return 0;
    }
  });
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem('storyverse_last_synced_at');
    } catch {
      return null;
    }
  });
  const [verifyBannerDismissed, setVerifyBannerDismissed] = useState(false);
  const skipNextAutoSyncRef = useRef(true);

  useEffect(() => {
    setAuthRequiredListener((msg) => openAuthPrompt(msg));
    return () => setAuthRequiredListener(null);
  }, [openAuthPrompt]);

  // Automatic local persistence on state changes (always active even without cloud sync)
  useEffect(() => {
    localStorageAdapter.save(state);
  }, [state]);

  // Optional debounced Firestore auto-sync (>= 4s debounce, only after user explicitly enables sync)
  useEffect(() => {
    if (!cloudSyncEnabled || !user || !emailVerified) return;
    if (skipNextAutoSyncRef.current) {
      skipNextAutoSyncRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      const nextRev = syncRevision + 1;
      pushWorkspaceToCloud(user.uid, state, nextRev)
        .then(() => {
          const nowIso = new Date().toISOString();
          setSyncRevision(nextRev);
          setLastSyncedAt(nowIso);
          try {
            window.localStorage.setItem('storyverse_sync_revision', String(nextRev));
            window.localStorage.setItem('storyverse_last_synced_at', nowIso);
          } catch {
            // ignore storage errors
          }
        })
        .catch((err) => {
          console.warn('Background cloud sync skipped:', err);
        });
    }, 4500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, cloudSyncEnabled, user?.uid, emailVerified]);

  // Evaluate creative achievements strictly from real user activity
  useEffect(() => {
    const existing = state.unlockedAchievements ?? [];
    const evaluated = computeUnlockedAchievements(state);
    if (evaluated.length > existing.length) {
      const existingIds = new Set(existing.map((a) => a.id));
      const newlyUnlocked = evaluated.filter((a) => !existingIds.has(a.id));
      const newest = newlyUnlocked[0];
      const def = newest ? ACHIEVEMENT_DEFINITIONS.find((d) => d.id === newest.id) : undefined;
      setState((prev) => {
        let nextActivities = prev.activities;
        newlyUnlocked.forEach((ach) => {
          const d = ACHIEVEMENT_DEFINITIONS.find((item) => item.id === ach.id);
          if (d) {
            nextActivities = prependActivity(nextActivities, {
              type: 'assessment',
              title: `Earned Badge: ${d.title}`,
              detail: ach.evidence || d.subtitle,
            });
          }
        });
        return {
          ...prev,
          unlockedAchievements: evaluated,
          activities: nextActivities,
        };
      });
      if (def && newest) {
        setToastAchievement({ title: def.title, evidence: newest.evidence || def.subtitle });
      }
    }
  }, [state]);

  const allScenarios = useMemo(
    () => [...state.customScenarios, ...INITIAL_SCENARIOS],
    [state.customScenarios]
  );

  // Compute user's weakest skills and deterministic Personal Writing Fingerprint
  const writingFingerprint = useMemo(() => buildWritingFingerprint(state), [state]);

  const { weakestSkill, weakSkillsList } = useMemo(() => {
    const sorted = (Object.keys(state.skills) as SkillKey[]).sort(
      (a, b) => state.skills[a] - state.skills[b]
    );
    return {
      weakestSkill: sorted[0] ?? 'emotionalExpression',
      weakSkillsList: sorted.slice(0, 2).map((k) => SKILL_LABELS[k]),
    };
  }, [state.skills]);

  const triggerSmartRecommendation = async (
    sourceTitle: string,
    latestWriting: string,
    force = false
  ) => {
    const trimmed = latestWriting.trim();
    if (trimmed.length < 15) return;
    if (
      !force &&
      state.smartRecommendationCache?.fingerprintKey === writingFingerprint.fingerprintKey &&
      state.smartRecommendationCache.sourceTitle === sourceTitle
    ) {
      return;
    }
    setSmartRecError(null);
    setSmartRecLoading(true);
    try {
      const recommendation = await fetchSmartRecommendation({
        sourceTitle,
        latestWriting: trimmed,
        writingProfileSummary: writingFingerprint.promptSummary,
        targetSkill: SKILL_LABELS[writingFingerprint.recommendedAdaptiveFocus.skill],
      });
      setState((prev) => ({
        ...prev,
        smartRecommendationCache: {
          fingerprintKey: writingFingerprint.fingerprintKey,
          sourceTitle,
          recommendation,
          createdAt: new Date().toISOString(),
        },
      }));
      void refreshQuota();
    } catch (err) {
      setSmartRecError(
        err instanceof Error ? err.message : 'Could not update smart recommendation.'
      );
    } finally {
      setSmartRecLoading(false);
    }
  };

  const todayScenario = useMemo(() => {
    const start = new Date(new Date().getFullYear(), 0, 0);
    const diff = Date.now() - start.getTime();
    const dayOfYear = Math.floor(diff / 86400000);
    return INITIAL_SCENARIOS[dayOfYear % INITIAL_SCENARIOS.length];
  }, []);

  const activeStory = useMemo(() => {
    if (!state.activeStoryId) {
      return state.stories.find((s) => s.status === 'in_progress') ?? null;
    }
    return state.stories.find((s) => s.id === state.activeStoryId) ?? null;
  }, [state.activeStoryId, state.stories]);

  const totalWordsWritten = useMemo(() => {
    const storyWords = state.stories.reduce((sum, s) => sum + s.totalWords, 0);
    const draftWords = state.drafts.reduce((sum, d) => sum + d.wordCount, 0);
    const gameWords = state.gameAttempts.reduce((sum, g) => sum + countWords(g.responseText), 0);
    const mentorWords = state.mentorSessions.reduce(
      (sum, m) => sum + countWords(m.submittedText),
      0
    );
    const programWords = Object.values(state.programProgress).reduce(
      (sum, p) => sum + countWords(p.writingText) + countWords(p.vocabSentence),
      0
    );
    const assessmentWords = state.weeklyAssessments.reduce(
      (sum, a) =>
        sum +
        countWords(a.descriptiveWriting) +
        countWords(a.emotionalWriting) +
        countWords(a.storytellingWriting),
      0
    );
    return storyWords + draftWords + gameWords + mentorWords + programWords + assessmentWords;
  }, [
    state.stories,
    state.drafts,
    state.gameAttempts,
    state.mentorSessions,
    state.programProgress,
    state.weeklyAssessments,
  ]);

  const levelInfo = getLevelInfo(state.profile.xp);
  const programDaysCompleted = Object.values(state.programProgress).filter((p) =>
    Boolean(p.completedAt)
  ).length;

  const handleStartScenario = (scenario: ScenarioTemplate) => {
    const existing = state.stories.find(
      (s) => s.scenarioId === scenario.id && s.status === 'in_progress'
    );
    if (existing) {
      setState((prev) => ({ ...prev, activeStoryId: existing.id }));
      setJourneyTab('story');
      setSection('journey');
      return;
    }

    const now = new Date().toISOString();
    const newStory: Story = {
      id: `story-${Date.now()}`,
      scenarioId: scenario.id,
      title: scenario.title,
      tagline: scenario.tagline,
      genre: scenario.genre,
      mood: scenario.mood,
      imageUrl: scenario.imageUrl,
      difficulty: scenario.difficulty,
      targetSkill: scenario.targetSkill,
      targetChapters: scenario.targetChapters,
      continuityNotes: [...scenario.continuitySeeds],
      storyMemory: scenario.storyMemory ?? {
        characters: [],
        locations: [scenario.title],
        importantEvents: [scenario.openingTitle],
        previousDecisions: [],
        relationships: [],
        unresolvedMysteries: [scenario.tagline],
        timeline: [scenario.openingTitle],
      },
      status: 'in_progress',
      startedAt: now,
      updatedAt: now,
      totalWords: 0,
      chapters: [
        {
          number: 1,
          title: scenario.openingTitle,
          sceneDescription: scenario.openingScene,
          isEndingChapter: false,
          decisions: scenario.decisions,
          writingTaskType: scenario.writingTaskType,
          writingTask: scenario.writingTask,
          suggestedWordCount: scenario.suggestedWordCount,
          originalWriting: '',
          improvedWriting: '',
          acceptedVersion: 'original',
          step: 'scene',
        },
      ],
    };

    setState((prev) => ({
      ...prev,
      stories: [newStory, ...prev.stories],
      activeStoryId: newStory.id,
      activities: prependActivity(prev.activities, {
        type: 'story',
        title: `Started “${scenario.title}”`,
        detail: `${scenario.genre} · ${scenario.targetChapters} chapters`,
      }),
    }));
    setJourneyTab('story');
    setSection('journey');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleContinueStory = (storyId: string) => {
    setState((prev) => ({ ...prev, activeStoryId: storyId }));
    setJourneyTab('story');
    setSection('journey');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateStory = (updated: Story) => {
    setState((prev) => ({
      ...prev,
      stories: prev.stories.map((s) => (s.id === updated.id ? updated : s)),
    }));
  };

  const handleDeleteStory = (storyId: string) => {
    setState((prev) => {
      const remaining = prev.stories.filter((s) => s.id !== storyId);
      return {
        ...prev,
        stories: remaining,
        activeStoryId:
          prev.activeStoryId === storyId ? remaining[0]?.id ?? null : prev.activeStoryId,
      };
    });
  };

  const handleRecordChapterFeedback = (
    story: Story,
    chapterNumber: number,
    evaluation: WritingEvaluation,
    wordsDelta: number,
    isRewrite: boolean
  ) => {
    const xpGain = isRewrite ? 35 : 45;
    const chapter = story.chapters.find((c) => c.number === chapterNumber);

    setState((prev) => {
      let nextComparisons = prev.comparisons;
      if (isRewrite && chapter && evaluation.comparisonAnalysis) {
        const record: ComparisonRecord = {
          id: `cmp-${Date.now()}`,
          sourceType: 'story',
          sourceTitle: `${story.title} — Chapter ${chapterNumber}`,
          originalText: chapter.originalWriting,
          improvedText: chapter.improvedWriting,
          aiSuggestions: chapter.evaluation?.alternatives ?? evaluation.alternatives,
          analysis: evaluation.comparisonAnalysis,
          createdAt: new Date().toISOString(),
        };
        nextComparisons = [record, ...prev.comparisons].slice(0, 40);
      }

      return {
        ...prev,
        profile: {
          ...computeStreak(prev.profile),
          xp: prev.profile.xp + xpGain,
        },
        skills: blendSkills(prev.skills, evaluation.scores),
        comparisons: nextComparisons,
        wordHistory: addTodayWords(prev, wordsDelta),
        missions: isRewrite
          ? markMission(markMission(prev.missions, 'chapter'), 'feedback')
          : markMission(prev.missions, 'chapter'),
        activities: prependActivity(prev.activities, {
          type: 'feedback',
          title: isRewrite
            ? `Refined Chapter ${chapterNumber} of “${story.title}”`
            : `Wrote Chapter ${chapterNumber} of “${story.title}”`,
          detail: isRewrite ? 'Saved Before & After comparison' : 'Submitted for 9-skill coaching',
          xp: xpGain,
        }),
      };
    });

    if (chapter) {
      const sampleText =
        isRewrite && chapter.improvedWriting ? chapter.improvedWriting : chapter.originalWriting;
      void triggerSmartRecommendation(`${story.title} · Ch. ${chapterNumber}`, sampleText, true);
    }
  };

  const handleStoryCompleted = (story: Story) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...computeStreak(prev.profile),
        xp: prev.profile.xp + 120,
      },
      skills: {
        ...prev.skills,
        storytelling: Math.min(100, prev.skills.storytelling + 4),
        creativity: Math.min(100, prev.skills.creativity + 3),
      },
      activities: prependActivity(prev.activities, {
        type: 'story',
        title: `Completed “${story.title}”`,
        detail: `${story.chapters.length} chapters · ${story.totalWords} words`,
        xp: 120,
      }),
    }));
  };

  const handleSaveProgramDay = (day: number, progress: ProgramDayProgress, xpEarned: number) => {
    setState((prev) => ({
      ...prev,
      programProgress: { ...prev.programProgress, [day]: progress },
      profile: {
        ...computeStreak(prev.profile),
        xp: prev.profile.xp + xpEarned,
      },
      wordHistory: addTodayWords(
        prev,
        countWords(progress.writingText) + countWords(progress.vocabSentence)
      ),
      activities: prependActivity(prev.activities, {
        type: 'program',
        title: `Completed 30-Day Program Day ${day}`,
        detail: progress.caughtUp ? 'Caught up and reviewed' : 'Daily practice reviewed',
        xp: xpEarned,
      }),
    }));
  };

  const handleSaveAssessment = (assessment: WeeklyAssessment) => {
    setState((prev) => ({
      ...prev,
      weeklyAssessments: [assessment, ...prev.weeklyAssessments],
      profile: {
        ...computeStreak(prev.profile),
        xp: prev.profile.xp + 80,
      },
      wordHistory: addTodayWords(
        prev,
        countWords(assessment.descriptiveWriting) +
          countWords(assessment.emotionalWriting) +
          countWords(assessment.storytellingWriting)
      ),
      activities: prependActivity(prev.activities, {
        type: 'assessment',
        title: `Completed Week ${assessment.weekNumber} Assessment`,
        detail: 'Descriptive, emotional & storytelling review',
        xp: 80,
      }),
    }));
  };

  const handleSaveMonthlyAssessment = (assessment: MonthlyAssessment) => {
    setState((prev) => ({
      ...prev,
      monthlyAssessments: [assessment, ...(prev.monthlyAssessments ?? [])].slice(0, 24),
      profile: {
        ...computeStreak(prev.profile),
        xp: prev.profile.xp + 100,
      },
      activities: prependActivity(prev.activities, {
        type: 'assessment',
        title: `Completed ${assessment.monthLabel} Monthly Assessment`,
        detail: '9-dimension evaluation with measured statistics',
        xp: 100,
      }),
    }));
  };

  const handleSaveEvolutionComparison = (comparison: EvolutionComparison) => {
    setState((prev) => ({
      ...prev,
      evolutionComparisons: [comparison, ...(prev.evolutionComparisons ?? [])].slice(0, 30),
      activities: prependActivity(prev.activities, {
        type: 'feedback',
        title: `Compared Writing Evolution`,
        detail: `${comparison.earlierTitle} → ${comparison.laterTitle}`,
      }),
    }));
  };

  const handleSaveDraft = (draft: StudioDraft) => {
    setState((prev) => {
      const existing = prev.drafts.find((d) => d.id === draft.id);
      const delta = existing ? Math.max(0, draft.wordCount - existing.wordCount) : draft.wordCount;
      return {
        ...prev,
        drafts: existing
          ? prev.drafts.map((d) => (d.id === draft.id ? draft : d))
          : [draft, ...prev.drafts],
        wordHistory: addTodayWords(prev, delta),
      };
    });
  };

  const handleCreateDraft = (folder = 'Personal Essays'): StudioDraft => {
    const now = new Date().toISOString();
    const created: StudioDraft = {
      id: `draft-${Date.now()}`,
      title: 'Untitled Scene',
      folder,
      html: '',
      plainText: '',
      wordCount: 0,
      charCount: 0,
      createdAt: now,
      updatedAt: now,
      history: [],
    };
    setState((prev) => ({
      ...prev,
      drafts: [created, ...prev.drafts],
    }));
    return created;
  };

  const handleDeleteDraft = (draftId: string) => {
    setState((prev) => ({
      ...prev,
      drafts: prev.drafts.filter((d) => d.id !== draftId),
    }));
  };

  const handleRecordStudioOrMentorFeedback = (
    title: string,
    evaluation: WritingEvaluation,
    wordsDelta: number,
    session?: MentorSession
  ) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...computeStreak(prev.profile),
        xp: prev.profile.xp + 30,
      },
      skills: blendSkills(prev.skills, evaluation.scores),
      wordHistory: addTodayWords(prev, wordsDelta),
      mentorSessions: session ? [session, ...prev.mentorSessions] : prev.mentorSessions,
      missions: markMission(prev.missions, 'feedback'),
      activities: prependActivity(prev.activities, {
        type: session ? 'mentor' : 'studio',
        title: `Mentor review: “${title}”`,
        detail: session ? session.focus : 'Writing Studio draft feedback',
        xp: 30,
      }),
    }));
    if (session?.submittedText) {
      void triggerSmartRecommendation(title, session.submittedText, true);
    }
  };

  const handleRecordGameAttempt = (attempt: GameAttempt) => {
    const boostedKey: SkillKey =
      attempt.result.skillBoosted in state.skills ? attempt.result.skillBoosted : 'creativity';
    setState((prev) => ({
      ...prev,
      gameAttempts: [attempt, ...prev.gameAttempts],
      gameBests: {
        ...prev.gameBests,
        [attempt.gameId]: Math.max(prev.gameBests[attempt.gameId] ?? 0, attempt.result.xpEarned),
      },
      profile: {
        ...computeStreak(prev.profile),
        xp: prev.profile.xp + attempt.result.xpEarned,
      },
      skills: {
        ...prev.skills,
        [boostedKey]: Math.min(100, prev.skills[boostedKey] + 2),
      },
      wordHistory: addTodayWords(prev, countWords(attempt.responseText)),
      missions: markMission(prev.missions, 'game'),
      activities: prependActivity(prev.activities, {
        type: 'game',
        title: `Played ${attempt.gameName}`,
        detail: `${attempt.difficulty ?? 'intermediate'} · ${attempt.result.craftPrinciple}`,
        xp: attempt.result.xpEarned,
      }),
    }));
    if (attempt.responseText.trim().length >= 20) {
      void triggerSmartRecommendation(`Game: ${attempt.gameName}`, attempt.responseText, false);
    }
  };

  const handleToggleVocabSave = (wordId: string) => {
    setState((prev) => ({
      ...prev,
      vocab: prev.vocab.map((w) => (w.id === wordId ? { ...w, saved: !w.saved } : w)),
    }));
  };

  const handleMarkVocabMastered = (wordId: string, xpEarned: number) => {
    setState((prev) => {
      const target = prev.vocab.find((w) => w.id === wordId);
      return {
        ...prev,
        vocab: prev.vocab.map((w) =>
          w.id === wordId ? { ...w, mastered: true, usedInWriting: true, saved: true } : w
        ),
        profile: {
          ...computeStreak(prev.profile),
          xp: prev.profile.xp + xpEarned,
        },
        skills: {
          ...prev.skills,
          vocabulary: Math.min(100, prev.skills.vocabulary + 2),
        },
        missions: markMission(prev.missions, 'vocab'),
        activities: prependActivity(prev.activities, {
          type: 'vocab',
          title: `Practiced “${target?.word ?? 'vocabulary'}”`,
          detail: 'Sentence-building challenge completed',
          xp: xpEarned,
        }),
      };
    });
  };

  const handleAddVocabWord = (word: VocabWord) => {
    setState((prev) => ({
      ...prev,
      vocab: [word, ...prev.vocab],
    }));
  };

  const handleToggleMission = (missionId: string) => {
    setState((prev) => ({
      ...prev,
      missions: prev.missions.map((m) =>
        m.id === missionId ? { ...m, completed: !m.completed } : m
      ),
    }));
  };

  const handleUpdateProfile = (patch: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
  };

  return (
    <div className="min-h-screen flex bg-[#FAF8FC] text-[#2A2338]">
      <Sidebar
        activeSection={section}
        onSelect={(s) => {
          setSection(s);
          if (s === 'journey') setJourneyTab('story');
          if (s === 'analytics') setAnalyticsTab('overview');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        collapsed={state.profile.sidebarCollapsed}
        onToggleCollapse={() =>
          handleUpdateProfile({ sidebarCollapsed: !state.profile.sidebarCollapsed })
        }
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        writerName={state.profile.name}
        levelLabel={`Lv. ${levelInfo.level} · ${levelInfo.title}`}
        signedInEmail={user?.email ?? null}
        onOpenAuth={() =>
          openAuthPrompt(
            'Sign in with Google or email to unlock verified AI coaching and optional cloud sync.'
          )
        }
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact mobile top bar */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-4 px-4 py-3 bg-white/95 backdrop-blur border-b border-[#E9E2F2]">
          <button
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            className="p-2 rounded-lg text-[#4E4462] hover:bg-[#F3EFF9]"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-display text-lg font-semibold text-[#2A2338] whitespace-nowrap">
            StoryVerse
          </span>
          <button
            onClick={() => {
              setJourneyTab('story');
              setSection('journey');
            }}
            className="rounded-lg bg-[#734FA8] px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            Story Journey
          </button>
        </header>

        <main className="flex-1 w-full max-w-[1260px] mx-auto px-4 sm:px-8 lg:px-10 py-6 sm:py-9">
          {user && !emailVerified && !verifyBannerDismissed && (
            <div
              role="status"
              className="mb-6 rounded-2xl border border-[#EEDBB5] bg-[#FDF8EF] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6E4D14]"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  Please verify <strong>{user.email}</strong> to enable protected AI coaching and
                  cloud sync. Local writing stays active.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void refreshUser()}
                  className="rounded-lg bg-[#734FA8] px-3 py-1 font-medium text-white hover:bg-[#5F3F90]"
                >
                  Refresh status
                </button>
                <button
                  type="button"
                  onClick={() => setSection('settings')}
                  className="font-medium underline"
                >
                  Manage
                </button>
                <button
                  type="button"
                  aria-label="Dismiss email verification reminder"
                  onClick={() => setVerifyBannerDismissed(true)}
                  className="p-0.5 hover:text-[#2A2338]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {section === 'dashboard' && (
            <DashboardView
              profile={state.profile}
              skills={state.skills}
              stories={state.stories}
              activeStory={activeStory}
              todayScenario={todayScenario}
              weakestSkill={weakestSkill}
              programDaysCompleted={programDaysCompleted}
              weeklyAssessmentsCount={state.weeklyAssessments.length}
              missions={state.missions}
              activities={state.activities}
              totalWordsWritten={totalWordsWritten}
              unlockedBadgesCount={(state.unlockedAchievements ?? []).length}
              totalBadgesCount={ACHIEVEMENT_DEFINITIONS.length}
              smartRecommendation={state.smartRecommendationCache}
              onNavigate={setSection}
              onOpenProgram={() => {
                setJourneyTab('program');
                setSection('journey');
              }}
              onOpenAssessment={() => {
                setAnalyticsTab('assessments');
                setSection('analytics');
              }}
              onOpenPortfolio={() => {
                setAnalyticsTab('portfolio');
                setSection('analytics');
              }}
              onStartScenario={handleStartScenario}
              onContinueStory={handleContinueStory}
              onToggleMission={handleToggleMission}
            />
          )}

          <Suspense fallback={<SectionLoader />}>
          {section === 'journey' && (
            <DailyStoryJourneyView
              scenarios={allScenarios}
              activeStory={activeStory}
              stories={state.stories}
              preferredGenre={state.profile.preferredGenre}
              weakestSkill={weakestSkill}
              writerLevel={levelInfo.level}
              weakSkillsList={weakSkillsList}
              programProgress={state.programProgress}
              programStartDate={state.profile.programStartDate}
              initialTab={journeyTab}
              writingFingerprint={writingFingerprint}
              recentAdaptiveTargets={state.adaptiveScenarioHistory ?? []}
              smartRecommendation={state.smartRecommendationCache}
              smartRecLoading={smartRecLoading}
              smartRecError={smartRecError}
              onRefreshSmartRecommendation={(sourceTitle, latestWriting) => {
                void triggerSmartRecommendation(sourceTitle, latestWriting, true);
              }}
              onOpenVocabulary={() => setSection('vocabulary')}
              onCreateStory={handleStartScenario}
              onAddCustomScenario={(scenario, adaptiveTag) =>
                setState((prev) => ({
                  ...prev,
                  customScenarios: [scenario, ...prev.customScenarios],
                  adaptiveScenarioHistory: adaptiveTag
                    ? [adaptiveTag, ...(prev.adaptiveScenarioHistory ?? [])].slice(0, 8)
                    : prev.adaptiveScenarioHistory,
                }))
              }
              onSelectStory={handleContinueStory}
              onUpdateStory={handleUpdateStory}
              onRecordChapterFeedback={handleRecordChapterFeedback}
              onSaveProgramDay={handleSaveProgramDay}
              onStoryCompleted={handleStoryCompleted}
              onOpenLibrary={() => setSection('stories')}
            />
          )}

          {section === 'studio' && (
            <WritingStudioView
              drafts={state.drafts}
              onSaveDraft={handleSaveDraft}
              onCreateDraft={handleCreateDraft}
              onDeleteDraft={handleDeleteDraft}
              onRecordMentorReview={(title, evaluation, delta) =>
                handleRecordStudioOrMentorFeedback(title, evaluation, delta)
              }
            />
          )}

          {section === 'games' && (
            <CreativeGamesView
              attempts={state.gameAttempts}
              gameBests={state.gameBests}
              recommendedSkillLabel={SKILL_LABELS[weakestSkill]}
              onRecordAttempt={handleRecordGameAttempt}
            />
          )}

          {section === 'vocabulary' && (
            <VocabularyLabView
              words={state.vocab}
              state={state}
              onToggleSave={handleToggleVocabSave}
              onMarkMastered={handleMarkVocabMastered}
              onAddWord={handleAddVocabWord}
            />
          )}

          {section === 'mentor' && (
            <AIMentorView
              sessions={state.mentorSessions}
              drafts={state.drafts}
              comparisons={state.comparisons}
              weakSkillsList={weakSkillsList}
              smartRecommendation={state.smartRecommendationCache}
              smartRecLoading={smartRecLoading}
              smartRecError={smartRecError}
              onRefreshSmartRecommendation={(sourceTitle, latestWriting) => {
                void triggerSmartRecommendation(sourceTitle, latestWriting, true);
              }}
              onOpenVocabulary={() => setSection('vocabulary')}
              onSaveSession={(session, delta) =>
                handleRecordStudioOrMentorFeedback(session.title, session.evaluation, delta, session)
              }
            />
          )}

          {section === 'stories' && (
            <MyStoriesView
              stories={state.stories}
              onContinueStory={handleContinueStory}
              onStartNew={() => {
                setJourneyTab('story');
                setSection('journey');
              }}
              onDeleteStory={handleDeleteStory}
            />
          )}

          {section === 'analytics' && (
            <ProgressAnalyticsView
              profile={state.profile}
              skills={state.skills}
              stories={state.stories}
              vocab={state.vocab}
              gameAttempts={state.gameAttempts}
              mentorSessions={state.mentorSessions}
              comparisons={state.comparisons}
              programProgress={state.programProgress}
              weeklyAssessments={state.weeklyAssessments}
              wordHistory={state.wordHistory}
              activities={state.activities}
              totalWordsWritten={totalWordsWritten}
              state={state}
              initialTab={analyticsTab}
              onSaveAssessment={handleSaveAssessment}
              onSaveMonthlyAssessment={handleSaveMonthlyAssessment}
              onSaveEvolutionComparison={handleSaveEvolutionComparison}
              onNavigate={setSection}
            />
          )}

          {section === 'settings' && (
            <SettingsView
              state={state}
              cloudSyncEnabled={cloudSyncEnabled}
              lastSyncedAt={lastSyncedAt}
              syncRevision={syncRevision}
              onUpdateProfile={handleUpdateProfile}
              onImportState={(next) => setState(next)}
              onApplyCloudSync={(mergedState, revision, syncedAt, enableAutoSync) => {
                skipNextAutoSyncRef.current = true;
                setState(mergedState);
                setSyncRevision(revision);
                setLastSyncedAt(syncedAt);
                setCloudSyncEnabled(enableAutoSync);
                try {
                  window.localStorage.setItem(
                    'storyverse_cloud_sync_enabled',
                    String(enableAutoSync)
                  );
                  window.localStorage.setItem('storyverse_sync_revision', String(revision));
                  window.localStorage.setItem('storyverse_last_synced_at', syncedAt);
                } catch {
                  // ignore storage errors
                }
              }}
              onDisableCloudSync={() => {
                setCloudSyncEnabled(false);
                try {
                  window.localStorage.setItem('storyverse_cloud_sync_enabled', 'false');
                } catch {
                  // ignore storage errors
                }
              }}
              onResetAll={() => {
                localStorageAdapter.clear();
                setCloudSyncEnabled(false);
                setState(createInitialState());
                setSection('dashboard');
              }}
            />
          )}
          </Suspense>
        </main>
      </div>

      <AuthModal />

      {/* Dismissible Achievement Toast */}
      {toastAchievement && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl bg-white border border-[#C9B8E6] shadow-lg p-4 flex items-start gap-3 sv-fade-in"
        >
          <div className="w-9 h-9 rounded-xl bg-[#F3EFF9] text-[#734FA8] flex items-center justify-center shrink-0">
            <Award className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-[11px] uppercase tracking-wider font-medium text-[#734FA8]">
              Achievement Earned
            </div>
            <div className="font-display text-sm font-medium text-[#2A2338]">
              {toastAchievement.title}
            </div>
            <p className="text-xs text-[#655B78] leading-snug">{toastAchievement.evidence}</p>
            <button
              type="button"
              onClick={() => {
                setToastAchievement(null);
                setAnalyticsTab('portfolio');
                setSection('analytics');
              }}
              className="text-xs font-medium text-[#734FA8] hover:underline pt-0.5 cursor-pointer"
            >
              View Portfolio &amp; Badges
            </button>
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToastAchievement(null)}
            className="text-[#9B90AD] hover:text-[#2A2338] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
