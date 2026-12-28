import { ArrowRight, GitCompare } from 'lucide-react';
import { ComparisonRecord } from '../types/storyverse';
import { formatRelativeTime } from '../data/seedData';

interface BeforeAfterComparisonProps {
  comparisons: ComparisonRecord[];
}

export function BeforeAfterComparison({ comparisons }: BeforeAfterComparisonProps) {
  if (comparisons.length === 0) {
    return (
      <div className="bg-white border border-[#E9E2F2] rounded-2xl p-10 text-center space-y-3">
        <GitCompare className="w-8 h-8 mx-auto text-[#B59FD6]" />
        <h3 className="font-display text-2xl font-medium text-[#2A2338]">
          Before &amp; After Comparisons
        </h3>
        <p className="text-sm text-[#6E6482] max-w-md mx-auto leading-relaxed">
          Whenever you rewrite a chapter in Daily Story Journey and click “Compare &amp; Review
          Rewrite,” your original draft, AI suggestions, improved version, and craft analysis are
          saved permanently here so you can watch your voice sharpen over time.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {comparisons.map((record) => (
        <article
          key={record.id}
          className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-7 space-y-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#F1EBF8]">
            <div>
              <div className="text-xs text-[#734FA8] font-medium">
                {record.sourceType === 'story' ? 'Story Chapter Rewrite' : 'Writing Revision'} ·{' '}
                {formatRelativeTime(record.createdAt)}
              </div>
              <h3 className="font-display text-xl font-medium text-[#2A2338] mt-0.5">
                {record.sourceTitle}
              </h3>
            </div>
          </div>

          {/* Side-by-side Original vs Improved */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#6E6482]">Original Writing (Preserved)</div>
              <div className="rounded-xl bg-[#FAF8FC] border border-[#EAE2F3] p-4 editorial-prose text-[15px] text-[#4E4462] whitespace-pre-wrap min-h-[120px]">
                {record.originalText}
              </div>
            </div>
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#5A3A8A]">Improved Writing (Your Rewrite)</div>
              <div className="rounded-xl bg-[#F6F1FC] border border-[#D4C3EC] p-4 editorial-prose text-[15px] text-[#2A2338] whitespace-pre-wrap min-h-[120px]">
                {record.improvedText}
              </div>
            </div>
          </div>

          {/* AI Suggestions */}
          {record.aiSuggestions.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <div className="text-xs font-semibold text-[#5A3A8A]">
                AI Suggestions That Guided This Revision
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {record.aiSuggestions.map((alt, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-[#FAF8FC] border border-[#ECE4F5] p-3.5 text-xs space-y-1.5"
                  >
                    <p className="text-[#6E6482] italic">“{alt.original}”</p>
                    <p className="text-[#2A2338] font-medium flex items-start gap-1">
                      <ArrowRight className="w-3.5 h-3.5 text-[#734FA8] shrink-0 mt-0.5" />
                      <span>“{alt.improved}”</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Structured Analysis */}
          <div className="pt-4 border-t border-[#F1EBF8] space-y-3">
            <div className="text-xs font-semibold text-[#2A2338]">Improvement Analysis</div>
            <p className="text-sm text-[#463C5A] leading-relaxed">
              {record.analysis.overallSummary}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="rounded-xl bg-[#FAF8FC] p-3.5 space-y-1">
                <div className="text-[11px] font-semibold text-[#5A3A8A]">Grammar</div>
                <p className="text-xs leading-relaxed text-[#4E4462]">{record.analysis.grammar}</p>
              </div>
              <div className="rounded-xl bg-[#FAF8FC] p-3.5 space-y-1">
                <div className="text-[11px] font-semibold text-[#5A3A8A]">Vocabulary</div>
                <p className="text-xs leading-relaxed text-[#4E4462]">{record.analysis.vocabulary}</p>
              </div>
              <div className="rounded-xl bg-[#FAF8FC] p-3.5 space-y-1">
                <div className="text-[11px] font-semibold text-[#9E466E]">Emotional Expression</div>
                <p className="text-xs leading-relaxed text-[#4E4462]">
                  {record.analysis.emotionalExpression}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF8FC] p-3.5 space-y-1">
                <div className="text-[11px] font-semibold text-[#56739C]">Descriptive Writing</div>
                <p className="text-xs leading-relaxed text-[#4E4462]">
                  {record.analysis.descriptiveWriting}
                </p>
              </div>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
