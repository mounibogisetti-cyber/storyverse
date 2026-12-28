import { useState } from 'react';
import { AlertCircle, ClipboardCheck, Loader2 } from 'lucide-react';
import { SkillScores, WeeklyAssessment } from '../types/storyverse';
import { WEEKLY_ASSESSMENT_PROMPTS } from '../data/programData';
import { countWords, formatRelativeTime } from '../data/seedData';
import { evaluateWeeklyAssessment } from '../services/api';

interface WeeklyAssessmentViewProps {
  assessments: WeeklyAssessment[];
  skills: SkillScores;
  onSaveAssessment: (assessment: WeeklyAssessment) => void;
}

export function WeeklyAssessmentView({
  assessments,
  skills,
  onSaveAssessment,
}: WeeklyAssessmentViewProps) {
  const [descriptive, setDescriptive] = useState('');
  const [emotional, setEmotional] = useState('');
  const [storytelling, setStorytelling] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(assessments[0]?.id ?? null);

  const activeAssessment = assessments.find((a) => a.id === selectedId) ?? assessments[0] ?? null;
  const nextWeekNumber = assessments.length + 1;

  const handleSubmit = async () => {
    if (
      countWords(descriptive) < 10 ||
      countWords(emotional) < 10 ||
      countWords(storytelling) < 15
    ) {
      setError('Please write a thoughtful response for all three exercises before submitting.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const previous = assessments[0];
      const result = await evaluateWeeklyAssessment({
        weekNumber: nextWeekNumber,
        descriptivePrompt: WEEKLY_ASSESSMENT_PROMPTS.descriptive,
        descriptiveWriting: descriptive.trim(),
        emotionalPrompt: WEEKLY_ASSESSMENT_PROMPTS.emotional,
        emotionalWriting: emotional.trim(),
        storytellingPrompt: WEEKLY_ASSESSMENT_PROMPTS.storytelling,
        storytellingWriting: storytelling.trim(),
        previousSummary: previous?.result.summary,
        skills,
      });

      const created: WeeklyAssessment = {
        id: `assess-${Date.now()}`,
        weekNumber: nextWeekNumber,
        completedAt: new Date().toISOString(),
        descriptivePrompt: WEEKLY_ASSESSMENT_PROMPTS.descriptive,
        descriptiveWriting: descriptive.trim(),
        emotionalPrompt: WEEKLY_ASSESSMENT_PROMPTS.emotional,
        emotionalWriting: emotional.trim(),
        storytellingPrompt: WEEKLY_ASSESSMENT_PROMPTS.storytelling,
        storytellingWriting: storytelling.trim(),
        result,
      };
      onSaveAssessment(created);
      setSelectedId(created.id);
      setDescriptive('');
      setEmotional('');
      setStorytelling('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate your weekly assessment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-7 space-y-6">
        <div className="space-y-1">
          <div className="text-xs font-medium text-[#734FA8]">
            Week {nextWeekNumber} Check-In · 3 Focused Exercises
          </div>
          <h2 className="font-display text-2xl font-semibold text-[#2A2338]">
            Weekly Writing Assessment
          </h2>
          <p className="text-sm text-[#5D5371] max-w-2xl">
            Every seven days, pause to see how your craft has grown across description, emotion, and
            storytelling. Results compare against prior check-ins and cite your actual writing.
          </p>
        </div>

        <div className="space-y-5">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#5A3A8A]">
              1. Descriptive Writing Exercise
            </div>
            <p className="text-sm text-[#463C5A]">{WEEKLY_ASSESSMENT_PROMPTS.descriptive}</p>
            <textarea
              value={descriptive}
              onChange={(e) => setDescriptive(e.target.value)}
              rows={4}
              placeholder="Write your descriptive scene..."
              className="w-full rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] p-4 editorial-prose text-[15.5px] text-[#2A2338] focus:bg-white focus:border-[#734FA8] focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#9E466E]">
              2. Emotional Expression Exercise
            </div>
            <p className="text-sm text-[#463C5A]">{WEEKLY_ASSESSMENT_PROMPTS.emotional}</p>
            <textarea
              value={emotional}
              onChange={(e) => setEmotional(e.target.value)}
              rows={4}
              placeholder="Show the character’s layered emotions..."
              className="w-full rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] p-4 editorial-prose text-[15.5px] text-[#2A2338] focus:bg-white focus:border-[#734FA8] focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#56739C]">
              3. Creative Storytelling Exercise
            </div>
            <p className="text-sm text-[#463C5A]">{WEEKLY_ASSESSMENT_PROMPTS.storytelling}</p>
            <textarea
              value={storytelling}
              onChange={(e) => setStorytelling(e.target.value)}
              rows={5}
              placeholder="Write a complete short scene with tension and a turn..."
              className="w-full rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] p-4 editorial-prose text-[15.5px] text-[#2A2338] focus:bg-white focus:border-[#734FA8] focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-[#E7C2CF] bg-[#FDF3F6] p-3.5 flex items-start gap-2.5 text-xs text-[#84304E]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <button
          onClick={handleSubmit}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-[#734FA8] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#5F3F90] disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Evaluating Week {nextWeekNumber}...</span>
            </>
          ) : (
            <>
              <ClipboardCheck className="w-4 h-4" />
              <span>Submit Weekly Assessment</span>
            </>
          )}
        </button>
      </div>

      {/* Assessment History */}
      {assessments.length > 0 && activeAssessment && (
        <div className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-7 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-xl font-medium text-[#2A2338]">
              Assessment History
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {assessments.map((a) => (
                <button
                  key={a.id}
                  onClick={() => setSelectedId(a.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                    activeAssessment.id === a.id
                      ? 'bg-[#734FA8] text-white'
                      : 'bg-[#F1EBF8] text-[#524866]'
                  }`}
                >
                  Week {a.weekNumber}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl bg-[#F4EFFB] p-5 space-y-1.5">
              <div className="text-xs text-[#6E6482]">
                Week {activeAssessment.weekNumber} · {formatRelativeTime(activeAssessment.completedAt)}
              </div>
              <p className="text-sm text-[#352C47] leading-relaxed">
                {activeAssessment.result.summary}
              </p>
              <p className="text-xs text-[#5A3A8A] pt-1">
                {activeAssessment.result.comparisonWithPrevious}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-[#FAF8FC] p-4 space-y-2">
                <div className="text-xs font-semibold text-[#3A7D5C]">Skills Improved</div>
                <ul className="space-y-1 text-xs text-[#463C5A]">
                  {activeAssessment.result.skillsImproved.map((s, idx) => (
                    <li key={idx}>+ {s}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl bg-[#FAF8FC] p-4 space-y-2">
                <div className="text-xs font-semibold text-[#9E466E]">Skills Needing Attention</div>
                <ul className="space-y-1 text-xs text-[#463C5A]">
                  {activeAssessment.result.skillsNeedingAttention.map((s, idx) => (
                    <li key={idx}>→ {s}</li>
                  ))}
                </ul>
              </div>
            </div>

            {activeAssessment.result.actualWritingExamples.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#5A3A8A]">
                  Examples From Your Actual Writing
                </div>
                {activeAssessment.result.actualWritingExamples.map((ex, idx) => (
                  <div key={idx} className="rounded-xl border border-[#E9E2F2] p-4 text-xs space-y-1">
                    <p className="editorial-prose text-[15px] text-[#2A2338]">“{ex.excerpt}”</p>
                    <p className="text-[#655B78]">{ex.note}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2 pt-2 border-t border-[#F1EBF8]">
              <div className="text-xs font-semibold text-[#2A2338]">
                Recommended Exercises for Next Week
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {activeAssessment.result.recommendedExercises.map((ex, idx) => (
                  <div key={idx} className="rounded-xl bg-[#FAF8FC] border border-[#EAE2F3] p-4 text-xs space-y-1">
                    <div className="font-semibold text-[#734FA8]">{ex.focus}</div>
                    <div className="font-medium text-[#2A2338]">{ex.title}</div>
                    <p className="text-[#5D5371] leading-relaxed">{ex.prompt}</p>
                  </div>
                ))}
              </div>
            </div>

            <p className="text-[11.5px] text-[#746988] italic pt-2">
              {activeAssessment.result.transparencyNote}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
