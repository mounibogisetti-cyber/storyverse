import { BookOpen, Compass, Feather, Loader2, RefreshCw, Sparkles, Target } from 'lucide-react';
import { CachedSmartRecommendation } from '../types/storyverse';

interface SmartRecommendationCardProps {
  cached?: CachedSmartRecommendation;
  loading?: boolean;
  error?: string | null;
  compact?: boolean;
  onRefresh?: () => void;
  onOpenVocabulary?: () => void;
}

export function SmartRecommendationCard({
  cached,
  loading = false,
  error = null,
  compact = false,
  onRefresh,
  onOpenVocabulary,
}: SmartRecommendationCardProps) {
  if (loading) {
    return (
      <div className="rounded-2xl border border-[#E9E2F2] bg-white p-5 flex items-center gap-3 text-sm text-[#655B78]">
        <Loader2 className="w-4 h-4 animate-spin text-[#734FA8]" />
        <span>Analyzing your writing fingerprint for tailored next steps…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-[#E7C2CF] bg-[#FDF3F6] p-4 flex items-center justify-between gap-3 text-xs text-[#84304E]">
        <span>{error}</span>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className="font-medium underline cursor-pointer shrink-0"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  if (!cached) return null;

  const rec = cached.recommendation;

  return (
    <section className="rounded-2xl border border-[#E2D6F2] bg-[#FAF8FC] p-5 sm:p-6 space-y-4 sv-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-xs font-medium text-[#734FA8] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Smart Writing Recommendation
          </div>
          <h3 className="font-display text-lg font-medium text-[#2A2338]">
            Tailored from “{cached.sourceTitle}”
          </h3>
        </div>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1 text-xs text-[#655B78] hover:text-[#2A2338] px-2.5 py-1.5 rounded-lg border border-[#E2D9EE] bg-white cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            Refresh
          </button>
        )}
      </div>

      <div className={`grid grid-cols-1 ${compact ? 'md:grid-cols-2' : 'md:grid-cols-3'} gap-3.5`}>
        <div className="rounded-xl bg-white border border-[#E9E2F2] p-4 space-y-1">
          <div className="text-[11px] uppercase tracking-wider text-[#2E6B4F] font-medium flex items-center gap-1">
            <Feather className="w-3 h-3" />
            Strength to Keep Building
          </div>
          <p className="text-xs sm:text-sm text-[#2A2338] leading-relaxed">
            {rec.strengthToDevelop}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-[#E9E2F2] p-4 space-y-1">
          <div className="text-[11px] uppercase tracking-wider text-[#9E466E] font-medium flex items-center gap-1">
            <Target className="w-3 h-3" />
            Focus Area
          </div>
          <p className="text-xs sm:text-sm text-[#2A2338] leading-relaxed">
            {rec.weaknessToWorkOn}
          </p>
        </div>

        <div
          className={`rounded-xl bg-white border border-[#E9E2F2] p-4 space-y-1 ${
            compact ? 'md:col-span-2' : ''
          }`}
        >
          <div className="text-[11px] uppercase tracking-wider text-[#734FA8] font-medium flex items-center gap-1">
            <Compass className="w-3 h-3" />
            New Technique · {rec.newTechnique.name}
          </div>
          <p className="text-xs sm:text-sm text-[#2A2338] leading-relaxed">
            {rec.newTechnique.explanation}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="rounded-xl bg-white border border-[#E9E2F2] p-4 space-y-1.5">
          <div className="text-[11px] uppercase tracking-wider text-[#56739C] font-medium">
            3-Minute Practice Exercise
          </div>
          <p className="text-xs sm:text-sm text-[#2A2338] leading-relaxed">
            {rec.practiceExercise}
          </p>
        </div>

        <div className="rounded-xl bg-[#F3EFF9] border border-[#D8CBEB] p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wider text-[#5A3A8A] font-medium inline-flex items-center gap-1">
              <BookOpen className="w-3 h-3" />
              Suggested Word
            </span>
            {onOpenVocabulary && (
              <button
                type="button"
                onClick={onOpenVocabulary}
                className="text-[11px] font-medium text-[#734FA8] hover:underline cursor-pointer"
              >
                Open Vocabulary Lab
              </button>
            )}
          </div>
          <div className="font-display text-base font-medium text-[#2A2338]">
            {rec.suggestedVocabWord.word}{' '}
            <span className="text-xs font-sans font-normal italic text-[#655B78]">
              {rec.suggestedVocabWord.partOfSpeech}
            </span>
          </div>
          <p className="text-xs text-[#463C5A]">{rec.suggestedVocabWord.definition}</p>
          <p className="font-display text-xs italic text-[#2A2338]">
            “{rec.suggestedVocabWord.usageExample}”
          </p>
        </div>
      </div>
    </section>
  );
}
