import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Edit3,
  Feather,
  History,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  CachedSmartRecommendation,
  ChapterStep,
  ProgramDayProgress,
  ScenarioTemplate,
  SkillKey,
  Story,
  StoryChapter,
  WritingEvaluation,
  WritingFingerprint,
} from '../types/storyverse';
import { STORY_GENRES } from '../data/programData';
import { SKILL_LABELS, countWords } from '../data/seedData';
import {
  continueStoryChapter,
  evaluateStoryChapter,
  finalizeStoryReflection,
  generateNewScenario,
} from '../services/api';
import { SafeImage } from './SafeImage';
import { FeedbackView } from './FeedbackView';
import { SentenceCoach } from './SentenceCoach';
import { SmartRecommendationCard } from './SmartRecommendationCard';
import { ThirtyDayProgramView } from './ThirtyDayProgramView';

interface DailyStoryJourneyViewProps {
  scenarios: ScenarioTemplate[];
  activeStory: Story | null;
  stories: Story[];
  preferredGenre: string;
  weakestSkill: SkillKey;
  writerLevel: number;
  weakSkillsList: string[];
  programProgress: Record<number, ProgramDayProgress>;
  programStartDate?: string;
  initialTab?: 'story' | 'program';
  writingFingerprint?: WritingFingerprint;
  recentAdaptiveTargets?: string[];
  smartRecommendation?: CachedSmartRecommendation;
  smartRecLoading?: boolean;
  smartRecError?: string | null;
  onRefreshSmartRecommendation?: (sourceTitle: string, latestWriting: string) => void;
  onOpenVocabulary?: () => void;
  onCreateStory: (scenario: ScenarioTemplate) => void;
  onAddCustomScenario: (scenario: ScenarioTemplate, adaptiveTag?: string) => void;
  onSelectStory: (storyId: string) => void;
  onUpdateStory: (story: Story) => void;
  onRecordChapterFeedback: (
    story: Story,
    chapterNumber: number,
    evaluation: WritingEvaluation,
    wordsDelta: number,
    isRewrite: boolean
  ) => void;
  onSaveProgramDay: (day: number, progress: ProgramDayProgress, xpEarned: number) => void;
  onStoryCompleted: (story: Story) => void;
  onOpenLibrary: () => void;
}

const STEP_LABELS: Array<{ id: ChapterStep; label: string }> = [
  { id: 'scene', label: '1. Scene' },
  { id: 'decision', label: '2. Decision' },
  { id: 'write', label: '3. Write' },
  { id: 'feedback', label: '4. Feedback' },
  { id: 'rewrite', label: '5. Rewrite' },
  { id: 'ready', label: '6. Continue' },
];

export function DailyStoryJourneyView({
  scenarios,
  activeStory,
  stories,
  preferredGenre,
  weakestSkill,
  writerLevel,
  weakSkillsList,
  programProgress,
  programStartDate,
  initialTab = 'story',
  writingFingerprint,
  recentAdaptiveTargets = [],
  smartRecommendation,
  smartRecLoading = false,
  smartRecError = null,
  onRefreshSmartRecommendation,
  onOpenVocabulary,
  onCreateStory,
  onAddCustomScenario,
  onSelectStory,
  onUpdateStory,
  onRecordChapterFeedback,
  onSaveProgramDay,
  onStoryCompleted,
  onOpenLibrary,
}: DailyStoryJourneyViewProps) {
  const [journeyTab, setJourneyTab] = useState<'story' | 'program'>(initialTab);
  const [showScenarioShelf, setShowScenarioShelf] = useState(!activeStory);
  const [showContinuity, setShowContinuity] = useState(false);
  const [revisitChapterNumber, setRevisitChapterNumber] = useState<number | null>(null);
  const [transitioningChapter, setTransitioningChapter] = useState<{
    number: number;
    title: string;
  } | null>(null);
  const [selectedGenre, setSelectedGenre] = useState<string>(preferredGenre || 'Mystery');
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setJourneyTab(initialTab);
  }, [initialTab]);

  const currentChapter: StoryChapter | undefined = activeStory
    ? activeStory.chapters[activeStory.chapters.length - 1]
    : undefined;

  const [draftText, setDraftText] = useState(currentChapter?.originalWriting ?? '');
  const [rewriteText, setRewriteText] = useState(currentChapter?.improvedWriting ?? '');
  const [customDecision, setCustomDecision] = useState(currentChapter?.customDecision ?? '');

  useEffect(() => {
    if (currentChapter) {
      setDraftText(currentChapter.originalWriting);
      setRewriteText(currentChapter.improvedWriting || currentChapter.originalWriting);
      setCustomDecision(currentChapter.customDecision || '');
      setShowScenarioShelf(false);
    }
  }, [activeStory?.id, currentChapter?.number]);

  const updateCurrentChapter = (patch: Partial<StoryChapter>) => {
    if (!activeStory || !currentChapter) return;
    const updatedChapters = activeStory.chapters.map((ch) =>
      ch.number === currentChapter.number ? { ...ch, ...patch } : ch
    );
    const totalWords = updatedChapters.reduce((sum, ch) => {
      const chosen =
        ch.acceptedVersion === 'improved' && ch.improvedWriting
          ? ch.improvedWriting
          : ch.originalWriting;
      return sum + countWords(chosen);
    }, 0);
    onUpdateStory({
      ...activeStory,
      chapters: updatedChapters,
      totalWords,
      updatedAt: new Date().toISOString(),
    });
  };

  useEffect(() => {
    if (!activeStory || !currentChapter) return;
    const timer = window.setTimeout(() => {
      if (draftText !== currentChapter.originalWriting) {
        updateCurrentChapter({ originalWriting: draftText });
      }
    }, 500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftText]);

  const getChosenDecisionText = (): string => {
    if (!currentChapter) return '';
    if (currentChapter.customDecision?.trim()) {
      return currentChapter.customDecision.trim();
    }
    const found = currentChapter.decisions.find((d) => d.id === currentChapter.selectedDecisionId);
    return found ? `${found.label}: ${found.description}` : '';
  };

  const handleGenerateScenario = async (personalized = true) => {
    setError(null);
    setLoading('scenario');
    try {
      const difficulty = Math.min(5, Math.max(1, writerLevel));
      const targetSkill = writingFingerprint?.recommendedAdaptiveFocus.skill ?? weakestSkill;
      const generated = await generateNewScenario({
        preferredGenre: selectedGenre,
        existingTitles: scenarios.map((s) => s.title),
        weakSkill: personalized ? targetSkill : undefined,
        difficulty,
        personalized,
        writingProfileSummary: personalized ? writingFingerprint?.promptSummary : undefined,
        exerciseType: personalized
          ? writingFingerprint?.recommendedAdaptiveFocus.exerciseType
          : undefined,
        recentGenres: stories.slice(0, 4).map((s) => s.genre),
        recentTargets: recentAdaptiveTargets,
      });
      const fallbackImages = scenarios.map((s) => s.imageUrl);
      const pickedImage = fallbackImages[Math.floor(Math.random() * fallbackImages.length)];
      const newScenario: ScenarioTemplate = {
        ...generated,
        id: `custom-${Date.now()}`,
        imageUrl: pickedImage,
        targetChapters: Math.min(6, Math.max(4, Number(generated.targetChapters) || 5)),
      };
      onAddCustomScenario(newScenario, `${selectedGenre}:${targetSkill}`);
      onCreateStory(newScenario);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate a new scenario right now.');
    } finally {
      setLoading(null);
    }
  };

  const handleChooseDecision = (decisionId: string) => {
    setError(null);
    setCustomDecision('');
    updateCurrentChapter({
      selectedDecisionId: decisionId,
      customDecision: '',
      step: currentChapter?.step === 'scene' ? 'decision' : currentChapter?.step,
    });
  };

  const handleSubmitWriting = async () => {
    if (!activeStory || !currentChapter) return;
    const trimmed = draftText.trim();
    if (countWords(trimmed) < 8) {
      setError(
        'Write at least a sentence or two (8+ words) so your mentor can give meaningful feedback.'
      );
      return;
    }
    const decisionText =
      getChosenDecisionText() || (currentChapter.isEndingChapter ? 'Write the final ending' : '');
    if (!currentChapter.isEndingChapter && !decisionText) {
      setError('Please pick a decision or write your own before submitting.');
      return;
    }

    setError(null);
    setLoading('evaluate');
    try {
      const prevWords = countWords(currentChapter.originalWriting);
      const evaluation = await evaluateStoryChapter({
        storyTitle: activeStory.title,
        chapterNumber: currentChapter.number,
        sceneText: currentChapter.sceneDescription,
        decision: decisionText,
        writingTask: currentChapter.writingTask,
        userWriting: trimmed,
        weakSkills: weakSkillsList,
      });

      const updatedChapters = activeStory.chapters.map((ch) =>
        ch.number === currentChapter.number
          ? {
              ...ch,
              originalWriting: trimmed,
              improvedWriting: ch.improvedWriting || trimmed,
              evaluation,
              step: 'feedback' as ChapterStep,
            }
          : ch
      );
      const updatedStory: Story = {
        ...activeStory,
        chapters: updatedChapters,
        updatedAt: new Date().toISOString(),
        totalWords: updatedChapters.reduce((sum, ch) => sum + countWords(ch.originalWriting), 0),
      };
      setRewriteText(currentChapter.improvedWriting || trimmed);
      onUpdateStory(updatedStory);
      onRecordChapterFeedback(
        updatedStory,
        currentChapter.number,
        evaluation,
        Math.max(0, countWords(trimmed) - prevWords),
        false
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate your writing.');
    } finally {
      setLoading(null);
    }
  };

  const handleEvaluateRewrite = async () => {
    if (!activeStory || !currentChapter) return;
    const trimmed = rewriteText.trim();
    if (countWords(trimmed) < 8) {
      setError('Please write your revised passage before checking improvements.');
      return;
    }
    setError(null);
    setLoading('rewrite');
    try {
      const evaluation = await evaluateStoryChapter({
        storyTitle: activeStory.title,
        chapterNumber: currentChapter.number,
        sceneText: currentChapter.sceneDescription,
        decision: getChosenDecisionText() || 'Write the final ending',
        writingTask: currentChapter.writingTask,
        userWriting: trimmed,
        previousDraft: currentChapter.originalWriting,
        weakSkills: weakSkillsList,
      });

      const updatedChapters = activeStory.chapters.map((ch) =>
        ch.number === currentChapter.number
          ? {
              ...ch,
              improvedWriting: trimmed,
              acceptedVersion: 'improved' as const,
              rewriteEvaluation: evaluation,
              step: 'rewrite' as ChapterStep,
            }
          : ch
      );
      const updatedStory: Story = {
        ...activeStory,
        chapters: updatedChapters,
        updatedAt: new Date().toISOString(),
        totalWords: updatedChapters.reduce(
          (sum, ch) =>
            sum +
            countWords(
              ch.acceptedVersion === 'improved' && ch.improvedWriting
                ? ch.improvedWriting
                : ch.originalWriting
            ),
          0
        ),
      };
      onUpdateStory(updatedStory);
      onRecordChapterFeedback(updatedStory, currentChapter.number, evaluation, 0, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate your rewrite.');
    } finally {
      setLoading(null);
    }
  };

  const handleContinueOrFinalize = async (useVersion: 'original' | 'improved') => {
    if (!activeStory || !currentChapter) return;
    const chosenText =
      useVersion === 'improved' && rewriteText.trim()
        ? rewriteText.trim()
        : (currentChapter.originalWriting || draftText).trim();

    if (countWords(chosenText) < 5) {
      setError('Please write your contribution before continuing the story.');
      return;
    }

    setError(null);

    if (currentChapter.isEndingChapter) {
      setLoading('finalize');
      try {
        const reflection = await finalizeStoryReflection({
          storyTitle: activeStory.title,
          premise: activeStory.tagline,
          chapterHistory: activeStory.chapters.slice(0, -1).map((c) => ({
            number: c.number,
            title: c.title,
            scene: c.sceneDescription,
            decision:
              c.customDecision || c.decisions.find((d) => d.id === c.selectedDecisionId)?.label,
            writing:
              c.acceptedVersion === 'improved' && c.improvedWriting
                ? c.improvedWriting
                : c.originalWriting,
          })),
          latestUserWriting: chosenText,
        });

        const updatedChapters = activeStory.chapters.map((ch) =>
          ch.number === currentChapter.number
            ? {
                ...ch,
                improvedWriting: useVersion === 'improved' ? chosenText : ch.improvedWriting,
                acceptedVersion: useVersion,
                completedAt: new Date().toISOString(),
                step: 'ready' as ChapterStep,
              }
            : ch
        );
        const completedStory: Story = {
          ...activeStory,
          chapters: updatedChapters,
          status: 'completed',
          subtitle: reflection.subtitle,
          finalReflection: reflection,
          completedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          totalWords: updatedChapters.reduce(
            (sum, ch) =>
              sum +
              countWords(
                ch.acceptedVersion === 'improved' && ch.improvedWriting
                  ? ch.improvedWriting
                  : ch.originalWriting
              ),
            0
          ),
        };
        onUpdateStory(completedStory);
        onStoryCompleted(completedStory);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to finalize your story.');
      } finally {
        setLoading(null);
      }
      return;
    }

    setLoading('continue');
    try {
      const next = await continueStoryChapter({
        storyTitle: activeStory.title,
        premise: activeStory.tagline,
        targetChapters: activeStory.targetChapters,
        chapterHistory: activeStory.chapters.map((c) => ({
          number: c.number,
          title: c.title,
          scene: c.sceneDescription,
          decision:
            c.number === currentChapter.number
              ? getChosenDecisionText()
              : c.customDecision || c.decisions.find((d) => d.id === c.selectedDecisionId)?.label,
          writing:
            c.number === currentChapter.number
              ? chosenText
              : c.acceptedVersion === 'improved' && c.improvedWriting
                ? c.improvedWriting
                : c.originalWriting,
        })),
        continuityNotes: activeStory.continuityNotes,
        storyMemory: activeStory.storyMemory,
        latestDecision: getChosenDecisionText(),
        latestUserWriting: chosenText,
      });

      const finishedCurrent: StoryChapter = {
        ...currentChapter,
        improvedWriting: useVersion === 'improved' ? chosenText : currentChapter.improvedWriting,
        acceptedVersion: useVersion,
        completedAt: new Date().toISOString(),
        step: 'ready',
      };

      const nextChapter: StoryChapter = {
        number: currentChapter.number + 1,
        title: next.chapterTitle,
        sceneDescription: next.sceneDescription,
        isEndingChapter: next.isEndingChapter,
        decisions: Array.isArray(next.decisions) ? next.decisions : [],
        writingTaskType: next.writingTaskType,
        writingTask: next.writingTask,
        suggestedWordCount: next.suggestedWordCount || 75,
        originalWriting: '',
        improvedWriting: '',
        acceptedVersion: 'original',
        step: 'scene',
      };

      const updatedChapters = [...activeStory.chapters.slice(0, -1), finishedCurrent, nextChapter];
      const mergedContinuity = Array.from(
        new Set([...activeStory.continuityNotes, ...(next.newContinuityNotes ?? [])])
      ).slice(0, 18);

      onUpdateStory({
        ...activeStory,
        chapters: updatedChapters,
        continuityNotes: mergedContinuity,
        storyMemory: next.updatedStoryMemory || activeStory.storyMemory,
        updatedAt: new Date().toISOString(),
        totalWords: updatedChapters.reduce(
          (sum, ch) =>
            sum +
            countWords(
              ch.acceptedVersion === 'improved' && ch.improvedWriting
                ? ch.improvedWriting
                : ch.originalWriting
            ),
          0
        ),
      });
      setDraftText('');
      setRewriteText('');
      setCustomDecision('');
      setTransitioningChapter({ number: nextChapter.number, title: nextChapter.title });
      window.setTimeout(() => setTransitioningChapter(null), 1400);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate the next chapter.');
    } finally {
      setLoading(null);
    }
  };

  // Top segmented tab switcher between Interactive Story Journey and 30-Day Program
  const renderTabSwitch = () => (
    <div className="inline-flex rounded-xl bg-[#EFE9F7] p-1">
      <button
        onClick={() => setJourneyTab('story')}
        className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
          journeyTab === 'story' ? 'bg-white text-[#2A2338] shadow-sm' : 'text-[#655B78]'
        }`}
      >
        Interactive Story Journey
      </button>
      <button
        onClick={() => setJourneyTab('program')}
        className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
          journeyTab === 'program' ? 'bg-white text-[#2A2338] shadow-sm' : 'text-[#655B78]'
        }`}
      >
        30-Day Program
      </button>
    </div>
  );

  if (journeyTab === 'program') {
    return (
      <div className="space-y-6 sv-fade-in">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-display text-3xl font-semibold text-[#2A2338]">Daily Story Journey</h1>
          {renderTabSwitch()}
        </div>
        <ThirtyDayProgramView
          programProgress={programProgress}
          programStartDate={programStartDate}
          onSaveDayProgress={onSaveProgramDay}
        />
      </div>
    );
  }

  // Scenario shelf view
  if (!activeStory || showScenarioShelf) {
    const inProgress = stories.filter((s) => s.status === 'in_progress');
    return (
      <div className="space-y-8 sv-fade-in">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#2A2338]">
              Daily Story Journey
            </h1>
            <p className="text-[15px] text-[#5D5371] max-w-2xl">
              Step into an atmospheric world, make your own choices, write every chapter, and craft
              the ending yourself—guided by personalized AI coaching.
            </p>
          </div>
          {renderTabSwitch()}
        </div>

        {/* Personalized Daily Challenge Generator */}
        <section className="bg-white border border-[#E2D6F2] rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#734FA8]">
              Adaptive Daily Challenge · Targets{' '}
              {SKILL_LABELS[writingFingerprint?.recommendedAdaptiveFocus.skill ?? weakestSkill]} ·
              Difficulty Lv. {Math.min(5, Math.max(1, writerLevel))}/5
            </div>
            <h2 className="font-display text-xl font-medium text-[#2A2338]">
              {writingFingerprint && writingFingerprint.submissionCount > 0
                ? writingFingerprint.recommendedAdaptiveFocus.exerciseType
                : 'Generate a scenario tailored to strengthen your voice'}
            </h2>
            <p className="text-sm text-[#5D5371] max-w-xl">
              {writingFingerprint && writingFingerprint.submissionCount > 0
                ? writingFingerprint.recommendedAdaptiveFocus.reason
                : `Choose any of our 9 genres below and StoryVerse will craft a Chapter 1 scene designed specifically to stretch ${SKILL_LABELS[weakestSkill].toLowerCase()}.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <select
              value={selectedGenre}
              onChange={(e) => setSelectedGenre(e.target.value)}
              aria-label="Choose story genre"
              className="rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] px-3.5 py-2.5 text-xs font-medium text-[#3D3352] focus:border-[#734FA8] focus:outline-none"
            >
              {STORY_GENRES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            <button
              onClick={() => handleGenerateScenario(true)}
              disabled={loading === 'scenario'}
              className="inline-flex items-center gap-2 rounded-xl bg-[#734FA8] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#5F3F90] disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {loading === 'scenario' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>Create Personalized Story</span>
            </button>
            {activeStory && (
              <button
                onClick={() => setShowScenarioShelf(false)}
                className="rounded-xl border border-[#DED4ED] bg-white px-4 py-2.5 text-xs font-medium text-[#4B3B66] hover:bg-[#F3EFF9] whitespace-nowrap"
              >
                Resume “{activeStory.title}”
              </button>
            )}
          </div>
        </section>

        {error && (
          <div className="rounded-xl border border-[#E7C2CF] bg-[#FDF3F6] p-4 flex items-start gap-3 text-sm text-[#84304E]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {inProgress.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-display text-lg font-medium text-[#2A2338]">
              Continue an Active Story
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {inProgress.map((story) => (
                <button
                  key={story.id}
                  onClick={() => {
                    onSelectStory(story.id);
                    setShowScenarioShelf(false);
                  }}
                  className="text-left bg-white border border-[#E9E2F2] hover:border-[#C5B2E0] rounded-2xl p-4 flex items-center gap-4 transition-colors"
                >
                  <SafeImage
                    src={story.imageUrl}
                    alt={story.title}
                    fallbackTitle={story.title}
                    className="w-20 h-20 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-xs text-[#734FA8]">
                      Chapter {story.chapters.length} of {story.targetChapters} · {story.genre}
                    </div>
                    <div className="font-display text-lg font-medium text-[#2A2338] truncate">
                      {story.title}
                    </div>
                    <div className="text-xs text-[#746988] tabular-nums">
                      {story.totalWords} words written
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#734FA8] shrink-0" />
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-4">
          <h2 className="font-display text-xl font-medium text-[#2A2338]">
            Featured Story Scenarios
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {scenarios.map((scenario) => (
              <div
                key={scenario.id}
                className="group bg-white border border-[#E9E2F2] rounded-2xl overflow-hidden flex flex-col hover:border-[#C6B3E0] transition-colors"
              >
                <div className="relative h-48 overflow-hidden">
                  <SafeImage
                    src={scenario.imageUrl}
                    alt={scenario.title}
                    fallbackTitle={scenario.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#241B35]/60 via-transparent to-transparent" />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="text-xs text-[#6E6482]">
                      {scenario.genre} · {scenario.mood} · {scenario.targetChapters} chapters
                    </div>
                    <h3 className="font-display text-xl font-medium text-[#2A2338]">
                      {scenario.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#5D5371]">{scenario.tagline}</p>
                    {scenario.personalizedReason && (
                      <p className="text-xs text-[#734FA8] pt-1">{scenario.personalizedReason}</p>
                    )}
                  </div>
                  <button
                    onClick={() => onCreateStory(scenario)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F4EFFB] px-4 py-2.5 text-sm font-medium text-[#5A3A8A] hover:bg-[#734FA8] hover:text-white transition-colors"
                  >
                    <Compass className="w-4 h-4" />
                    <span>Begin This Story</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // Completed celebration screen
  if (activeStory.status === 'completed' && activeStory.finalReflection) {
    return (
      <div className="max-w-3xl mx-auto space-y-8 sv-fade-in">
        <div className="rounded-2xl overflow-hidden border border-[#E9E2F2] bg-white">
          <div className="relative h-64">
            <SafeImage
              src={activeStory.imageUrl}
              alt={activeStory.title}
              fallbackTitle={activeStory.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#241B35]/85 via-[#241B35]/35 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-7 text-white space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs text-[#E7DDF8]">
                <CheckCircle2 className="w-4 h-4" /> Story Completed · {activeStory.chapters.length}{' '}
                Chapters · {activeStory.totalWords} Words
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold">
                {activeStory.title}
              </h1>
              <p className="font-display italic text-[#F1EAF9] text-lg">
                {activeStory.finalReflection.subtitle}
              </p>
            </div>
          </div>
          <div className="p-7 sm:p-9 space-y-6">
            <div className="space-y-2">
              <h2 className="font-display text-xl font-medium text-[#2A2338]">
                Closing Reflection
              </h2>
              <p className="text-[15px] leading-relaxed text-[#463C5A]">
                {activeStory.finalReflection.reflection}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-[#EFE9F7]">
              <div className="rounded-xl bg-[#F4EFFB] p-4 space-y-1">
                <div className="text-xs font-semibold text-[#5A3A8A]">Standout Motif</div>
                <p className="text-sm leading-relaxed text-[#3E3452]">
                  {activeStory.finalReflection.standoutMotif}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF0F5] p-4 space-y-1">
                <div className="text-xs font-semibold text-[#9E466E]">Next Growth Focus</div>
                <p className="text-sm leading-relaxed text-[#4B3442]">
                  {activeStory.finalReflection.nextGrowthFocus}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                onClick={onOpenLibrary}
                className="inline-flex items-center gap-2 rounded-xl bg-[#734FA8] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#5F3F90]"
              >
                <BookOpen className="w-4 h-4" />
                <span>Read Full Story in My Stories</span>
              </button>
              <button
                onClick={() => setShowScenarioShelf(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#DED4ED] bg-white px-5 py-2.5 text-sm font-medium text-[#4B3B66] hover:bg-[#F3EFF9]"
              >
                <Compass className="w-4 h-4" />
                <span>Start Another Journey</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!currentChapter) return null;

  const progressPercent = Math.round(
    (currentChapter.number / Math.max(1, activeStory.targetChapters)) * 100
  );
  const wordCount = countWords(draftText);
  const rewriteWordCount = countWords(rewriteText);
  const activeStepIndex = STEP_LABELS.findIndex((s) => s.id === currentChapter.step);
  const hasDecision = Boolean(
    currentChapter.isEndingChapter ||
      currentChapter.selectedDecisionId ||
      currentChapter.customDecision?.trim()
  );
  const mem = activeStory.storyMemory;

  return (
    <div className="max-w-4xl mx-auto space-y-6 sv-fade-in">
      {/* Top context bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs text-[#6E6482]">
            {activeStory.genre} · Chapter {currentChapter.number} of {activeStory.targetChapters} ·{' '}
            {activeStory.totalWords} words written
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#2A2338]">
            {activeStory.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {renderTabSwitch()}
          {activeStory.chapters.length > 1 && (
            <button
              onClick={() =>
                setRevisitChapterNumber(activeStory.chapters[activeStory.chapters.length - 2].number)
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2D9EE] bg-white px-3.5 py-2 text-xs font-medium text-[#524866] hover:bg-[#F4EFFB]"
            >
              <History className="w-3.5 h-3.5 text-[#734FA8]" />
              <span>Previous Chapters ({activeStory.chapters.length - 1})</span>
            </button>
          )}
          <button
            onClick={() => setShowContinuity((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2D9EE] bg-white px-3.5 py-2 text-xs font-medium text-[#524866] hover:bg-[#F4EFFB]"
          >
            <span>Story Memory</span>
            {showContinuity ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            onClick={() => setShowScenarioShelf(true)}
            className="rounded-xl border border-[#E2D9EE] bg-white px-3.5 py-2 text-xs font-medium text-[#524866] hover:bg-[#F4EFFB]"
          >
            Switch Story
          </button>
        </div>
      </div>

      {/* Cinematic Chapter Transition Curtain */}
      {transitioningChapter && (
        <div
          role="status"
          onClick={() => setTransitioningChapter(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#211830]/92 backdrop-blur-sm sv-chapter-curtain cursor-pointer px-6"
        >
          <div className="max-w-lg w-full text-center space-y-4 sv-chapter-rise">
            <div className="relative h-44 sm:h-52 w-full rounded-2xl overflow-hidden border border-white/15 shadow-2xl">
              <SafeImage
                src={activeStory.imageUrl}
                alt={transitioningChapter.title}
                fallbackTitle={activeStory.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#211830]/80 via-[#211830]/25 to-transparent" />
            </div>
            <div className="text-xs uppercase tracking-[0.22em] text-[#D8C7F2]">
              {activeStory.title} · Chapter {transitioningChapter.number} of{' '}
              {activeStory.targetChapters}
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-medium text-white">
              {transitioningChapter.title}
            </h2>
          </div>
        </div>
      )}

      {/* Revisit Previous Chapters Modal */}
      {revisitChapterNumber !== null && (() => {
        const previousChapters = activeStory.chapters.slice(0, -1);
        const inspected =
          previousChapters.find((c) => c.number === revisitChapterNumber) ?? previousChapters[0];
        if (!inspected) return null;
        return (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-[#211830]/55 backdrop-blur-[2px] p-4 sm:p-6"
            onClick={() => setRevisitChapterNumber(null)}
          >
            <div
              className="bg-white border border-[#E9E2F2] rounded-2xl max-w-3xl w-full max-h-[86vh] overflow-hidden flex flex-col shadow-xl sv-fade-in"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[#EFE9F7]">
                <div className="min-w-0">
                  <div className="text-xs text-[#734FA8] font-medium">
                    Revisit Previous Chapters · {activeStory.title}
                  </div>
                  <h3 className="font-display text-lg font-medium text-[#2A2338] truncate">
                    Chapter {inspected.number}: {inspected.title}
                  </h3>
                </div>
                <button
                  onClick={() => setRevisitChapterNumber(null)}
                  aria-label="Close chapter viewer"
                  className="p-2 rounded-lg text-[#655B78] hover:bg-[#F4EFFB] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex gap-2 px-5 sm:px-6 py-3 bg-[#FAF8FC] border-b border-[#EFE9F7] overflow-x-auto">
                {previousChapters.map((ch) => (
                  <button
                    key={ch.number}
                    onClick={() => setRevisitChapterNumber(ch.number)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                      ch.number === inspected.number
                        ? 'bg-[#734FA8] text-white'
                        : 'bg-white border border-[#E9E2F2] text-[#524866] hover:bg-[#F4EFFB]'
                    }`}
                  >
                    Ch. {ch.number}
                  </button>
                ))}
              </div>

              <div className="overflow-y-auto p-5 sm:p-6 space-y-5">
                <div className="relative h-44 rounded-xl overflow-hidden border border-[#E9E2F2]">
                  <SafeImage
                    src={activeStory.imageUrl}
                    alt={inspected.title}
                    fallbackTitle={activeStory.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#211830]/70 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 text-xs text-[#F2ECFA]">
                    Decision taken:{' '}
                    <span className="font-medium text-white">
                      {inspected.customDecision ||
                        inspected.decisions.find((d) => d.id === inspected.selectedDecisionId)
                          ?.label ||
                        'Continued narrative'}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] uppercase tracking-wider text-[#655B78] font-medium">
                    Scene
                  </div>
                  <p className="editorial-prose text-[15.5px] text-[#352C47]">
                    {inspected.sceneDescription}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#EFE9F7]">
                  <div className="rounded-xl bg-[#FAF8FC] border border-[#E9E2F2] p-4 space-y-1.5">
                    <div className="text-xs font-medium text-[#655B78]">
                      Original Draft (Preserved)
                    </div>
                    <p className="editorial-prose text-[14.5px] text-[#4E4462] whitespace-pre-wrap">
                      {inspected.originalWriting || 'No writing recorded.'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F6F1FC] border border-[#D8CBEB] p-4 space-y-1.5">
                    <div className="text-xs font-medium text-[#5A3A8A]">
                      {inspected.acceptedVersion === 'improved' && inspected.improvedWriting
                        ? 'Kept Improved Rewrite'
                        : 'Final Version Used'}
                    </div>
                    <p className="editorial-prose text-[14.5px] text-[#2A2338] whitespace-pre-wrap">
                      {inspected.acceptedVersion === 'improved' && inspected.improvedWriting
                        ? inspected.improvedWriting
                        : inspected.originalWriting || 'No writing recorded.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Story Progress bar */}
      <div className="bg-white border border-[#E9E2F2] rounded-2xl px-5 py-4 space-y-3">
        <div className="flex items-center justify-between text-xs text-[#6E6482]">
          <span>Story Progress</span>
          <span className="font-mono tabular-nums">
            Chapter {currentChapter.number}/{activeStory.targetChapters} ({progressPercent}%)
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-[#EFE9F7] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#734FA8] to-[#B85D87] transition-all duration-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs">
          {STEP_LABELS.map((step, idx) => {
            const reached = idx <= activeStepIndex;
            const current = idx === activeStepIndex;
            return (
              <span
                key={step.id}
                className={
                  current
                    ? 'font-semibold text-[#5A3A8A]'
                    : reached
                      ? 'text-[#6E6482]'
                      : 'text-[#AEA3C0]'
                }
              >
                {step.label}
              </span>
            );
          })}
        </div>
      </div>

      {/* Structured Persistent Story Memory Panel */}
      {showContinuity && (
        <div className="rounded-2xl bg-[#F4EFFB] p-6 space-y-4">
          <div className="space-y-1">
            <h3 className="font-display text-lg font-medium text-[#2A2338]">
              Persistent Story Memory
            </h3>
            <p className="text-xs text-[#6E6482]">
              Tracked across every chapter so later scenes stay consistent with your world and
              choices.
            </p>
          </div>

          {mem ? (
            <div className="space-y-4 text-xs">
              {mem.characters?.length > 0 && (
                <div className="space-y-2.5">
                  <div className="font-semibold text-[#5A3A8A] flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    <span>Character Profiles</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {mem.characters.map((c, idx) => (
                      <div
                        key={idx}
                        className="bg-white rounded-xl p-4 border border-[#E5DAF3] space-y-1.5"
                      >
                        <div className="font-display text-sm font-medium text-[#2A2338]">
                          {c.name}
                        </div>
                        <p className="text-[#3E3452] leading-relaxed">
                          <span className="font-medium text-[#655B78]">Personality:</span>{' '}
                          {c.personality}
                        </p>
                        {c.motivation && (
                          <p className="text-[#3E3452] leading-relaxed">
                            <span className="font-medium text-[#655B78]">Motivation:</span>{' '}
                            {c.motivation}
                          </p>
                        )}
                        {c.relationship && (
                          <p className="text-[#3E3452] leading-relaxed">
                            <span className="font-medium text-[#655B78]">Relationship:</span>{' '}
                            {c.relationship}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {mem.locations?.length > 0 && (
                <div className="bg-white/85 rounded-xl p-4 border border-[#E5DAF3] space-y-1.5">
                  <div className="font-semibold text-[#5A3A8A]">Locations</div>
                  <p className="text-[#3E3452]">{mem.locations.join(' · ')}</p>
                </div>
              )}
              {mem.importantEvents?.length > 0 && (
                <div className="bg-white/85 rounded-xl p-4 border border-[#E5DAF3] space-y-1.5">
                  <div className="font-semibold text-[#5A3A8A]">Important Events</div>
                  <ul className="space-y-1 text-[#3E3452]">
                    {mem.importantEvents.map((e, idx) => (
                      <li key={idx}>• {e}</li>
                    ))}
                  </ul>
                </div>
              )}
              {mem.unresolvedMysteries?.length > 0 && (
                <div className="bg-white/85 rounded-xl p-4 border border-[#E5DAF3] space-y-1.5">
                  <div className="font-semibold text-[#9E466E]">Unresolved Mysteries</div>
                  <ul className="space-y-1 text-[#3E3452]">
                    {mem.unresolvedMysteries.map((m, idx) => (
                      <li key={idx}>• {m}</li>
                    ))}
                  </ul>
                </div>
              )}
              {mem.relationships?.length > 0 && (
                <div className="bg-white/85 rounded-xl p-4 border border-[#E5DAF3] space-y-1.5">
                  <div className="font-semibold text-[#5A3A8A]">Relationships</div>
                  <p className="text-[#3E3452]">{mem.relationships.join(' · ')}</p>
                </div>
              )}
              {mem.timeline?.length > 0 && (
                <div className="bg-white/85 rounded-xl p-4 border border-[#E5DAF3] space-y-1.5">
                  <div className="font-semibold text-[#56739C]">Story Timeline</div>
                  <ul className="space-y-1 text-[#3E3452]">
                    {mem.timeline.map((t, idx) => (
                      <li key={idx}>{idx + 1}. {t}</li>
                    ))}
                  </ul>
                </div>
              )}
              </div>
            </div>
          ) : (
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[13.5px] text-[#3F3553]">
              {activeStory.continuityNotes.map((note, idx) => (
                <li key={idx} className="bg-white/80 rounded-lg px-3 py-2 border border-[#E5DAF3]">
                  {note}
                </li>
              ))}
            </ul>
          )}

          {activeStory.chapters.length > 1 && (
            <div className="pt-2 border-t border-[#E3D8F3] space-y-1.5">
              <div className="text-xs font-medium text-[#5A3A8A]">Previous Chapter Decisions</div>
              {activeStory.chapters.slice(0, -1).map((ch) => (
                <div key={ch.number} className="text-xs text-[#4F4463]">
                  <span className="font-semibold">
                    Ch. {ch.number} — {ch.title}:
                  </span>{' '}
                  {ch.customDecision ||
                    ch.decisions.find((d) => d.id === ch.selectedDecisionId)?.label}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[#E7C2CF] bg-[#FDF3F6] p-4 flex items-start gap-3 text-sm text-[#84304E]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* STEP 1: Atmospheric Scene */}
      <article className="bg-white border border-[#E9E2F2] rounded-2xl overflow-hidden">
        <div className="relative h-60 sm:h-72">
          <SafeImage
            src={activeStory.imageUrl}
            alt={currentChapter.title}
            fallbackTitle={activeStory.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#211830]/85 via-[#211830]/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-7 text-white">
            <div className="text-xs text-[#E7DDF8] mb-1">
              {currentChapter.isEndingChapter
                ? 'Final Chapter · You Create the Ending'
                : 'Step 1 · Introduce the Scene'}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-medium">
              {currentChapter.title}
            </h2>
          </div>
        </div>
        <div className="p-6 sm:p-8">
          <p className="editorial-prose text-[17px] text-[#352C47]">
            {currentChapter.sceneDescription}
          </p>
        </div>
      </article>

      {/* STEP 2: Make a Decision */}
      {!currentChapter.isEndingChapter && (
        <section className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-7 space-y-5">
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#734FA8]">Step 2 · Choose Your Direction</div>
            <h3 className="font-display text-xl font-medium text-[#2A2338]">
              What do you do next?
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {currentChapter.decisions.map((decision) => {
              const selected =
                !currentChapter.customDecision?.trim() &&
                currentChapter.selectedDecisionId === decision.id;
              return (
                <button
                  key={decision.id}
                  onClick={() => handleChooseDecision(decision.id)}
                  className={`text-left rounded-xl p-4 border transition-all duration-150 ${
                    selected
                      ? 'border-[#734FA8] bg-[#F4EFFB] ring-1 ring-[#734FA8]'
                      : 'border-[#E9E2F2] bg-[#FAF8FC] hover:border-[#C6B3E0] hover:bg-white'
                  }`}
                >
                  <div className="font-medium text-[14.5px] text-[#2A2338]">{decision.label}</div>
                  <div className="mt-1 text-[13px] leading-relaxed text-[#655B78]">
                    {decision.description}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-2 space-y-2">
            <label
              htmlFor="custom-decision"
              className="text-xs font-medium text-[#5D5371] flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#734FA8]" />
              Or write your own unexpected decision
            </label>
            <input
              id="custom-decision"
              type="text"
              value={customDecision}
              onChange={(e) => {
                setCustomDecision(e.target.value);
                updateCurrentChapter({
                  customDecision: e.target.value,
                  selectedDecisionId: e.target.value.trim()
                    ? undefined
                    : currentChapter.selectedDecisionId,
                  step: e.target.value.trim() ? 'write' : currentChapter.step,
                });
              }}
              placeholder="e.g., Whisper the conductor’s name, or hand the teacup to the stranger..."
              className="w-full rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] px-4 py-2.5 text-sm text-[#2A2338] placeholder:text-[#9C91AF] focus:bg-white focus:border-[#734FA8] focus:outline-none"
            />
          </div>
        </section>
      )}

      {/* STEP 3: User Writing Contribution */}
      <section className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#734FA8]">
              Step 3 · Your Writing Turn · {currentChapter.writingTaskType}
            </div>
            <h3 className="font-display text-xl font-medium text-[#2A2338]">
              {currentChapter.isEndingChapter
                ? 'Craft your ending to the story'
                : 'Bring this moment to life'}
            </h3>
          </div>
          <span className="text-xs text-[#6E6482] tabular-nums">
            Target: ~{currentChapter.suggestedWordCount} words
          </span>
        </div>

        <p className="rounded-xl bg-[#F6F2FB] px-4 py-3 text-[14.5px] leading-relaxed text-[#463C5A]">
          {currentChapter.writingTask}
        </p>

        <div className="space-y-2">
          <textarea
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            rows={7}
            placeholder={
              currentChapter.isEndingChapter
                ? 'Write the final scene in your own words. How does everything resolve—or stay hauntingly open?'
                : 'Write what your character sees, feels, says, or does next. Your voice guides where the story travels...'
            }
            className="w-full rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] p-4 sm:p-5 editorial-prose text-[16px] text-[#2A2338] placeholder:text-[#9C91AF] placeholder:font-sans focus:bg-white focus:border-[#734FA8] focus:outline-none resize-y"
          />
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#6E6482]">
            <span className="font-mono tabular-nums">{wordCount} words · Autosaved locally</span>
            {!hasDecision && !currentChapter.isEndingChapter && (
              <span className="text-[#9E466E]">Choose or write a decision in Step 2 first</span>
            )}
          </div>
        </div>

        <button
          onClick={handleSubmitWriting}
          disabled={loading === 'evaluate' || !hasDecision}
          className="inline-flex items-center gap-2 rounded-xl bg-[#734FA8] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#5F3F90] disabled:opacity-55 transition-colors"
        >
          {loading === 'evaluate' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Evaluating Your Writing...</span>
            </>
          ) : (
            <>
              <Feather className="w-4 h-4" />
              <span>
                {currentChapter.evaluation ? 'Re-evaluate Original Draft' : 'Submit for AI Feedback'}
              </span>
            </>
          )}
        </button>
      </section>

      {/* STEPS 4 & 5: Constructive AI Feedback */}
      {currentChapter.evaluation && (
        <section className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-2 text-xs font-medium text-[#734FA8]">
            <Sparkles className="w-4 h-4" />
            <span>Steps 4 &amp; 5 · Constructive AI Feedback</span>
          </div>
          <FeedbackView evaluation={currentChapter.evaluation} />
        </section>
      )}

      {/* Adaptive Smart Writing Recommendation */}
      {currentChapter.evaluation && (smartRecommendation || smartRecLoading || smartRecError) && (
        <SmartRecommendationCard
          cached={smartRecommendation}
          loading={smartRecLoading}
          error={smartRecError}
          onRefresh={
            onRefreshSmartRecommendation
              ? () =>
                  onRefreshSmartRecommendation(
                    `${activeStory.title} · Ch. ${currentChapter.number}`,
                    currentChapter.originalWriting
                  )
              : undefined
          }
          onOpenVocabulary={onOpenVocabulary}
        />
      )}

      {/* STEP 6: Rewrite & Side-by-Side Comparison */}
      {currentChapter.evaluation && (
        <section className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#734FA8]">
              Step 6 · Before &amp; After Practice (Optional)
            </div>
            <h3 className="font-display text-xl font-medium text-[#2A2338]">
              Compare Original &amp; Improved Versions
            </h3>
            <p className="text-sm text-[#655B78]">
              Refine your voice while keeping your original draft safely preserved. Every comparison
              is also saved to AI Writing Mentor for long-term tracking.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-[#6E6482]">
                <span>Original Draft (Preserved)</span>
                <span className="font-mono tabular-nums">
                  {countWords(currentChapter.originalWriting)} words
                </span>
              </div>
              <div className="min-h-[190px] rounded-xl border border-[#EAE3F2] bg-[#FAF8FC] p-4 editorial-prose text-[15.5px] text-[#4E4462] whitespace-pre-wrap">
                {currentChapter.originalWriting}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-[#5A3A8A]">
                <span>Your Improved Rewrite</span>
                <span className="font-mono tabular-nums">{rewriteWordCount} words</span>
              </div>
              <textarea
                value={rewriteText}
                onChange={(e) => setRewriteText(e.target.value)}
                rows={7}
                className="w-full min-h-[190px] rounded-xl border border-[#C9B6E4] bg-white p-4 editorial-prose text-[15.5px] text-[#2A2338] focus:border-[#734FA8] focus:outline-none resize-y"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleEvaluateRewrite}
              disabled={loading === 'rewrite'}
              className="inline-flex items-center gap-2 rounded-xl border border-[#734FA8] bg-[#F4EFFB] px-4 py-2.5 text-sm font-medium text-[#5A3A8A] hover:bg-[#EAE0F7] disabled:opacity-60 transition-colors"
            >
              {loading === 'rewrite' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span>Compare &amp; Review Rewrite</span>
            </button>
            <button
              onClick={() => setRewriteText(currentChapter.originalWriting)}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-[#6E6482] hover:text-[#2A2338]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to original</span>
            </button>
          </div>

          {currentChapter.rewriteEvaluation && (
            <div className="pt-6 border-t border-[#EFE9F7]">
              <h4 className="font-display text-lg font-medium text-[#2A2338] mb-4">
                Rewrite Review
              </h4>
              <FeedbackView evaluation={currentChapter.rewriteEvaluation} compact />
            </div>
          )}

          {/* Sentence-Level AI Coaching */}
          <div className="pt-4 border-t border-[#EFE9F7]">
            <SentenceCoach
              originalText={currentChapter.originalWriting}
              genre={activeStory.genre}
              storyContext={`${activeStory.title} — Chapter ${currentChapter.number}: ${currentChapter.title}`}
              applyLabel="Apply to Rewrite"
              onApplySentenceEdit={(origSentence, replacement) => {
                setRewriteText((prev) => {
                  const base = prev.trim() ? prev : currentChapter.originalWriting;
                  if (base.includes(origSentence)) {
                    return base.replace(origSentence, replacement);
                  }
                  return `${base.trim()} ${replacement}`;
                });
              }}
            />
          </div>
        </section>
      )}

      {/* STEP 7: Continue Story or Finalize Ending */}
      {currentChapter.evaluation && (
        <section className="rounded-2xl bg-[#F4EFFB] border border-[#E2D6F2] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-[#5A3A8A]">
              Step 7 · {currentChapter.isEndingChapter ? 'Save Your Story' : 'Continue Your Story'}
            </div>
            <h3 className="font-display text-xl font-medium text-[#2A2338]">
              {currentChapter.isEndingChapter
                ? 'Ready to seal your final ending?'
                : `Ready for Chapter ${currentChapter.number + 1}?`}
            </h3>
            <p className="text-sm text-[#5D5371]">
              {currentChapter.isEndingChapter
                ? 'Your story and final ending will be preserved in My Stories with a closing reflection.'
                : 'Your story guide will weave your decision, writing, and Story Memory seamlessly into the next scene.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {rewriteText.trim() && rewriteText.trim() !== currentChapter.originalWriting.trim() && (
              <button
                onClick={() => handleContinueOrFinalize('improved')}
                disabled={loading === 'continue' || loading === 'finalize'}
                className="inline-flex items-center gap-2 rounded-xl bg-[#734FA8] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#5F3F90] disabled:opacity-60 whitespace-nowrap"
              >
                {loading === 'continue' || loading === 'finalize' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ArrowRight className="w-4 h-4" />
                )}
                <span>
                  {currentChapter.isEndingChapter
                    ? 'Finish With Rewrite'
                    : 'Continue With Rewrite'}
                </span>
              </button>
            )}
            <button
              onClick={() => handleContinueOrFinalize('original')}
              disabled={loading === 'continue' || loading === 'finalize'}
              className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium disabled:opacity-60 whitespace-nowrap ${
                rewriteText.trim() && rewriteText.trim() !== currentChapter.originalWriting.trim()
                  ? 'border border-[#D3C5E8] bg-white text-[#4B3B66] hover:bg-[#FAF8FC]'
                  : 'bg-[#734FA8] text-white hover:bg-[#5F3F90]'
              }`}
            >
              {loading === 'continue' || loading === 'finalize' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ArrowRight className="w-4 h-4" />
              )}
              <span>
                {currentChapter.isEndingChapter ? 'Complete Story' : 'Continue to Next Chapter'}
              </span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
