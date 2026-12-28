export type AppSection =
  | 'dashboard'
  | 'journey'
  | 'studio'
  | 'games'
  | 'vocabulary'
  | 'mentor'
  | 'stories'
  | 'analytics'
  | 'settings';

export type SkillKey =
  | 'vocabulary'
  | 'grammar'
  | 'descriptiveWriting'
  | 'emotionalExpression'
  | 'creativity'
  | 'storytelling'
  | 'sentenceConstruction'
  | 'dialogueWriting'
  | 'clarity';

export interface SkillScores {
  vocabulary: number;
  grammar: number;
  descriptiveWriting: number;
  emotionalExpression: number;
  creativity: number;
  storytelling: number;
  sentenceConstruction: number;
  dialogueWriting: number;
  clarity: number;
}

export interface EvaluationScores {
  grammar: number;
  vocabulary: number;
  sentenceConstruction: number;
  clarity: number;
  emotionalExpression: number;
  descriptiveWriting: number;
  creativity: number;
  storyStructure: number;
  dialogueWriting: number;
}

export interface AlternativeExpression {
  original: string;
  improved: string;
  whyItWorks: string;
}

export interface ComparisonAnalysis {
  grammar: string;
  vocabulary: string;
  emotionalExpression: string;
  descriptiveWriting: string;
  overallSummary: string;
}

export interface WritingEvaluation {
  scores: EvaluationScores;
  summary: string;
  strongestSentences?: string[];
  weakExpressions?: string[];
  unclearSentences?: string[];
  demonstratedTechnique?: string;
  strengths: string[];
  improvements: string[];
  grammarNotes: string;
  vocabularySuggestions: string[];
  emotionalFeedback: string;
  descriptiveFeedback: string;
  creativityFeedback: string;
  dialogueFeedback?: string;
  alternatives: AlternativeExpression[];
  learningTip: {
    title: string;
    explanation: string;
  };
  practiceChallenge: string;
  comparisonNote?: string;
  comparisonAnalysis?: ComparisonAnalysis;
  createdAt: string;
}

export interface ComparisonRecord {
  id: string;
  sourceType: 'story' | 'mentor' | 'program';
  sourceTitle: string;
  originalText: string;
  improvedText: string;
  aiSuggestions: AlternativeExpression[];
  analysis: ComparisonAnalysis;
  createdAt: string;
}

export interface StoryCharacter {
  name: string;
  personality: string;
  motivation?: string;
  relationship?: string;
}

export interface SentenceCoachAlternative {
  style: string;
  text: string;
  technique: string;
  explanation: string;
}

export interface SentenceCoachFeedback {
  selectedSentence: string;
  overallNote: string;
  weakExpressions: string[];
  repetitiveWords: string[];
  unclearDescription: string;
  grammarNotes: string;
  alternatives: SentenceCoachAlternative[];
}

export type AchievementId =
  | 'first-completed-story'
  | 'first-metaphor'
  | 'first-descriptive'
  | 'first-dialogue'
  | 'first-plot-twist'
  | 'consistent-practice'
  | 'vocab-mastery'
  | 'story-completion-master';

export interface UnlockedAchievement {
  id: AchievementId;
  unlockedAt: string;
  evidence: string;
}

export interface StoryMemory {
  characters: StoryCharacter[];
  locations: string[];
  importantEvents: string[];
  previousDecisions: string[];
  relationships: string[];
  unresolvedMysteries: string[];
  timeline: string[];
}

export interface StoryDecision {
  id: string;
  label: string;
  description: string;
}

export type ChapterStep = 'scene' | 'decision' | 'write' | 'feedback' | 'rewrite' | 'ready';

export interface StoryChapter {
  number: number;
  title: string;
  sceneDescription: string;
  isEndingChapter: boolean;
  decisions: StoryDecision[];
  selectedDecisionId?: string;
  customDecision?: string;
  writingTaskType: string;
  writingTask: string;
  suggestedWordCount: number;
  originalWriting: string;
  improvedWriting: string;
  acceptedVersion: 'original' | 'improved';
  evaluation?: WritingEvaluation;
  rewriteEvaluation?: WritingEvaluation;
  step: ChapterStep;
  completedAt?: string;
}

export interface Story {
  id: string;
  scenarioId: string;
  title: string;
  subtitle?: string;
  tagline: string;
  genre: string;
  mood: string;
  imageUrl: string;
  difficulty?: number;
  targetSkill?: SkillKey;
  targetChapters: number;
  chapters: StoryChapter[];
  continuityNotes: string[];
  storyMemory?: StoryMemory;
  status: 'in_progress' | 'completed';
  startedAt: string;
  updatedAt: string;
  completedAt?: string;
  finalReflection?: {
    subtitle: string;
    reflection: string;
    standoutMotif: string;
    nextGrowthFocus: string;
  };
  totalWords: number;
}

export interface ScenarioTemplate {
  id: string;
  title: string;
  tagline: string;
  genre: string;
  mood: string;
  imageUrl: string;
  difficulty?: number;
  targetSkill?: SkillKey;
  personalizedReason?: string;
  targetChapters: number;
  openingTitle: string;
  openingScene: string;
  writingTaskType: string;
  writingTask: string;
  suggestedWordCount: number;
  decisions: StoryDecision[];
  continuitySeeds: string[];
  storyMemory?: StoryMemory;
}

export interface StudioHistorySnapshot {
  id: string;
  savedAt: string;
  wordCount: number;
  html: string;
  plainText: string;
}

export interface StudioDraft {
  id: string;
  title: string;
  folder: string;
  html: string;
  plainText: string;
  wordCount: number;
  charCount: number;
  createdAt: string;
  updatedAt: string;
  lastEvaluation?: WritingEvaluation;
  history: StudioHistorySnapshot[];
}

export type GameDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface GameEvaluation {
  praise: string;
  growthTip: string;
  alternativeSpark: string;
  craftPrinciple: string;
  craftLesson?: string;
  nextDifficultyTip?: string;
  xpEarned: number;
  skillBoosted: SkillKey;
}

export interface GameAttempt {
  id: string;
  gameId: string;
  gameName: string;
  difficulty?: GameDifficulty;
  timedSeconds?: number;
  prompt: string;
  responseText: string;
  result: GameEvaluation;
  createdAt: string;
}

export interface VocabWord {
  id: string;
  word: string;
  pronunciation: string;
  partOfSpeech: string;
  category: 'Descriptive' | 'Emotional' | 'Metaphors & Similes' | 'Contextual';
  definition: string;
  nuanceNote: string;
  synonyms: string[];
  examples: string[];
  metaphorExample: string;
  challengePrompt: string;
  saved: boolean;
  mastered: boolean;
  usedInWriting?: boolean;
  isWordOfDay?: boolean;
}

export interface MentorSession {
  id: string;
  title: string;
  genre: string;
  focus: string;
  submittedText: string;
  evaluation: WritingEvaluation;
  practiceResponse?: string;
  createdAt: string;
}

export interface ProgramDayDefinition {
  day: number;
  week: 1 | 2 | 3 | 4;
  weekTitle: string;
  title: string;
  scenario: string;
  writingExercise: string;
  vocabWord: string;
  vocabActivity: string;
  improvementTarget: string;
  targetSkill: SkillKey;
}

export interface ProgramDayProgress {
  day: number;
  writingText: string;
  vocabSentence: string;
  feedback?: {
    summary: string;
    strengthQuote: string;
    improvementNote: string;
    vocabFeedback: string;
    alternativeLine: string;
    nextTip: string;
    xpEarned: number;
  };
  completedAt?: string;
  caughtUp?: boolean;
}

export interface WeeklyAssessmentResult {
  summary: string;
  skillsImproved: string[];
  skillsNeedingAttention: string[];
  actualWritingExamples: Array<{
    excerpt: string;
    note: string;
  }>;
  comparisonWithPrevious: string;
  recommendedExercises: Array<{
    title: string;
    focus: string;
    prompt: string;
  }>;
  transparencyNote: string;
}

export interface WeeklyAssessment {
  id: string;
  weekNumber: number;
  completedAt: string;
  descriptivePrompt: string;
  descriptiveWriting: string;
  emotionalPrompt: string;
  emotionalWriting: string;
  storytellingPrompt: string;
  storytellingWriting: string;
  result: WeeklyAssessmentResult;
}

export interface ActivityItem {
  id: string;
  type: 'story' | 'feedback' | 'studio' | 'game' | 'vocab' | 'mentor' | 'program' | 'assessment';
  title: string;
  detail: string;
  xp?: number;
  timestamp: string;
}

export interface DailyMission {
  id: string;
  label: string;
  completed: boolean;
  section: AppSection;
  kind: 'chapter' | 'feedback' | 'game' | 'vocab' | 'studio';
}

export interface DailyWordPoint {
  date: string;
  label: string;
  words: number;
}

export interface UserProfile {
  name: string;
  preferredGenre: string;
  dailyWordGoal: number;
  xp: number;
  streak: number;
  lastActiveDate: string;
  sidebarCollapsed: boolean;
  programStartDate?: string;
}

export interface WritingFingerprint {
  fingerprintKey: string;
  submissionCount: number;
  totalWords: number;
  totalSentences: number;
  avgSentenceLength: number;
  shortSentencePct: number;
  mediumSentencePct: number;
  longSentencePct: number;
  vocabularyDiversity: number; // 0-100 adjusted unique content-word ratio
  uniqueContentWords: number;
  repeatedWords: Array<{ word: string; count: number }>;
  repeatedPhrases: Array<{ phrase: string; count: number }>;
  commonOpeners: Array<{ opener: string; count: number }>;
  adjectiveAdverbHits: Array<{ word: string; count: number }>;
  adverbDensityPct: number;
  descriptiveSignals: {
    sight: number;
    sound: number;
    touch: number;
    smell: number;
    taste: number;
    totalHits: number;
    patternLabel: string;
  };
  emotionalSignals: {
    directEmotionWords: Array<{ word: string; count: number }>;
    physicalCueHits: number;
    patternLabel: string;
  };
  grammarSignals: string[];
  dialogueSignals: {
    quotedLines: number;
    avgDialogueLength: number;
    repeatedTags: Array<{ tag: string; count: number }>;
    patternLabel: string;
  };
  recommendedAdaptiveFocus: {
    skill: SkillKey;
    reason: string;
    exerciseType: string;
  };
  promptSummary: string;
}

export interface VocabularyIntelligenceSummary {
  frequentlyUsed: Array<{ word: string; count: number }>;
  rarelyUsedSaved: string[];
  recentlyLearned: Array<{ word: string; category: string; mastered: boolean }>;
  appliedInStories: Array<{ word: string; storyTitle: string; count: number }>;
  flaggedUsage: Array<{ wordOrPhrase: string; sourceTitle: string; note: string }>;
  recommendedFocusCategory: VocabWord['category'];
  recommendedReason: string;
}

export interface SmartRecommendation {
  strengthToDevelop: string;
  weaknessToWorkOn: string;
  newTechnique: {
    name: string;
    explanation: string;
  };
  practiceExercise: string;
  suggestedVocabWord: {
    word: string;
    partOfSpeech: string;
    definition: string;
    usageExample: string;
  };
}

export interface CachedSmartRecommendation {
  fingerprintKey: string;
  sourceTitle: string;
  recommendation: SmartRecommendation;
  createdAt: string;
}

export interface WritingSample {
  id: string;
  sourceType: 'story' | 'mentor' | 'studio' | 'game' | 'program' | 'assessment';
  title: string;
  text: string;
  date: string;
  wordCount: number;
}

export interface EvolutionComparison {
  id: string;
  earlierSampleId: string;
  earlierTitle: string;
  earlierDate: string;
  laterSampleId: string;
  laterTitle: string;
  laterDate: string;
  originalSentence: string;
  improvedSentence: string;
  whatChanged: string;
  whyMoreEffective: string;
  techniqueLearned: string;
  measuredDelta: {
    wordCountDelta: number;
    avgSentenceLengthBefore: number;
    avgSentenceLengthAfter: number;
    diversityBefore: number;
    diversityAfter: number;
  };
  createdAt: string;
}

export interface MonthlyMeasuredStats {
  submissionsAnalyzed: number;
  totalWordsAnalyzed: number;
  avgSentenceLength: number;
  vocabularyDiversity: number;
  adverbDensityPct: number;
  sensoryHits: number;
  dialogueLines: number;
  storiesCompleted: number;
  comparisonsSaved: number;
  vocabMastered: number;
}

export interface MonthlyAssessmentResult {
  summary: string;
  dimensionNotes: Array<{
    dimension: string;
    scoreIndicator: number;
    observation: string;
    evidenceExcerpt: string;
  }>;
  comparisonWithPrevious: string;
  measuredVsSubjectiveNote: string;
  nextMonthFocus: string[];
}

export interface MonthlyAssessment {
  id: string;
  monthLabel: string;
  createdAt: string;
  measuredStats: MonthlyMeasuredStats;
  result: MonthlyAssessmentResult;
}

export interface StoryVerseState {
  version: number;
  profile: UserProfile;
  skills: SkillScores;
  initialSkills?: SkillScores;
  stories: Story[];
  activeStoryId: string | null;
  drafts: StudioDraft[];
  vocab: VocabWord[];
  gameAttempts: GameAttempt[];
  gameBests: Record<string, number>;
  mentorSessions: MentorSession[];
  comparisons: ComparisonRecord[];
  programProgress: Record<number, ProgramDayProgress>;
  weeklyAssessments: WeeklyAssessment[];
  monthlyAssessments?: MonthlyAssessment[];
  evolutionComparisons?: EvolutionComparison[];
  smartRecommendationCache?: CachedSmartRecommendation;
  adaptiveScenarioHistory?: string[];
  unlockedAchievements?: UnlockedAchievement[];
  activities: ActivityItem[];
  missions: DailyMission[];
  missionsDate: string;
  wordHistory: DailyWordPoint[];
  customScenarios: ScenarioTemplate[];
  dailyChallenge?: ScenarioTemplate;
  dailyChallengeDate?: string;
}

