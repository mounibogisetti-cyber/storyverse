import {
  MonthlyMeasuredStats,
  SkillKey,
  StoryVerseState,
  VocabWord,
  VocabularyIntelligenceSummary,
  WritingFingerprint,
  WritingSample,
} from '../types/storyverse';
import { countWords } from '../data/seedData';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'her', 'was', 'one',
  'our', 'out', 'day', 'had', 'his', 'how', 'its', 'may', 'new', 'now', 'old', 'see',
  'two', 'way', 'who', 'did', 'get', 'has', 'him', 'let', 'put', 'say', 'she', 'too',
  'use', 'that', 'with', 'have', 'this', 'will', 'your', 'from', 'they', 'know', 'want',
  'been', 'much', 'some', 'time', 'when', 'come', 'here', 'like', 'make', 'many', 'more',
  'over', 'such', 'take', 'than', 'them', 'well', 'were', 'what', 'into', 'just', 'then',
  'there', 'these', 'about', 'after', 'again', 'could', 'first', 'other', 'their', 'which',
  'while', 'would', 'where', 'still', 'being', 'those', 'through', 'because', 'before',
  'under', 'around', 'every', 'something', 'nothing', 'anything', 'thought', 'thing',
  'things', 'back', 'down', 'even', 'also', 'only', 'said', 'asked', 'told', 'went',
]);

const BASIC_MODIFIERS = new Set([
  'very', 'really', 'quite', 'pretty', 'rather', 'just', 'so', 'totally', 'actually',
  'suddenly', 'softly', 'slowly', 'quickly', 'quietly', 'loudly', 'deeply', 'truly',
  'good', 'bad', 'nice', 'big', 'small', 'dark', 'bright', 'cold', 'hot', 'old',
  'sad', 'happy', 'angry', 'scared', 'afraid', 'nervous', 'tired', 'weird', 'strange',
  'amazing', 'terrible', 'great', 'little', 'huge', 'tiny',
]);

const DIRECT_EMOTIONS = new Set([
  'sad', 'happy', 'angry', 'mad', 'scared', 'afraid', 'terrified', 'anxious', 'nervous',
  'worried', 'upset', 'lonely', 'depressed', 'excited', 'relieved', 'guilty', 'ashamed',
  'jealous', 'confused', 'surprised', 'shocked', 'hurt', 'heartbroken', 'hopeful', 'glad',
]);

const PHYSICAL_CUES = [
  'breath', 'breathing', 'throat', 'chest', 'stomach', 'hands', 'fingers', 'knuckles',
  'shoulders', 'pulse', 'heart', 'jaw', 'eyes', 'gaze', 'trembled', 'trembling', 'swallowed',
  'clenched', 'shivered', 'stiffened', 'whispered', 'froze', 'paused', 'hesitated', 'blinked',
];

const SENSORY_LEXICON = {
  sight: [
    'light', 'shadow', 'glow', 'violet', 'lavender', 'amber', 'gold', 'silver', 'blue', 'gray',
    'grey', 'crimson', 'pale', 'dim', 'bright', 'blurred', 'glass', 'window', 'reflection', 'mist',
    'rain', 'dust', 'ink', 'velvet', 'porcelain', 'brass', 'glint', 'shimmer',
  ],
  sound: [
    'hum', 'humming', 'whisper', 'echo', 'silence', 'quiet', 'click', 'chime', 'rustle', 'creak',
    'rain', 'footsteps', 'murmur', 'sigh', 'voice', 'static', 'ring', 'clatter', 'snap', 'tick',
    'breathing', 'cadence', 'hollow', 'shatter',
  ],
  touch: [
    'cold', 'warm', 'cool', 'smooth', 'rough', 'damp', 'wet', 'dry', 'soft', 'sharp', 'heavy',
    'crisp', 'brittle', 'slick', 'chill', 'breeze', 'heat', 'pressed', 'tight', 'trembling', 'silk',
  ],
  smell: [
    'scent', 'smell', 'aroma', 'perfume', 'smoke', 'cedar', 'lavender', 'rain', 'earth', 'coffee',
    'tea', 'dust', 'musty', 'fresh', 'floral', 'vanilla', 'pine', 'salt', 'ozone',
  ],
  taste: [
    'bitter', 'sweet', 'sour', 'salty', 'tang', 'metallic', 'tea', 'honey', 'coffee', 'dry',
    'warm', 'rich', 'chocolate', 'citrus', 'mint', 'copper',
  ],
};

function tokenizeWords(text: string): string[] {
  return (text.toLowerCase().match(/[a-z’']+/g) ?? []).map((w) =>
    w.replace(/^[’']+|[’']+$/g, '')
  );
}

function splitSentences(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  return (cleaned.match(/[^.!?]+[.!?]+["”’)]*|[^.!?]+$/g) ?? [cleaned])
    .map((s) => s.trim())
    .filter((s) => s.length >= 4);
}

function simpleHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function isStarterDraft(draftText: string): boolean {
  return draftText.startsWith('Begin a freewriting scene here whenever inspiration arrives');
}

/**
 * Collects real, non-placeholder writing submissions made by the user,
 * ordered oldest -> newest.
 */
export function collectRealWritingSamples(state: StoryVerseState): WritingSample[] {
  const samples: WritingSample[] = [];

  state.stories.forEach((story) => {
    story.chapters.forEach((ch) => {
      const text = (
        ch.acceptedVersion === 'improved' && ch.improvedWriting
          ? ch.improvedWriting
          : ch.originalWriting
      ).trim();
      if (countWords(text) >= 6) {
        samples.push({
          id: `story-${story.id}-ch-${ch.number}`,
          sourceType: 'story',
          title: `${story.title} · Ch. ${ch.number}`,
          text,
          date: ch.completedAt || story.updatedAt,
          wordCount: countWords(text),
        });
      }
    });
  });

  state.mentorSessions.forEach((m) => {
    const text = m.submittedText.trim();
    if (countWords(text) >= 6) {
      samples.push({
        id: `mentor-${m.id}`,
        sourceType: 'mentor',
        title: `Mentor: ${m.title}`,
        text,
        date: m.createdAt,
        wordCount: countWords(text),
      });
    }
  });

  state.drafts.forEach((d) => {
    const text = d.plainText.trim();
    if (!isStarterDraft(text) && countWords(text) >= 10) {
      samples.push({
        id: `draft-${d.id}`,
        sourceType: 'studio',
        title: `Studio: ${d.title}`,
        text,
        date: d.updatedAt,
        wordCount: countWords(text),
      });
    }
  });

  state.gameAttempts.forEach((g) => {
    const text = g.responseText.trim();
    if (countWords(text) >= 6) {
      samples.push({
        id: `game-${g.id}`,
        sourceType: 'game',
        title: `Game: ${g.gameName}`,
        text,
        date: g.createdAt,
        wordCount: countWords(text),
      });
    }
  });

  Object.values(state.programProgress).forEach((p) => {
    const text = p.writingText.trim();
    if (countWords(text) >= 6) {
      samples.push({
        id: `prog-${p.day}`,
        sourceType: 'program',
        title: `30-Day Program · Day ${p.day}`,
        text,
        date: p.completedAt || new Date().toISOString(),
        wordCount: countWords(text),
      });
    }
  });

  state.weeklyAssessments.forEach((a) => {
    const combined = [a.descriptiveWriting, a.emotionalWriting, a.storytellingWriting]
      .filter(Boolean)
      .join('\n\n')
      .trim();
    if (countWords(combined) >= 10) {
      samples.push({
        id: `weekly-${a.id}`,
        sourceType: 'assessment',
        title: `Week ${a.weekNumber} Assessment`,
        text: combined,
        date: a.completedAt,
        wordCount: countWords(combined),
      });
    }
  });

  return samples.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

/**
 * Computes measurable writing diversity (0-100) for any text snippet.
 */
export function measureTextStats(text: string): {
  wordCount: number;
  avgSentenceLength: number;
  vocabularyDiversity: number;
} {
  const words = tokenizeWords(text);
  const sentences = splitSentences(text);
  const contentWords = words.filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  const uniqueContent = new Set(contentWords);
  const rawRatio = contentWords.length > 0 ? uniqueContent.size / contentWords.length : 0;
  // Slightly stabilize for short texts without fabricating scores
  const diversity = Math.min(100, Math.round(rawRatio * 100));
  return {
    wordCount: words.length,
    avgSentenceLength:
      sentences.length > 0 ? Math.round((words.length / sentences.length) * 10) / 10 : words.length,
    vocabularyDiversity: diversity,
  };
}

/**
 * Deterministically builds the user's Personal Writing Fingerprint
 * purely from measured text patterns across real submissions.
 */
export function buildWritingFingerprint(state: StoryVerseState): WritingFingerprint {
  const samples = collectRealWritingSamples(state);
  const combinedText = samples.map((s) => s.text).join('\n\n');
  const words = tokenizeWords(combinedText);
  const sentences = samples.flatMap((s) => splitSentences(s.text));

  const contentCounts = new Map<string, number>();
  const phraseCounts = new Map<string, number>();
  const openerCounts = new Map<string, number>();
  const modCounts = new Map<string, number>();
  const emoCounts = new Map<string, number>();
  const tagCounts = new Map<string, number>();

  let lyAdverbs = 0;
  let contentTotal = 0;
  let shortCount = 0;
  let medCount = 0;
  let longCount = 0;
  let physicalCueHits = 0;

  const sensoryCounts = { sight: 0, sound: 0, touch: 0, smell: 0, taste: 0 };
  const sightSet = new Set(SENSORY_LEXICON.sight);
  const soundSet = new Set(SENSORY_LEXICON.sound);
  const touchSet = new Set(SENSORY_LEXICON.touch);
  const smellSet = new Set(SENSORY_LEXICON.smell);
  const tasteSet = new Set(SENSORY_LEXICON.taste);
  const physicalSet = new Set(PHYSICAL_CUES);

  words.forEach((w, idx) => {
    if (w.length >= 3 && !STOP_WORDS.has(w)) {
      contentTotal++;
      contentCounts.set(w, (contentCounts.get(w) ?? 0) + 1);
    }
    if (BASIC_MODIFIERS.has(w) || (w.length >= 5 && w.endsWith('ly') && !['family', 'early', 'belly', 'daily', 'only'].includes(w))) {
      modCounts.set(w, (modCounts.get(w) ?? 0) + 1);
    }
    if (w.length >= 5 && w.endsWith('ly') && !['family', 'early', 'belly', 'daily', 'only'].includes(w)) {
      lyAdverbs++;
    }
    if (DIRECT_EMOTIONS.has(w)) {
      emoCounts.set(w, (emoCounts.get(w) ?? 0) + 1);
    }
    if (physicalSet.has(w)) {
      physicalCueHits++;
    }
    if (sightSet.has(w)) sensoryCounts.sight++;
    if (soundSet.has(w)) sensoryCounts.sound++;
    if (touchSet.has(w)) sensoryCounts.touch++;
    if (smellSet.has(w)) sensoryCounts.smell++;
    if (tasteSet.has(w)) sensoryCounts.taste++;

    // 2-word meaningful phrase counting
    if (idx < words.length - 1) {
      const next = words[idx + 1];
      if (w.length >= 3 && next.length >= 3 && !(STOP_WORDS.has(w) && STOP_WORDS.has(next))) {
        const phrase = `${w} ${next}`;
        phraseCounts.set(phrase, (phraseCounts.get(phrase) ?? 0) + 1);
      }
    }
  });

  // Sentence structure metrics
  let totalSentenceWords = 0;
  sentences.forEach((sent) => {
    const sw = tokenizeWords(sent);
    totalSentenceWords += sw.length;
    if (sw.length <= 9) shortCount++;
    else if (sw.length <= 19) medCount++;
    else longCount++;

    if (sw.length >= 2) {
      const opener = sw.slice(0, 2).join(' ');
      openerCounts.set(opener, (openerCounts.get(opener) ?? 0) + 1);
    }
  });

  // Dialogue metrics
  const quoteMatches = combinedText.match(/["“][^"”]{2,}["”]/g) ?? [];
  const totalDialogueWords = quoteMatches.reduce((sum, q) => sum + countWords(q), 0);
  ['said', 'asked', 'replied', 'whispered', 'murmured', 'shouted', 'answered'].forEach((tag) => {
    const re = new RegExp(`\\b${tag}\\b`, 'gi');
    const c = (combinedText.match(re) ?? []).length;
    if (c > 0) tagCounts.set(tag, c);
  });

  // Measured grammar heuristics + real evaluation grammar notes
  const grammarSignals: string[] = [];
  const dupWordMatch = combinedText.match(/\b([a-z]{2,})\s+\1\b/gi);
  if (dupWordMatch && dupWordMatch.length > 0) {
    grammarSignals.push(`Repeated adjacent word detected: “${dupWordMatch[0]}”`);
  }
  const lowercaseStartCount = sentences.filter((s) => /^[a-z]/.test(s)).length;
  if (lowercaseStartCount >= 2) {
    grammarSignals.push(`${lowercaseStartCount} sentences begin with lowercase letters`);
  }
  const collectedGrammarNotes: string[] = [];
  state.stories.forEach((s) =>
    s.chapters.forEach((c) => {
      const note = c.rewriteEvaluation?.grammarNotes || c.evaluation?.grammarNotes;
      if (note && note.trim().length > 12) collectedGrammarNotes.push(note.trim());
    })
  );
  state.mentorSessions.forEach((m) => {
    if (m.evaluation.grammarNotes?.trim().length > 12) {
      collectedGrammarNotes.push(m.evaluation.grammarNotes.trim());
    }
  });
  collectedGrammarNotes.slice(0, 3).forEach((note) => {
    grammarSignals.push(note.length > 130 ? `${note.slice(0, 127)}…` : note);
  });

  const totalSentCount = Math.max(1, sentences.length);
  const avgSentenceLength =
    sentences.length > 0 ? Math.round((totalSentenceWords / sentences.length) * 10) / 10 : 0;
  const vocabularyDiversity =
    contentTotal > 0 ? Math.min(100, Math.round((contentCounts.size / contentTotal) * 100)) : 0;
  const adverbDensityPct =
    words.length > 0 ? Math.round((lyAdverbs / words.length) * 1000) / 10 : 0;

  const repeatedWords = Array.from(contentCounts.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word, count]) => ({ word, count }));

  const repeatedPhrases = Array.from(phraseCounts.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([phrase, count]) => ({ phrase, count }));

  const commonOpeners = Array.from(openerCounts.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([opener, count]) => ({ opener, count }));

  const adjectiveAdverbHits = Array.from(modCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word, count]) => ({ word, count }));

  const directEmotionWords = Array.from(emoCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([word, count]) => ({ word, count }));

  const repeatedTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([tag, count]) => ({ tag, count }));

  const totalSensoryHits =
    sensoryCounts.sight +
    sensoryCounts.sound +
    sensoryCounts.touch +
    sensoryCounts.smell +
    sensoryCounts.taste;

  const descriptivePatternLabel =
    samples.length === 0
      ? 'Not enough writing yet'
      : totalSensoryHits === 0
        ? 'Sparse sensory cues so far — opportunity to ground scenes in sight, sound, and texture'
        : sensoryCounts.smell + sensoryCounts.taste === 0 && sensoryCounts.touch <= 1
          ? 'Leans mostly visual & auditory; tactile, scent, and taste details are rarely used'
          : 'Uses multi-sensory grounding across scenes';

  const totalDirectEmo = directEmotionWords.reduce((s, e) => s + e.count, 0);
  const emotionalPatternLabel =
    samples.length === 0
      ? 'Not enough writing yet'
      : totalDirectEmo > physicalCueHits && totalDirectEmo >= 2
        ? 'Tends to label emotions directly — practice pairing feelings with gesture or physical cues'
        : physicalCueHits >= 2
          ? 'Frequently expresses emotion through physical cues and subtext'
          : 'Subtle emotional expression — try amplifying inner reaction at turning points';

  const dialoguePatternLabel =
    samples.length === 0
      ? 'Not enough writing yet'
      : quoteMatches.length === 0
        ? 'No quoted dialogue recorded yet — try a short conversation scene'
        : quoteMatches.length <= 2
          ? 'Uses dialogue sparingly; expand spoken exchanges for subtext'
          : `Active dialogue writer (${quoteMatches.length} quoted lines recorded)`;

  // Choose adaptive scenario focus strictly from measured signals + skill scores
  let adaptiveFocus: WritingFingerprint['recommendedAdaptiveFocus'];
  if (samples.length === 0) {
    const weakest = (Object.keys(state.skills) as SkillKey[]).sort(
      (a, b) => state.skills[a] - state.skills[b]
    )[0];
    adaptiveFocus = {
      skill: weakest ?? 'descriptiveWriting',
      reason: 'Baseline focus based on your starting profile — write one chapter to personalize with real text signals.',
      exerciseType: 'Foundational scene crafting',
    };
  } else if (totalDirectEmo >= 2 && totalDirectEmo >= physicalCueHits) {
    adaptiveFocus = {
      skill: 'emotionalExpression',
      reason: `Direct emotion labels (${directEmotionWords.slice(0, 2).map((e) => `“${e.word}”`).join(', ')}) appeared more often than physical cues (${physicalCueHits}).`,
      exerciseType: 'Show-don’t-tell emotional scene',
    };
  } else if (totalSensoryHits < Math.max(2, samples.length)) {
    adaptiveFocus = {
      skill: 'descriptiveWriting',
      reason: `Measured ${totalSensoryHits} sensory cue(s) across ${samples.length} submission(s).`,
      exerciseType: 'Layered sensory immersion',
    };
  } else if (quoteMatches.length === 0 && samples.length >= 2) {
    adaptiveFocus = {
      skill: 'dialogueWriting',
      reason: `No quoted dialogue lines detected across your last ${samples.length} submissions.`,
      exerciseType: 'Subtext & conflict dialogue',
    };
  } else if (commonOpeners.length >= 2 || (avgSentenceLength > 0 && (avgSentenceLength < 7 || avgSentenceLength > 24))) {
    adaptiveFocus = {
      skill: 'sentenceConstruction',
      reason:
        commonOpeners.length >= 2
          ? `Repeated sentence starter “${commonOpeners[0].opener}” (${commonOpeners[0].count}x).`
          : `Average sentence length is ${avgSentenceLength} words — varying cadence adds rhythm.`,
      exerciseType: 'Sentence rhythm & transformation',
    };
  } else if (adverbDensityPct >= 4.0) {
    adaptiveFocus = {
      skill: 'vocabulary',
      reason: `-ly modifier density is ${adverbDensityPct}% — replacing modifiers with vivid verbs sharpens prose.`,
      exerciseType: 'Precision verb selection',
    };
  } else {
    const weakest = (Object.keys(state.skills) as SkillKey[]).sort(
      (a, b) => state.skills[a] - state.skills[b]
    )[0];
    adaptiveFocus = {
      skill: weakest ?? 'creativity',
      reason: `Balanced habits detected; stretching your lowest skill indicator (${weakest}).`,
      exerciseType: 'Genre-stretching creative scene',
    };
  }

  const fingerprintKey = simpleHash(
    `${samples.length}:${words.length}:${samples[samples.length - 1]?.id ?? 'empty'}:${samples[samples.length - 1]?.text.slice(0, 60) ?? ''}`
  );

  const promptSummary =
    samples.length === 0
      ? 'No prior submissions yet (baseline learner).'
      : [
          `Submissions analyzed: ${samples.length}, words: ${words.length}, avg sentence length: ${avgSentenceLength} words, vocabulary diversity: ${vocabularyDiversity}%.`,
          repeatedWords.length
            ? `Repeated content words: ${repeatedWords.slice(0, 5).map((r) => `${r.word}(${r.count})`).join(', ')}.`
            : '',
          commonOpeners.length
            ? `Frequent sentence openers: ${commonOpeners.slice(0, 3).map((o) => `"${o.opener}"(${o.count})`).join(', ')}.`
            : '',
          `Modifier (-ly) density: ${adverbDensityPct}%.`,
          `Descriptive pattern: ${descriptivePatternLabel}.`,
          `Emotional pattern: ${emotionalPatternLabel}.`,
          `Dialogue pattern: ${dialoguePatternLabel}.`,
        ]
          .filter(Boolean)
          .join(' ');

  return {
    fingerprintKey,
    submissionCount: samples.length,
    totalWords: words.length,
    totalSentences: sentences.length,
    avgSentenceLength,
    shortSentencePct: Math.round((shortCount / totalSentCount) * 100),
    mediumSentencePct: Math.round((medCount / totalSentCount) * 100),
    longSentencePct: Math.round((longCount / totalSentCount) * 100),
    vocabularyDiversity,
    uniqueContentWords: contentCounts.size,
    repeatedWords,
    repeatedPhrases,
    commonOpeners,
    adjectiveAdverbHits,
    adverbDensityPct,
    descriptiveSignals: {
      ...sensoryCounts,
      totalHits: totalSensoryHits,
      patternLabel: descriptivePatternLabel,
    },
    emotionalSignals: {
      directEmotionWords,
      physicalCueHits,
      patternLabel: emotionalPatternLabel,
    },
    grammarSignals,
    dialogueSignals: {
      quotedLines: quoteMatches.length,
      avgDialogueLength:
        quoteMatches.length > 0 ? Math.round(totalDialogueWords / quoteMatches.length) : 0,
      repeatedTags,
      patternLabel: dialoguePatternLabel,
    },
    recommendedAdaptiveFocus: adaptiveFocus,
    promptSummary,
  };
}

/**
 * Analyzes real vocabulary usage across all saved stories and writing samples.
 */
export function buildVocabularyIntelligence(state: StoryVerseState): VocabularyIntelligenceSummary {
  const samples = collectRealWritingSamples(state);
  const allWords = tokenizeWords(samples.map((s) => s.text).join(' '));
  const freq = new Map<string, number>();
  allWords.forEach((w) => {
    if (w.length >= 4 && !STOP_WORDS.has(w)) {
      freq.set(w, (freq.get(w) ?? 0) + 1);
    }
  });

  const frequentlyUsed = Array.from(freq.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word, count]) => ({ word, count }));

  // Check which Vocabulary Lab words have actually appeared in story chapters
  const appliedInStories: Array<{ word: string; storyTitle: string; count: number }> = [];
  const usedLabWordIds = new Set<string>();

  state.vocab.forEach((v) => {
    const target = v.word.toLowerCase();
    const re = new RegExp(`\\b${target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'gi');
    state.stories.forEach((story) => {
      const storyText = story.chapters
        .map((c) => (c.acceptedVersion === 'improved' && c.improvedWriting ? c.improvedWriting : c.originalWriting))
        .join(' ');
      const matches = storyText.match(re);
      if (matches && matches.length > 0) {
        usedLabWordIds.add(v.id);
        appliedInStories.push({ word: v.word, storyTitle: story.title, count: matches.length });
      }
    });
  });

  const rarelyUsedSaved = state.vocab
    .filter((v) => v.saved && !usedLabWordIds.has(v.id))
    .map((v) => v.word);

  const recentlyLearned = state.vocab
    .filter((v) => v.mastered || v.id.startsWith('vocab-1') || Number(v.id.split('-')[1]) > 1000)
    .slice(0, 8)
    .map((v) => ({ word: v.word, category: v.category, mastered: v.mastered }));

  // Collect real flagged usage notes from saved AI evaluations (never invented)
  const flaggedUsage: Array<{ wordOrPhrase: string; sourceTitle: string; note: string }> = [];
  state.stories.forEach((story) =>
    story.chapters.forEach((ch) => {
      const ev = ch.rewriteEvaluation ?? ch.evaluation;
      if (ev?.weakExpressions?.length) {
        ev.weakExpressions.slice(0, 2).forEach((phrase) => {
          flaggedUsage.push({
            wordOrPhrase: phrase,
            sourceTitle: `${story.title} · Ch. ${ch.number}`,
            note: 'Flagged as flat, repetitive, or imprecise in chapter feedback.',
          });
        });
      }
    })
  );
  state.mentorSessions.forEach((m) => {
    m.evaluation.weakExpressions?.slice(0, 2).forEach((phrase) => {
      flaggedUsage.push({
        wordOrPhrase: phrase,
        sourceTitle: `Mentor: ${m.title}`,
        note: 'Suggested for stronger, more specific phrasing in mentor feedback.',
      });
    });
  });

  const fp = buildWritingFingerprint(state);
  let recommendedFocusCategory: VocabWord['category'] = 'Descriptive';
  let recommendedReason = 'Expands visual and tactile imagery in your scenes.';

  if (fp.recommendedAdaptiveFocus.skill === 'emotionalExpression') {
    recommendedFocusCategory = 'Emotional';
    recommendedReason =
      'Your recent writing leans on basic emotion labels; nuanced emotional words help deepen subtext.';
  } else if (fp.recommendedAdaptiveFocus.skill === 'dialogueWriting') {
    recommendedFocusCategory = 'Contextual';
    recommendedReason =
      'Strengthens tone, pacing, and cadence when characters speak.';
  } else if (fp.adverbDensityPct >= 3.5) {
    recommendedFocusCategory = 'Metaphors & Similes';
    recommendedReason =
      'Figurative expressions help replace stacked adjectives and -ly adverbs.';
  }

  return {
    frequentlyUsed,
    rarelyUsedSaved,
    recentlyLearned,
    appliedInStories,
    flaggedUsage: flaggedUsage.slice(0, 8),
    recommendedFocusCategory,
    recommendedReason,
  };
}

/**
 * Computes objective measured statistics for the Monthly Creative Assessment.
 */
export function buildMonthlyMeasuredStats(state: StoryVerseState): MonthlyMeasuredStats {
  const fp = buildWritingFingerprint(state);
  return {
    submissionsAnalyzed: fp.submissionCount,
    totalWordsAnalyzed: fp.totalWords,
    avgSentenceLength: fp.avgSentenceLength,
    vocabularyDiversity: fp.vocabularyDiversity,
    adverbDensityPct: fp.adverbDensityPct,
    sensoryHits: fp.descriptiveSignals.totalHits,
    dialogueLines: fp.dialogueSignals.quotedLines,
    storiesCompleted: state.stories.filter((s) => s.status === 'completed').length,
    comparisonsSaved: state.comparisons.length,
    vocabMastered: state.vocab.filter((v) => v.mastered).length,
  };
}
