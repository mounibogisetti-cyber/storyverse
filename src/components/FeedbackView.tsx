import {
  ArrowRight,
  BookOpenCheck,
  Compass,
  Feather,
  Heart,
  Lightbulb,
  MessageCircle,
  Sparkles,
} from 'lucide-react';
import { WritingEvaluation } from '../types/storyverse';

interface FeedbackViewProps {
  evaluation: WritingEvaluation;
  compact?: boolean;
}

const DIMENSION_META: Array<{ key: keyof WritingEvaluation['scores']; label: string }> = [
  { key: 'grammar', label: 'Grammar' },
  { key: 'vocabulary', label: 'Vocabulary' },
  { key: 'sentenceConstruction', label: 'Sentence Craft' },
  { key: 'clarity', label: 'Clarity' },
  { key: 'emotionalExpression', label: 'Emotion' },
  { key: 'descriptiveWriting', label: 'Description' },
  { key: 'creativity', label: 'Creativity' },
  { key: 'storyStructure', label: 'Structure' },
  { key: 'dialogueWriting', label: 'Dialogue' },
];

export function FeedbackView({ evaluation, compact = false }: FeedbackViewProps) {
  return (
    <div className="space-y-8 sv-fade-in">
      {/* Warm summary + demonstrated technique */}
      <div className="rounded-2xl bg-[#F4EFFB] p-6 sm:p-7">
        <div className="flex items-start gap-3">
          <Feather className="w-5 h-5 text-[#734FA8] shrink-0 mt-1" />
          <div className="space-y-2">
            <h3 className="font-display text-xl font-medium text-[#2A2338]">
              Mentor Reflection
            </h3>
            <p className="text-[15px] leading-relaxed text-[#463C5A]">
              {evaluation.summary}
            </p>
            {evaluation.demonstratedTechnique && (
              <p className="text-[13.5px] text-[#5A3A8A] pt-1">
                <span className="font-semibold">Technique demonstrated: </span>
                {evaluation.demonstratedTechnique}
              </p>
            )}
            {evaluation.comparisonNote && (
              <p className="text-[14px] leading-relaxed text-[#5A3A8A] pt-2 border-t border-[#E3D8F3]">
                {evaluation.comparisonNote}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Before & After analysis breakdown if rewrite */}
      {evaluation.comparisonAnalysis && (
        <div className="rounded-2xl bg-white border border-[#E2D6F2] p-5 sm:p-6 space-y-4">
          <h4 className="font-display text-lg font-medium text-[#2A2338]">
            Before &amp; After Analysis
          </h4>
          <p className="text-sm text-[#463C5A] leading-relaxed">
            {evaluation.comparisonAnalysis.overallSummary}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <div className="rounded-xl bg-[#FAF8FC] p-3.5 space-y-1">
              <div className="font-semibold text-[#5A3A8A]">Grammar</div>
              <p className="text-[#4E4462] leading-relaxed">{evaluation.comparisonAnalysis.grammar}</p>
            </div>
            <div className="rounded-xl bg-[#FAF8FC] p-3.5 space-y-1">
              <div className="font-semibold text-[#5A3A8A]">Vocabulary</div>
              <p className="text-[#4E4462] leading-relaxed">{evaluation.comparisonAnalysis.vocabulary}</p>
            </div>
            <div className="rounded-xl bg-[#FAF8FC] p-3.5 space-y-1">
              <div className="font-semibold text-[#9E466E]">Emotional Expression</div>
              <p className="text-[#4E4462] leading-relaxed">{evaluation.comparisonAnalysis.emotionalExpression}</p>
            </div>
            <div className="rounded-xl bg-[#FAF8FC] p-3.5 space-y-1">
              <div className="font-semibold text-[#56739C]">Descriptive Writing</div>
              <p className="text-[#4E4462] leading-relaxed">{evaluation.comparisonAnalysis.descriptiveWriting}</p>
            </div>
          </div>
        </div>
      )}

      {/* 9-dimension learning indicators */}
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h4 className="font-display text-lg font-medium text-[#2A2338]">
            Writing Craft Indicators
          </h4>
          <span className="text-xs text-[#6E6482]">
            Approximate AI learning indicators — meant to guide practice, not grade creativity.
          </span>
        </div>
        <div className={`grid gap-x-8 gap-y-4 ${compact ? 'grid-cols-2' : 'grid-cols-2 lg:grid-cols-3'}`}>
          {DIMENSION_META.map(({ key, label }) => {
            const value = Math.max(0, Math.min(100, evaluation.scores[key] ?? 0));
            return (
              <div key={key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#463C5A]">{label}</span>
                  <span className="font-mono tabular-nums text-[#655B78]">{value}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#ECE5F5] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#8B66C2] to-[#B85D87] transition-all duration-500"
                    style={{ width: `${value}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Strongest sentences, weak expressions, unclear lines */}
      {(evaluation.strongestSentences?.length ||
        evaluation.weakExpressions?.length ||
        evaluation.unclearSentences?.length) ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-6 border-t border-[#E9E2F2]">
          {evaluation.strongestSentences && evaluation.strongestSentences.length > 0 && (
            <div className="rounded-xl bg-[#F4EFFB] p-4 space-y-2">
              <div className="text-xs font-semibold text-[#5A3A8A]">Strongest Sentences</div>
              {evaluation.strongestSentences.map((s, idx) => (
                <p key={idx} className="editorial-prose text-[14.5px] text-[#2F2542] italic">
                  “{s}”
                </p>
              ))}
            </div>
          )}
          {evaluation.weakExpressions && evaluation.weakExpressions.length > 0 && (
            <div className="rounded-xl bg-[#FAF0F5] p-4 space-y-2">
              <div className="text-xs font-semibold text-[#9E466E]">Repetitive or Weak Words</div>
              <p className="text-[13.5px] text-[#4B3442] leading-relaxed">
                {evaluation.weakExpressions.join(' · ')}
              </p>
            </div>
          )}
          {evaluation.unclearSentences && evaluation.unclearSentences.length > 0 && (
            <div className="rounded-xl bg-[#F1F4FA] p-4 space-y-2">
              <div className="text-xs font-semibold text-[#476287]">Worth Clarifying</div>
              {evaluation.unclearSentences.map((s, idx) => (
                <p key={idx} className="text-[13px] text-[#3B4C66] italic">
                  “{s}”
                </p>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Strengths & Improvements */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t border-[#E9E2F2]">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-[#2A2338]">
            <BookOpenCheck className="w-4 h-4 text-[#5A3A8A]" />
            <h4 className="font-display text-base font-semibold">What You Did Well</h4>
          </div>
          <ul className="space-y-2.5 text-[14.5px] leading-relaxed text-[#463C5A]">
            {evaluation.strengths.map((item, idx) => (
              <li key={idx} className="flex gap-2.5">
                <span className="text-[#8B66C2] font-semibold mt-0.5">+</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-2 text-[#2A2338]">
            <Compass className="w-4 h-4 text-[#B85D87]" />
            <h4 className="font-display text-base font-semibold">Opportunities to Grow</h4>
          </div>
          <ul className="space-y-2.5 text-[14.5px] leading-relaxed text-[#463C5A]">
            {evaluation.improvements.map((item, idx) => (
              <li key={idx} className="flex gap-2.5">
                <span className="text-[#B85D87] font-semibold mt-0.5">→</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Detailed craft notes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-[#E9E2F2]">
        <div className="space-y-1.5">
          <h5 className="text-xs font-semibold text-[#5A3A8A]">Grammar &amp; Flow</h5>
          <p className="text-[14px] leading-relaxed text-[#4E4462]">{evaluation.grammarNotes}</p>
        </div>
        <div className="space-y-1.5">
          <h5 className="text-xs font-semibold text-[#B85D87] flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5" /> Emotional Expression
          </h5>
          <p className="text-[14px] leading-relaxed text-[#4E4462]">{evaluation.emotionalFeedback}</p>
        </div>
        <div className="space-y-1.5">
          <h5 className="text-xs font-semibold text-[#56739C] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Description &amp; Voice
          </h5>
          <p className="text-[14px] leading-relaxed text-[#4E4462]">
            {evaluation.descriptiveFeedback} {evaluation.creativityFeedback}
          </p>
        </div>
        {evaluation.dialogueFeedback && (
          <div className="space-y-1.5">
            <h5 className="text-xs font-semibold text-[#5A3A8A] flex items-center gap-1.5">
              <MessageCircle className="w-3.5 h-3.5" /> Dialogue &amp; Voice
            </h5>
            <p className="text-[14px] leading-relaxed text-[#4E4462]">
              {evaluation.dialogueFeedback}
            </p>
          </div>
        )}
      </div>

      {/* Vocabulary suggestions */}
      {evaluation.vocabularySuggestions?.length > 0 && (
        <div className="pt-6 border-t border-[#E9E2F2] space-y-2.5">
          <h4 className="font-display text-base font-semibold text-[#2A2338]">
            Vocabulary to Try
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2">
            {evaluation.vocabularySuggestions.map((item, idx) => (
              <p key={idx} className="text-[14px] leading-relaxed text-[#4E4462] py-1.5 border-b border-[#F0EAF7]">
                {item}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Alternative sentence expressions */}
      {evaluation.alternatives?.length > 0 && (
        <div className="pt-6 border-t border-[#E9E2F2] space-y-4">
          <h4 className="font-display text-lg font-medium text-[#2A2338]">
            Alternative Expressions &amp; Why They Work
          </h4>
          <div className="space-y-4">
            {evaluation.alternatives.map((alt, idx) => (
              <div
                key={idx}
                className="rounded-xl bg-white border border-[#E9E2F2] p-5 space-y-3"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                  <div>
                    <div className="text-xs font-medium text-[#7A708D] mb-1">Your phrasing</div>
                    <p className="text-[14.5px] leading-relaxed text-[#574D6A] italic">
                      “{alt.original}”
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-[#5A3A8A] mb-1 flex items-center gap-1">
                      <ArrowRight className="w-3.5 h-3.5" /> Stronger alternative
                    </div>
                    <p className="text-[14.5px] leading-relaxed text-[#2A2338] font-medium">
                      “{alt.improved}”
                    </p>
                  </div>
                </div>
                <p className="text-[13.5px] leading-relaxed text-[#5B5170] pt-3 border-t border-[#F2ECF8]">
                  <span className="font-semibold text-[#5A3A8A]">Why it works: </span>
                  {alt.whyItWorks}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Learning tip + practice challenge */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
        <div className="rounded-2xl bg-[#F4EFFB] p-5 space-y-1.5">
          <div className="flex items-center gap-2 text-[#5A3A8A] text-xs font-semibold">
            <Lightbulb className="w-4 h-4" />
            Learning Tip · {evaluation.learningTip.title}
          </div>
          <p className="text-[14px] leading-relaxed text-[#3E3452]">
            {evaluation.learningTip.explanation}
          </p>
        </div>

        <div className="rounded-2xl bg-[#FAF0F5] p-5 space-y-1.5">
          <div className="text-[#9E466E] text-xs font-semibold">
            Mini Practice Challenge
          </div>
          <p className="text-[14px] leading-relaxed text-[#4B3442]">
            {evaluation.practiceChallenge}
          </p>
        </div>
      </div>
    </div>
  );
}
