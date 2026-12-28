import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  GitCompare,
  Info,
  Loader2,
  MessageSquareQuote,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  AppSection,
  EvolutionComparison,
  StoryVerseState,
} from '../types/storyverse';
import { SKILL_LABELS } from '../data/seedData';
import {
  buildWritingFingerprint,
  collectRealWritingSamples,
  measureTextStats,
} from '../utils/writingIntelligence';
import { compareWritingSamples } from '../services/api';

interface AdaptiveIntelligenceViewProps {
  state: StoryVerseState;
  onSaveComparison: (comparison: EvolutionComparison) => void;
  onNavigate?: (section: AppSection) => void;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Undated';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function AdaptiveIntelligenceView({
  state,
  onSaveComparison,
  onNavigate,
}: AdaptiveIntelligenceViewProps) {
  const fingerprint = useMemo(() => buildWritingFingerprint(state), [state]);
  const samples = useMemo(() => collectRealWritingSamples(state), [state]);
  const savedComparisons = state.evolutionComparisons ?? [];

  const [earlierId, setEarlierId] = useState<string>(samples[0]?.id ?? '');
  const [laterId, setLaterId] = useState<string>(
    samples.length > 1 ? samples[samples.length - 1].id : ''
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeEarlier = samples.find((s) => s.id === earlierId) ?? samples[0];
  const activeLater =
    samples.find((s) => s.id === laterId) ??
    (samples.length > 1 ? samples[samples.length - 1] : undefined);

  const handleCompare = async () => {
    if (!activeEarlier || !activeLater) {
      setError('Select two writing samples to compare.');
      return;
    }
    if (activeEarlier.id === activeLater.id) {
      setError('Pick two different writing samples to compare growth over time.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const result = await compareWritingSamples({
        earlierTitle: activeEarlier.title,
        earlierDate: formatDate(activeEarlier.date),
        earlierText: activeEarlier.text,
        laterTitle: activeLater.title,
        laterDate: formatDate(activeLater.date),
        laterText: activeLater.text,
      });

      const statsBefore = measureTextStats(activeEarlier.text);
      const statsAfter = measureTextStats(activeLater.text);

      const comparison: EvolutionComparison = {
        id: `evo-${Date.now()}`,
        earlierSampleId: activeEarlier.id,
        earlierTitle: activeEarlier.title,
        earlierDate: activeEarlier.date,
        laterSampleId: activeLater.id,
        laterTitle: activeLater.title,
        laterDate: activeLater.date,
        ...result,
        measuredDelta: {
          wordCountDelta: statsAfter.wordCount - statsBefore.wordCount,
          avgSentenceLengthBefore: statsBefore.avgSentenceLength,
          avgSentenceLengthAfter: statsAfter.avgSentenceLength,
          diversityBefore: statsBefore.vocabularyDiversity,
          diversityAfter: statsAfter.vocabularyDiversity,
        },
        createdAt: new Date().toISOString(),
      };
      onSaveComparison(comparison);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to compare those samples.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 sv-fade-in">
      {/* Transparency Header */}
      <div className="rounded-xl bg-[#F4EFFB] px-4 py-3 flex items-start gap-2.5 text-xs leading-relaxed text-[#4E4068]">
        <Info className="w-4 h-4 text-[#734FA8] shrink-0 mt-0.5" />
        <span>
          <strong>Personal Writing Fingerprint</strong> analyzes only measured text patterns from
          your real submissions (never personality traits or intelligence). Values update locally as
          you write—no unnecessary AI calls.
        </span>
      </div>

      {/* Empty baseline state */}
      {fingerprint.submissionCount === 0 ? (
        <section className="rounded-2xl border border-[#E9E2F2] bg-white p-8 text-center space-y-3">
          <Sparkles className="w-8 h-8 mx-auto text-[#B59FD6]" />
          <h2 className="font-display text-2xl font-medium text-[#2A2338]">
            Your Writing Fingerprint Is Waiting
          </h2>
          <p className="text-sm text-[#655B78] max-w-md mx-auto leading-relaxed">
            Submit one chapter in Daily Story Journey, a draft in Writing Studio, or a passage in
            AI Writing Mentor. StoryVerse will measure sentence rhythm, vocabulary diversity,
            sensory cues, and dialogue habits from your real prose.
          </p>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('journey')}
              className="mt-2 inline-flex items-center gap-2 rounded-xl bg-[#734FA8] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#5F3F90] cursor-pointer"
            >
              Start Daily Story Journey
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </section>
      ) : (
        <>
          {/* Measured Statistics Strip */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl sm:text-2xl font-medium text-[#2A2338]">
                Personal Writing Fingerprint
              </h2>
              <span className="text-xs text-[#655B78] tabular-nums">
                Measured from {fingerprint.submissionCount} submission
                {fingerprint.submissionCount === 1 ? '' : 's'} · {fingerprint.totalWords} words
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-[#E9E2F2] bg-white p-4">
                <div className="text-[11px] uppercase tracking-wider text-[#655B78]">
                  Avg. Sentence Length
                </div>
                <div className="mt-1.5 font-display text-2xl font-semibold text-[#2A2338] tabular-nums">
                  {fingerprint.avgSentenceLength}
                  <span className="text-xs font-sans font-normal text-[#655B78] ml-1">words</span>
                </div>
                <div className="mt-1 text-[11px] text-[#746988]">
                  {fingerprint.totalSentences} measured sentences
                </div>
              </div>

              <div className="rounded-2xl border border-[#E9E2F2] bg-white p-4">
                <div className="text-[11px] uppercase tracking-wider text-[#655B78]">
                  Vocabulary Diversity
                </div>
                <div className="mt-1.5 font-display text-2xl font-semibold text-[#2A2338] tabular-nums">
                  {fingerprint.vocabularyDiversity}%
                </div>
                <div className="mt-1 text-[11px] text-[#746988] tabular-nums">
                  {fingerprint.uniqueContentWords} unique content words
                </div>
              </div>

              <div className="rounded-2xl border border-[#E9E2F2] bg-white p-4">
                <div className="text-[11px] uppercase tracking-wider text-[#655B78]">
                  -ly Adverb Density
                </div>
                <div className="mt-1.5 font-display text-2xl font-semibold text-[#2A2338] tabular-nums">
                  {fingerprint.adverbDensityPct}%
                </div>
                <div className="mt-1 text-[11px] text-[#746988]">
                  Lower often yields crisper verbs
                </div>
              </div>

              <div className="rounded-2xl border border-[#E9E2F2] bg-white p-4">
                <div className="text-[11px] uppercase tracking-wider text-[#655B78]">
                  Dialogue Lines
                </div>
                <div className="mt-1.5 font-display text-2xl font-semibold text-[#2A2338] tabular-nums">
                  {fingerprint.dialogueSignals.quotedLines}
                </div>
                <div className="mt-1 text-[11px] text-[#746988]">
                  {fingerprint.dialogueSignals.avgDialogueLength > 0
                    ? `Avg. ${fingerprint.dialogueSignals.avgDialogueLength} words/line`
                    : 'No quoted speech yet'}
                </div>
              </div>
            </div>
          </section>

          {/* Adaptive Next-Focus Signal */}
          <section className="rounded-2xl border border-[#D8CBEB] bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[#734FA8]">
                Adaptive Scenario Signal · Targets{' '}
                {SKILL_LABELS[fingerprint.recommendedAdaptiveFocus.skill]}
              </div>
              <div className="font-display text-lg font-medium text-[#2A2338]">
                Recommended Next Exercise: {fingerprint.recommendedAdaptiveFocus.exerciseType}
              </div>
              <p className="text-sm text-[#5D5371]">
                {fingerprint.recommendedAdaptiveFocus.reason}
              </p>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('journey')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#734FA8] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#5F3F90] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Daily Story Journey
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </section>

          {/* Detailed Measured Pattern Cards */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Sentence Length Rhythm */}
            <div className="rounded-2xl border border-[#E9E2F2] bg-white p-5 space-y-3">
              <h3 className="font-display text-base font-medium text-[#2A2338]">
                Sentence Length Distribution
              </h3>
              <div className="h-3 rounded-full overflow-hidden flex bg-[#F3EFF9]">
                <div
                  className="bg-[#56739C] transition-all"
                  style={{ width: `${fingerprint.shortSentencePct}%` }}
                  title={`Short (1-9 words): ${fingerprint.shortSentencePct}%`}
                />
                <div
                  className="bg-[#734FA8] transition-all"
                  style={{ width: `${fingerprint.mediumSentencePct}%` }}
                  title={`Medium (10-19 words): ${fingerprint.mediumSentencePct}%`}
                />
                <div
                  className="bg-[#B85D87] transition-all"
                  style={{ width: `${fingerprint.longSentencePct}%` }}
                  title={`Long (20+ words): ${fingerprint.longSentencePct}%`}
                />
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#655B78] tabular-nums">
                <span>Short (≤9w): {fingerprint.shortSentencePct}%</span>
                <span>Medium (10–19w): {fingerprint.mediumSentencePct}%</span>
                <span>Long (20+w): {fingerprint.longSentencePct}%</span>
              </div>
              {fingerprint.commonOpeners.length > 0 && (
                <div className="pt-2 border-t border-[#F0EAF7] text-xs text-[#463C5A]">
                  <span className="font-medium text-[#2A2338]">Repeated openers: </span>
                  {fingerprint.commonOpeners
                    .map((o) => `“${o.opener}” (${o.count}×)`)
                    .join(' · ')}
                </div>
              )}
            </div>

            {/* Descriptive & Sensory Patterns */}
            <div className="rounded-2xl border border-[#E9E2F2] bg-white p-5 space-y-3">
              <h3 className="font-display text-base font-medium text-[#2A2338]">
                Descriptive Writing Patterns
              </h3>
              <p className="text-xs text-[#5D5371]">{fingerprint.descriptiveSignals.patternLabel}</p>
              <div className="grid grid-cols-5 gap-2 text-center pt-1">
                {(
                  [
                    ['Sight', fingerprint.descriptiveSignals.sight],
                    ['Sound', fingerprint.descriptiveSignals.sound],
                    ['Touch', fingerprint.descriptiveSignals.touch],
                    ['Smell', fingerprint.descriptiveSignals.smell],
                    ['Taste', fingerprint.descriptiveSignals.taste],
                  ] as const
                ).map(([label, count]) => (
                  <div
                    key={label}
                    className="rounded-xl bg-[#FAF8FC] border border-[#EFE9F7] py-2 px-1"
                  >
                    <div className="font-display text-lg font-medium text-[#2A2338] tabular-nums">
                      {count}
                    </div>
                    <div className="text-[11px] text-[#655B78]">{label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Emotional Expression Patterns */}
            <div className="rounded-2xl border border-[#E9E2F2] bg-white p-5 space-y-2.5">
              <h3 className="font-display text-base font-medium text-[#2A2338]">
                Emotional Expression Patterns
              </h3>
              <p className="text-xs text-[#5D5371]">{fingerprint.emotionalSignals.patternLabel}</p>
              <div className="text-xs text-[#463C5A] pt-1 space-y-1">
                <div>
                  <span className="font-medium text-[#2A2338]">Physical/show cues:</span>{' '}
                  <span className="tabular-nums">{fingerprint.emotionalSignals.physicalCueHits}</span>
                </div>
                <div>
                  <span className="font-medium text-[#2A2338]">Direct emotion labels:</span>{' '}
                  {fingerprint.emotionalSignals.directEmotionWords.length > 0
                    ? fingerprint.emotionalSignals.directEmotionWords
                        .map((e) => `${e.word} (${e.count}×)`)
                        .join(' · ')
                    : 'None detected'}
                </div>
              </div>
            </div>

            {/* Dialogue Habits */}
            <div className="rounded-2xl border border-[#E9E2F2] bg-white p-5 space-y-2.5">
              <h3 className="font-display text-base font-medium text-[#2A2338] flex items-center gap-1.5">
                <MessageSquareQuote className="w-4 h-4 text-[#734FA8]" />
                Dialogue-Writing Habits
              </h3>
              <p className="text-xs text-[#5D5371]">{fingerprint.dialogueSignals.patternLabel}</p>
              {fingerprint.dialogueSignals.repeatedTags.length > 0 && (
                <div className="text-xs text-[#463C5A] pt-1">
                  <span className="font-medium text-[#2A2338]">Dialogue tags used: </span>
                  {fingerprint.dialogueSignals.repeatedTags
                    .map((t) => `${t.tag} (${t.count}×)`)
                    .join(' · ')}
                </div>
              )}
            </div>

            {/* Repeated Words & Phrases */}
            <div className="rounded-2xl border border-[#E9E2F2] bg-white p-5 space-y-2.5">
              <h3 className="font-display text-base font-medium text-[#2A2338]">
                Repeated Words &amp; Phrases
              </h3>
              <div className="text-xs text-[#463C5A] space-y-1.5">
                <div>
                  <span className="font-medium text-[#2A2338]">Frequent words: </span>
                  {fingerprint.repeatedWords.length > 0
                    ? fingerprint.repeatedWords
                        .slice(0, 8)
                        .map((w) => `${w.word} (${w.count}×)`)
                        .join(' · ')
                    : 'No noticeable word repetition yet.'}
                </div>
                {fingerprint.repeatedPhrases.length > 0 && (
                  <div>
                    <span className="font-medium text-[#2A2338]">Repeated phrases: </span>
                    {fingerprint.repeatedPhrases
                      .map((p) => `“${p.phrase}” (${p.count}×)`)
                      .join(' · ')}
                  </div>
                )}
                {fingerprint.adjectiveAdverbHits.length > 0 && (
                  <div>
                    <span className="font-medium text-[#2A2338]">Basic adjectives/adverbs: </span>
                    {fingerprint.adjectiveAdverbHits
                      .slice(0, 6)
                      .map((m) => `${m.word} (${m.count}×)`)
                      .join(' · ')}
                  </div>
                )}
              </div>
            </div>

            {/* Common Grammar Signals */}
            <div className="rounded-2xl border border-[#E9E2F2] bg-white p-5 space-y-2.5">
              <h3 className="font-display text-base font-medium text-[#2A2338]">
                Common Grammar Notes
              </h3>
              {fingerprint.grammarSignals.length > 0 ? (
                <ul className="space-y-1.5 text-xs text-[#463C5A] leading-relaxed">
                  {fingerprint.grammarSignals.map((g, idx) => (
                    <li key={idx}>• {g}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#655B78]">
                  No recurring grammar issues flagged yet. Patterns from your AI evaluations will
                  accumulate here over time.
                </p>
              )}
            </div>
          </section>
        </>
      )}

      {/* Writing Evolution Timeline */}
      <section className="space-y-4 pt-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-medium text-[#2A2338] flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#734FA8]" />
              Writing Evolution Timeline
            </h2>
            <p className="text-sm text-[#5D5371] mt-0.5">
              Select any two real writing samples from different dates to inspect exact sentences,
              measured shifts, and techniques learned.
            </p>
          </div>
        </div>

        {samples.length < 2 ? (
          <div className="rounded-2xl border border-[#E9E2F2] bg-[#FAF8FC] p-6 text-sm text-[#655B78]">
            You currently have {samples.length} real writing sample
            {samples.length === 1 ? '' : 's'}. Write at least two chapters, drafts, or mentor
            passages to compare your writing evolution side by side.
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E9E2F2] bg-white p-5 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="space-y-1.5 text-xs font-medium text-[#655B78]">
                <span>Earlier Writing Sample</span>
                <select
                  value={activeEarlier?.id ?? ''}
                  onChange={(e) => setEarlierId(e.target.value)}
                  className="w-full rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] px-3.5 py-2.5 text-sm font-normal text-[#2A2338] focus:outline-none focus:border-[#734FA8]"
                >
                  {samples.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatDate(s.date)} — {s.title} ({s.wordCount}w)
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5 text-xs font-medium text-[#655B78]">
                <span>Later Writing Sample</span>
                <select
                  value={activeLater?.id ?? ''}
                  onChange={(e) => setLaterId(e.target.value)}
                  className="w-full rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] px-3.5 py-2.5 text-sm font-normal text-[#2A2338] focus:outline-none focus:border-[#734FA8]"
                >
                  {samples.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatDate(s.date)} — {s.title} ({s.wordCount}w)
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {error && (
              <div className="rounded-xl border border-[#E7C2CF] bg-[#FDF3F6] p-3.5 flex items-start gap-2 text-xs text-[#84304E]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleCompare}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#734FA8] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#5F3F90] disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <GitCompare className="w-4 h-4" />
              )}
              <span>Compare Selected Samples</span>
            </button>
          </div>
        )}

        {/* Saved Evolution Timeline Cards */}
        {savedComparisons.length > 0 && (
          <div className="space-y-4">
            {savedComparisons.map((cmp) => (
              <article
                key={cmp.id}
                className="rounded-2xl border border-[#E9E2F2] bg-white p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[#F0EAF7]">
                  <div className="text-xs font-medium text-[#734FA8]">
                    {cmp.earlierTitle} ({formatDate(cmp.earlierDate)}) → {cmp.laterTitle} (
                    {formatDate(cmp.laterDate)})
                  </div>
                  <div className="text-xs text-[#655B78] tabular-nums">
                    Vocab diversity: {cmp.measuredDelta.diversityBefore}% →{' '}
                    {cmp.measuredDelta.diversityAfter}% · Avg sentence:{' '}
                    {cmp.measuredDelta.avgSentenceLengthBefore}w →{' '}
                    {cmp.measuredDelta.avgSentenceLengthAfter}w
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl bg-[#FAF8FC] border border-[#E9E2F2] p-4 space-y-1.5">
                    <div className="text-[11px] uppercase tracking-wider text-[#655B78] font-medium">
                      Original Sentence
                    </div>
                    <p className="font-display text-sm sm:text-base italic text-[#463C5A]">
                      “{cmp.originalSentence}”
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F3EFF9] border border-[#D8CBEB] p-4 space-y-1.5">
                    <div className="text-[11px] uppercase tracking-wider text-[#5A3A8A] font-medium">
                      Later Improved Sentence
                    </div>
                    <p className="font-display text-sm sm:text-base text-[#2A2338]">
                      “{cmp.improvedSentence}”
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs leading-relaxed">
                  <div className="rounded-xl bg-[#FAF8FC] p-3.5">
                    <div className="font-semibold text-[#2A2338] mb-1">What Changed</div>
                    <p className="text-[#463C5A]">{cmp.whatChanged}</p>
                  </div>
                  <div className="rounded-xl bg-[#FAF8FC] p-3.5">
                    <div className="font-semibold text-[#2A2338] mb-1">Why More Effective</div>
                    <p className="text-[#463C5A]">{cmp.whyMoreEffective}</p>
                  </div>
                  <div className="rounded-xl bg-[#FAF8FC] p-3.5">
                    <div className="font-semibold text-[#734FA8] mb-1">Technique Learned</div>
                    <p className="text-[#463C5A]">{cmp.techniqueLearned}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
