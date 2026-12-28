import { useMemo, useState } from 'react';
import { AlertCircle, CalendarRange, Info, Loader2, Sparkles } from 'lucide-react';
import { MonthlyAssessment, StoryVerseState } from '../types/storyverse';
import {
  buildMonthlyMeasuredStats,
  collectRealWritingSamples,
} from '../utils/writingIntelligence';
import { evaluateMonthlyAssessment } from '../services/api';

interface MonthlyAssessmentViewProps {
  state: StoryVerseState;
  onSaveAssessment: (assessment: MonthlyAssessment) => void;
}

export function MonthlyAssessmentView({ state, onSaveAssessment }: MonthlyAssessmentViewProps) {
  const assessments = state.monthlyAssessments ?? [];
  const measured = useMemo(() => buildMonthlyMeasuredStats(state), [state]);
  const samples = useMemo(() => collectRealWritingSamples(state), [state]);

  const [selectedId, setSelectedId] = useState<string>(assessments[0]?.id ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeAssessment =
    assessments.find((a) => a.id === selectedId) ?? assessments[0] ?? null;

  const currentMonthLabel = new Date().toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const handleRunAssessment = async () => {
    if (samples.length === 0) {
      setError(
        'Write at least one story chapter, draft, or mentor passage before running a monthly assessment.'
      );
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const previous = assessments[0];
      const result = await evaluateMonthlyAssessment({
        monthLabel: currentMonthLabel,
        measuredStats: measured,
        skills: state.skills,
        writingSamples: samples.slice(-8).map((s) => ({
          title: s.title,
          date: s.date,
          text: s.text,
        })),
        previousSummary: previous?.result.summary,
      });
      const entry: MonthlyAssessment = {
        id: `monthly-${Date.now()}`,
        monthLabel: currentMonthLabel,
        createdAt: new Date().toISOString(),
        measuredStats: measured,
        result,
      };
      onSaveAssessment(entry);
      setSelectedId(entry.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate monthly assessment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 sv-fade-in">
      <div className="rounded-xl bg-[#F4EFFB] px-4 py-3 flex items-start gap-2.5 text-xs leading-relaxed text-[#4E4068]">
        <Info className="w-4 h-4 text-[#734FA8] shrink-0 mt-0.5" />
        <span>
          Monthly assessments separate <strong>objective measured writing statistics</strong> (exact
          word counts, sentence length, diversity, sensory/dialogue counts) from{' '}
          <strong>subjective AI craft evaluations</strong> backed by verbatim excerpts from your
          actual writing.
        </span>
      </div>

      {/* Current Month Snapshot + Trigger */}
      <section className="rounded-2xl border border-[#E9E2F2] bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#734FA8] inline-flex items-center gap-1.5">
              <CalendarRange className="w-3.5 h-3.5" />
              Monthly Creative Assessment · {currentMonthLabel}
            </div>
            <h2 className="font-display text-2xl font-medium text-[#2A2338]">
              Evaluate All 9 Writing Dimensions
            </h2>
            <p className="text-sm text-[#5D5371]">
              Draws directly from {samples.length} real writing sample
              {samples.length === 1 ? '' : 's'} currently stored in StoryVerse.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunAssessment}
            disabled={loading || samples.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-[#734FA8] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#5F3F90] disabled:opacity-55 cursor-pointer whitespace-nowrap"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>Run Monthly Assessment</span>
          </button>
        </div>

        {/* Measured Stats Strip */}
        <div>
          <div className="text-[11px] uppercase tracking-wider text-[#655B78] font-medium mb-2.5">
            Objective Measured Statistics (Local Text Analysis)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
            {[
              ['Submissions', measured.submissionsAnalyzed],
              ['Total Words', measured.totalWordsAnalyzed.toLocaleString()],
              ['Avg Sentence', `${measured.avgSentenceLength}w`],
              ['Vocab Diversity', `${measured.vocabularyDiversity}%`],
              ['Dialogue Lines', measured.dialogueLines],
            ].map(([label, value]) => (
              <div
                key={String(label)}
                className="rounded-xl bg-[#FAF8FC] border border-[#EFE9F7] px-3.5 py-2.5"
              >
                <div className="text-[#655B78]">{label}</div>
                <div className="font-display text-lg font-medium text-[#2A2338] tabular-nums mt-0.5">
                  {value}
                </div>
              </div>
            ))}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-[#E7C2CF] bg-[#FDF3F6] p-3.5 flex items-start gap-2 text-xs text-[#84304E]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* Saved Monthly Assessment Selector */}
      {assessments.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {assessments.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setSelectedId(a.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                activeAssessment?.id === a.id
                  ? 'bg-[#734FA8] text-white'
                  : 'bg-white border border-[#E9E2F2] text-[#524866] hover:bg-[#F4EFFB]'
              }`}
            >
              {a.monthLabel} ({new Date(a.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})
            </button>
          ))}
        </div>
      )}

      {/* Active Assessment Display */}
      {activeAssessment && (
        <article className="space-y-6">
          <div className="rounded-2xl border border-[#E9E2F2] bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[#F0EAF7]">
              <h3 className="font-display text-xl font-medium text-[#2A2338]">
                {activeAssessment.monthLabel} — Subjective AI Assessment
              </h3>
              <span className="text-xs text-[#655B78]">
                {new Date(activeAssessment.createdAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </span>
            </div>

            <p className="text-sm text-[#2A2338] leading-relaxed">
              {activeAssessment.result.summary}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div className="rounded-xl bg-[#FAF8FC] border border-[#EFE9F7] p-4 space-y-1">
                <div className="text-[11px] uppercase tracking-wider text-[#655B78] font-medium">
                  Comparison with Earlier Assessment
                </div>
                <p className="text-xs sm:text-sm text-[#463C5A] leading-relaxed">
                  {activeAssessment.result.comparisonWithPrevious}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF8FC] border border-[#EFE9F7] p-4 space-y-1">
                <div className="text-[11px] uppercase tracking-wider text-[#655B78] font-medium">
                  Measured Stats vs. AI Assessment
                </div>
                <p className="text-xs sm:text-sm text-[#463C5A] leading-relaxed">
                  {activeAssessment.result.measuredVsSubjectiveNote}
                </p>
              </div>
            </div>
          </div>

          {/* All 9 Dimensions */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {activeAssessment.result.dimensionNotes.map((item, idx) => (
              <div
                key={`${item.dimension}-${idx}`}
                className="rounded-2xl border border-[#E9E2F2] bg-white p-5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="font-medium text-sm text-[#2A2338]">{item.dimension}</h4>
                    <span className="font-mono text-xs text-[#734FA8] tabular-nums">
                      ~{item.scoreIndicator}
                    </span>
                  </div>
                  <p className="text-xs text-[#463C5A] leading-relaxed">{item.observation}</p>
                </div>
                <div className="pt-2.5 border-t border-[#F0EAF7]">
                  <div className="text-[10px] uppercase tracking-wider text-[#655B78] mb-1">
                    Excerpt Evidence
                  </div>
                  <p className="font-display text-xs italic text-[#2A2338] leading-relaxed">
                    “{item.evidenceExcerpt}”
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Next Month Focus */}
          {activeAssessment.result.nextMonthFocus.length > 0 && (
            <div className="rounded-2xl border border-[#D8CBEB] bg-[#F4EFFB] p-6 space-y-2.5">
              <div className="text-xs font-semibold text-[#5A3A8A]">Focus Plan for Next Month</div>
              <ul className="space-y-1.5 text-sm text-[#2A2338]">
                {activeAssessment.result.nextMonthFocus.map((goal, idx) => (
                  <li key={idx}>
                    {idx + 1}. {goal}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>
      )}
    </div>
  );
}
