import {
  AchievementId,
  SkillKey,
  StoryVerseState,
  UnlockedAchievement,
} from '../types/storyverse';
import { SKILL_LABELS } from './seedData';

export interface AchievementDefinition {
  id: AchievementId;
  title: string;
  subtitle: string;
  criteria: string;
  category: 'Storytelling' | 'Craft' | 'Habit' | 'Vocabulary';
}

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  {
    id: 'first-completed-story',
    title: 'First Story Complete',
    subtitle: 'Wrote and finished your own ending',
    criteria: 'Complete all chapters of one interactive story.',
    category: 'Storytelling',
  },
  {
    id: 'first-metaphor',
    title: 'First Metaphor',
    subtitle: 'Painted feeling through figurative imagery',
    criteria: 'Use a metaphor or simile recognized in feedback, a game, or the Vocabulary Lab.',
    category: 'Craft',
  },
  {
    id: 'first-descriptive',
    title: 'Sensory Painter',
    subtitle: 'Crafted a vivid descriptive paragraph',
    criteria: 'Earn a 75+ descriptive writing indicator on any submission or chapter.',
    category: 'Craft',
  },
  {
    id: 'first-dialogue',
    title: 'Voice & Dialogue',
    subtitle: 'Brought characters alive in conversation',
    criteria: 'Write a quoted dialogue scene reviewed in a story, mentor review, or Dialogue Challenge.',
    category: 'Craft',
  },
  {
    id: 'first-plot-twist',
    title: 'Unexpected Turn',
    subtitle: 'Surprised the narrative with intention',
    criteria: 'Write a custom unexpected story decision or complete a plot-twist exercise.',
    category: 'Storytelling',
  },
  {
    id: 'consistent-practice',
    title: 'Steady Voice',
    subtitle: 'Showed up for your craft consistently',
    criteria: 'Reach a 3-day writing streak or log 3+ active writing days in the last week.',
    category: 'Habit',
  },
  {
    id: 'vocab-mastery',
    title: 'Word Curator',
    subtitle: 'Put expressive vocabulary into real prose',
    criteria: 'Successfully practice 3+ vocabulary words in sentence challenges.',
    category: 'Vocabulary',
  },
  {
    id: 'story-completion-master',
    title: 'Author of Worlds',
    subtitle: 'Completed multiple stories with strong craft',
    criteria: 'Complete 2+ stories and save at least one Before & After revision comparison.',
    category: 'Storytelling',
  },
];

function containsDialogue(text: string): boolean {
  return /["“][^"”]{4,}["”]/.test(text);
}

function containsMetaphorHint(text: string): boolean {
  return /\b(like a|like the|as if|as though|felt like|sounded like|looked like|was a|became a)\b/i.test(
    text
  );
}

export function computeUnlockedAchievements(state: StoryVerseState): UnlockedAchievement[] {
  const existingMap = new Map(
    (state.unlockedAchievements ?? []).map((a) => [a.id, a])
  );
  const now = new Date().toISOString();
  const next: UnlockedAchievement[] = [];

  const grant = (id: AchievementId, condition: boolean, evidence: string) => {
    if (existingMap.has(id)) {
      next.push(existingMap.get(id)!);
    } else if (condition) {
      next.push({ id, unlockedAt: now, evidence });
    }
  };

  const completedStories = state.stories.filter((s) => s.status === 'completed');

  // 1. First completed story
  grant(
    'first-completed-story',
    completedStories.length >= 1,
    completedStories[0] ? `Completed “${completedStories[0].title}”` : ''
  );

  // Gather all evaluated user writings
  const allChapters = state.stories.flatMap((s) =>
    s.chapters.map((c) => ({
      storyTitle: s.title,
      chapter: c,
      text:
        c.acceptedVersion === 'improved' && c.improvedWriting
          ? c.improvedWriting
          : c.originalWriting,
      evalObj: c.rewriteEvaluation ?? c.evaluation,
    }))
  );

  // 2. First metaphor
  const metaphorChapter = allChapters.find(
    (c) =>
      (c.evalObj?.demonstratedTechnique ?? '').toLowerCase().match(/metaphor|simile|imagery/) ||
      (c.text && c.evalObj && containsMetaphorHint(c.text))
  );
  const metaphorVocab = state.vocab.find(
    (v) => v.category === 'Metaphors & Similes' && v.mastered
  );
  grant(
    'first-metaphor',
    Boolean(metaphorChapter || metaphorVocab),
    metaphorChapter
      ? `Spotted in “${metaphorChapter.storyTitle}” Ch. ${metaphorChapter.chapter.number}`
      : metaphorVocab
        ? `Practiced “${metaphorVocab.word}” in Vocabulary Lab`
        : ''
  );

  // 3. First descriptive paragraph
  const descChapter = allChapters.find(
    (c) => (c.evalObj?.scores.descriptiveWriting ?? 0) >= 75
  );
  const descMentor = state.mentorSessions.find(
    (m) => m.evaluation.scores.descriptiveWriting >= 75
  );
  grant(
    'first-descriptive',
    Boolean(descChapter || descMentor),
    descChapter
      ? `Descriptive indicator ${descChapter.evalObj?.scores.descriptiveWriting} in “${descChapter.storyTitle}”`
      : descMentor
        ? `Descriptive indicator ${descMentor.evaluation.scores.descriptiveWriting} in “${descMentor.title}”`
        : ''
  );

  // 4. First dialogue scene
  const dialogueChapter = allChapters.find(
    (c) => c.evalObj && containsDialogue(c.text)
  );
  const dialogueMentor = state.mentorSessions.find((m) => containsDialogue(m.submittedText));
  const dialogueGame = state.gameAttempts.find((g) => g.gameId === 'dialogue-challenge');
  grant(
    'first-dialogue',
    Boolean(dialogueChapter || dialogueMentor || dialogueGame),
    dialogueChapter
      ? `Dialogue written in “${dialogueChapter.storyTitle}” Ch. ${dialogueChapter.chapter.number}`
      : dialogueMentor
        ? `Dialogue reviewed in “${dialogueMentor.title}”`
        : dialogueGame
          ? 'Completed Dialogue Challenge'
          : ''
  );

  // 5. First creative plot twist
  const customDecisionChapter = allChapters.find(
    (c) => Boolean(c.chapter.customDecision?.trim()) && c.evalObj
  );
  const twistDay = state.programProgress[24]?.completedAt;
  const twistGame = state.gameAttempts.find(
    (g) => g.gameId === 'what-if' || g.gameId === 'finish-the-story'
  );
  grant(
    'first-plot-twist',
    Boolean(customDecisionChapter || twistDay || twistGame),
    customDecisionChapter
      ? `Custom choice in “${customDecisionChapter.storyTitle}” Ch. ${customDecisionChapter.chapter.number}`
      : twistDay
        ? 'Completed Day 24: Unexpected Plot Twist'
        : twistGame
          ? `Played ${twistGame.gameName}`
          : ''
  );

  // 6. Consistent writing practice
  const activeDaysLast7 = state.wordHistory.filter((p) => p.words > 0).length;
  grant(
    'consistent-practice',
    state.profile.streak >= 3 || activeDaysLast7 >= 3,
    state.profile.streak >= 3
      ? `${state.profile.streak}-day writing streak`
      : `Wrote on ${activeDaysLast7} of the last 7 days`
  );

  // 7. Vocabulary mastery
  const masteredVocabCount = state.vocab.filter((v) => v.mastered).length;
  grant(
    'vocab-mastery',
    masteredVocabCount >= 3,
    `Mastered ${masteredVocabCount} words in context`
  );

  // 8. Successful story completion + revision craft
  grant(
    'story-completion-master',
    completedStories.length >= 2 && state.comparisons.length >= 1,
    `Completed ${completedStories.length} stories with ${state.comparisons.length} saved revision(s)`
  );

  return next;
}

export interface PortfolioSnapshot {
  firstSubmission: { title: string; text: string; date: string } | null;
  mostRecentSubmission: { title: string; text: string; date: string } | null;
  bestDescriptive: { title: string; text: string; indicator: number } | null;
  bestEmotional: { title: string; text: string; indicator: number } | null;
  mostImprovedSkill: { label: string; delta: number; current: number } | null;
  vocabStats: { total: number; saved: number; mastered: number };
  milestones: Array<{ label: string; detail: string; date: string }>;
}

export function buildWritingPortfolio(state: StoryVerseState): PortfolioSnapshot {
  const submissions: Array<{
    title: string;
    text: string;
    date: string;
    descriptive: number;
    emotional: number;
  }> = [];

  state.stories.forEach((s) => {
    s.chapters.forEach((c) => {
      const text =
        c.acceptedVersion === 'improved' && c.improvedWriting
          ? c.improvedWriting
          : c.originalWriting;
      if (text && text.trim().length > 15) {
        const ev = c.rewriteEvaluation ?? c.evaluation;
        submissions.push({
          title: `${s.title} · Ch. ${c.number}`,
          text: text.trim(),
          date: c.completedAt || s.updatedAt,
          descriptive: ev?.scores.descriptiveWriting ?? 0,
          emotional: ev?.scores.emotionalExpression ?? 0,
        });
      }
    });
  });

  state.mentorSessions.forEach((m) => {
    if (m.submittedText.trim().length > 15) {
      submissions.push({
        title: m.title,
        text: m.submittedText.trim(),
        date: m.createdAt,
        descriptive: m.evaluation.scores.descriptiveWriting,
        emotional: m.evaluation.scores.emotionalExpression,
      });
    }
  });

  submissions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const evaluated = submissions.filter((s) => s.descriptive > 0 || s.emotional > 0);
  const bestDesc =
    evaluated.length > 0
      ? [...evaluated].sort((a, b) => b.descriptive - a.descriptive)[0]
      : null;
  const bestEmo =
    evaluated.length > 0
      ? [...evaluated].sort((a, b) => b.emotional - a.emotional)[0]
      : null;

  // Most improved skill computed strictly from real delta vs initialSkills
  const baseline = state.initialSkills ?? state.skills;
  let mostImproved: { label: string; delta: number; current: number } | null = null;
  (Object.keys(SKILL_LABELS) as SkillKey[]).forEach((key) => {
    const delta = Math.round(state.skills[key] - baseline[key]);
    if (delta > 0 && (!mostImproved || delta > mostImproved.delta)) {
      mostImproved = {
        label: SKILL_LABELS[key],
        delta,
        current: Math.round(state.skills[key]),
      };
    }
  });

  const milestones: Array<{ label: string; detail: string; date: string }> = [];
  state.stories
    .filter((s) => s.status === 'completed' && s.completedAt)
    .forEach((s) => {
      milestones.push({
        label: `Finished “${s.title}”`,
        detail: `${s.chapters.length} chapters · ${s.genre}`,
        date: s.completedAt!,
      });
    });
  state.weeklyAssessments.forEach((a) => {
    milestones.push({
      label: `Week ${a.weekNumber} Assessment`,
      detail: '3-part descriptive, emotional & storytelling check-in',
      date: a.completedAt,
    });
  });
  (state.unlockedAchievements ?? []).forEach((ach) => {
    const def = ACHIEVEMENT_DEFINITIONS.find((d) => d.id === ach.id);
    if (def) {
      milestones.push({
        label: `Badge: ${def.title}`,
        detail: ach.evidence,
        date: ach.unlockedAt,
      });
    }
  });
  milestones.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return {
    firstSubmission: submissions[0]
      ? { title: submissions[0].title, text: submissions[0].text, date: submissions[0].date }
      : null,
    mostRecentSubmission:
      submissions.length > 0
        ? {
            title: submissions[submissions.length - 1].title,
            text: submissions[submissions.length - 1].text,
            date: submissions[submissions.length - 1].date,
          }
        : null,
    bestDescriptive: bestDesc
      ? { title: bestDesc.title, text: bestDesc.text, indicator: bestDesc.descriptive }
      : null,
    bestEmotional: bestEmo
      ? { title: bestEmo.title, text: bestEmo.text, indicator: bestEmo.emotional }
      : null,
    mostImprovedSkill: mostImproved,
    vocabStats: {
      total: state.vocab.length,
      saved: state.vocab.filter((v) => v.saved).length,
      mastered: state.vocab.filter((v) => v.mastered).length,
    },
    milestones: milestones.slice(0, 12),
  };
}
