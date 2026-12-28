import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Feather,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { ProgramDayProgress } from '../types/storyverse';
import { PROGRAM_WEEKS, THIRTY_DAY_PROGRAM } from '../data/programData';
import { countWords } from '../data/seedData';
import { evaluateProgramDay } from '../services/api';

interface ThirtyDayProgramViewProps {
  programProgress: Record<number, ProgramDayProgress>;
  programStartDate?: string;
  onSaveDayProgress: (day: number, progress: ProgramDayProgress, xpEarned: number) => void;
}

export function ThirtyDayProgramView({
  programProgress,
  programStartDate,
  onSaveDayProgress,
}: ThirtyDayProgramViewProps) {
  const recommendedDay = useMemo(() => {
    // Recommend first incomplete day so users can catch up seamlessly without losing progress
    const firstOpen = THIRTY_DAY_PROGRAM.find((d) => !programProgress[d.day]?.completedAt);
    return firstOpen ? firstOpen.day : 30;
  }, [programProgress]);

  const currentCalendarDay = useMemo(() => {
    if (!programStartDate) return 1;
    const start = new Date(programStartDate + 'T00:00:00');
    const diff = Math.floor((Date.now() - start.getTime()) / 86400000) + 1;
    return Math.min(30, Math.max(1, diff));
  }, [programStartDate]);

  const [activeWeek, setActiveWeek] = useState<1 | 2 | 3 | 4>(
    THIRTY_DAY_PROGRAM.find((d) => d.day === recommendedDay)?.week ?? 1
  );
  const [selectedDayNum, setSelectedDayNum] = useState<number>(recommendedDay);
  const selectedDay =
    THIRTY_DAY_PROGRAM.find((d) => d.day === selectedDayNum) ?? THIRTY_DAY_PROGRAM[0];
  const savedProgress = programProgress[selectedDay.day];

  const [writingText, setWritingText] = useState(savedProgress?.writingText ?? '');
  const [vocabSentence, setVocabSentence] = useState(savedProgress?.vocabSentence ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectDay = (dayNum: number) => {
    const def = THIRTY_DAY_PROGRAM.find((d) => d.day === dayNum);
    if (!def) return;
    setSelectedDayNum(dayNum);
    setActiveWeek(def.week);
    const p = programProgress[dayNum];
    setWritingText(p?.writingText ?? '');
    setVocabSentence(p?.vocabSentence ?? '');
    setError(null);
  };

  const completedCount = Object.values(programProgress).filter((p) => Boolean(p.completedAt)).length;
  const weekDays = THIRTY_DAY_PROGRAM.filter((d) => d.week === activeWeek);

  const handleSubmit = async () => {
    if (countWords(writingText) < 10) {
      setError('Write at least 10 words for today’s exercise before submitting.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const feedback = await evaluateProgramDay({
        day: selectedDay.day,
        title: selectedDay.title,
        scenario: selectedDay.scenario,
        writingExercise: selectedDay.writingExercise,
        vocabWord: selectedDay.vocabWord,
        improvementTarget: selectedDay.improvementTarget,
        writingText: writingText.trim(),
        vocabSentence: vocabSentence.trim(),
      });
      const updated: ProgramDayProgress = {
        day: selectedDay.day,
        writingText: writingText.trim(),
        vocabSentence: vocabSentence.trim(),
        feedback,
        completedAt: new Date().toISOString(),
        caughtUp: selectedDay.day < currentCalendarDay,
      };
      onSaveDayProgress(selectedDay.day, updated, feedback.xpEarned || 35);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate this day’s exercise.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Program progress header */}
      <div className="bg-white border border-[#E9E2F2] rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#734FA8]">
              Structured 4-Week Creative Journey · Catch up anytime
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#2A2338]">
              30-Day Writing Development Program
            </h2>
          </div>
          <div className="text-right">
            <div className="font-display text-2xl font-semibold text-[#2A2338] tabular-nums">
              {completedCount} / 30 days
            </div>
            <div className="text-xs text-[#6E6482]">
              Suggested pace: Day {currentCalendarDay}
            </div>
          </div>
        </div>
        <div className="h-2 w-full rounded-full bg-[#EFE9F7] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#734FA8] to-[#B85D87] transition-all duration-500"
            style={{ width: `${Math.round((completedCount / 30) * 100)}%` }}
          />
        </div>

        {/* 4-week selector */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
          {PROGRAM_WEEKS.map((w) => {
            const wDone = THIRTY_DAY_PROGRAM.filter(
              (d) => d.week === w.week && programProgress[d.day]?.completedAt
            ).length;
            const wTotal = THIRTY_DAY_PROGRAM.filter((d) => d.week === w.week).length;
            const active = activeWeek === w.week;
            return (
              <button
                key={w.week}
                onClick={() => {
                  setActiveWeek(w.week);
                  const firstInWeek = THIRTY_DAY_PROGRAM.find((d) => d.week === w.week);
                  if (firstInWeek) selectDay(firstInWeek.day);
                }}
                className={`text-left rounded-xl p-3.5 border transition-colors ${
                  active
                    ? 'bg-[#F4EFFB] border-[#734FA8]'
                    : 'bg-[#FAF8FC] border-[#EAE2F3] hover:border-[#C9B6E4]'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-medium text-[#5A3A8A]">
                  <span>Week {w.week}</span>
                  <span className="font-mono tabular-nums text-[#6E6482]">
                    {wDone}/{wTotal}
                  </span>
                </div>
                <div className="font-medium text-sm text-[#2A2338] mt-0.5">{w.title}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Days list + active exercise */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 space-y-2">
          {weekDays.map((day) => {
            const done = Boolean(programProgress[day.day]?.completedAt);
            const active = day.day === selectedDay.day;
            const isBehind = !done && day.day < currentCalendarDay;
            return (
              <button
                key={day.day}
                onClick={() => selectDay(day.day)}
                className={`w-full text-left rounded-xl border p-3.5 transition-colors flex items-start justify-between gap-2 ${
                  active
                    ? 'bg-[#F4EFFB] border-[#734FA8]'
                    : 'bg-white border-[#E9E2F2] hover:border-[#CFC0E6]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs text-[#6E6482]">
                    Day {day.day}
                    {done ? ' · Completed' : isBehind ? ' · Catch up' : ''}
                  </div>
                  <div className="text-sm font-medium text-[#2A2338] truncate mt-0.5">
                    {day.title}
                  </div>
                </div>
                {done && <CheckCircle2 className="w-4 h-4 text-[#3A7D5C] shrink-0 mt-1" />}
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-7 space-y-5">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[#734FA8]">
              Week {selectedDay.week}: {selectedDay.weekTitle} · Day {selectedDay.day} · Target:{' '}
              {selectedDay.improvementTarget}
            </div>
            <h3 className="font-display text-2xl font-medium text-[#2A2338]">
              {selectedDay.title}
            </h3>
          </div>

          <div className="rounded-xl bg-[#FAF8FC] border border-[#EAE2F3] p-4 space-y-2">
            <div className="text-xs font-semibold text-[#5A3A8A]">Scenario</div>
            <p className="editorial-prose text-[16px] text-[#352C47]">{selectedDay.scenario}</p>
            <div className="pt-2 border-t border-[#EAE2F3] text-sm text-[#4E4462]">
              <span className="font-semibold text-[#2A2338]">Writing Exercise: </span>
              {selectedDay.writingExercise}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#6E6482]">
              <span className="font-medium text-[#3F3553]">Your Response</span>
              <span className="font-mono tabular-nums">{countWords(writingText)} words</span>
            </div>
            <textarea
              value={writingText}
              onChange={(e) => setWritingText(e.target.value)}
              rows={6}
              placeholder="Write your practice scene here..."
              className="w-full rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] p-4 editorial-prose text-[16px] text-[#2A2338] focus:bg-white focus:border-[#734FA8] focus:outline-none"
            />
          </div>

          <div className="rounded-xl bg-[#FAF0F5] p-4 space-y-2.5">
            <div className="text-xs font-semibold text-[#9E466E]">
              Vocabulary Activity · Word: “{selectedDay.vocabWord}”
            </div>
            <p className="text-xs text-[#593E4B]">{selectedDay.vocabActivity}</p>
            <input
              type="text"
              value={vocabSentence}
              onChange={(e) => setVocabSentence(e.target.value)}
              placeholder={`Write one sentence using "${selectedDay.vocabWord.toLowerCase()}"...`}
              className="w-full rounded-lg border border-[#E7CDD9] bg-white px-3.5 py-2 text-sm text-[#2A2338] focus:border-[#B85D87] focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#E7C2CF] bg-[#FDF3F6] p-3.5 flex items-start gap-2.5 text-xs text-[#84304E]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#734FA8] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#5F3F90] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Reviewing Day {selectedDay.day}...</span>
                </>
              ) : (
                <>
                  <Feather className="w-4 h-4" />
                  <span>
                    {savedProgress?.completedAt ? 'Update & Re-evaluate' : 'Complete Day & Get Feedback'}
                  </span>
                </>
              )}
            </button>
            {savedProgress?.completedAt && selectedDay.day < 30 && (
              <button
                onClick={() => selectDay(selectedDay.day + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DED4ED] bg-white px-4 py-2.5 text-xs font-medium text-[#4B3B66] hover:bg-[#F3EFF9]"
              >
                <RotateCcw className="w-3.5 h-3.5 rotate-180" />
                <span>Next: Day {selectedDay.day + 1}</span>
              </button>
            )}
          </div>

          {savedProgress?.feedback && (
            <div className="pt-5 border-t border-[#F1EBF8] space-y-4">
              <div className="rounded-xl bg-[#F4EFFB] p-5 space-y-2">
                <div className="text-xs font-semibold text-[#5A3A8A]">
                  Coach Feedback · +{savedProgress.feedback.xpEarned} XP
                </div>
                <p className="text-sm text-[#3E3452] leading-relaxed">
                  {savedProgress.feedback.summary}
                </p>
                <p className="text-xs text-[#5A3A8A] italic">
                  Strongest line: “{savedProgress.feedback.strengthQuote}”
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs leading-relaxed">
                <div className="rounded-xl bg-[#FAF8FC] p-4 space-y-1">
                  <div className="font-semibold text-[#2A2338]">Improvement Note</div>
                  <p className="text-[#4E4462]">{savedProgress.feedback.improvementNote}</p>
                </div>
                <div className="rounded-xl bg-[#FAF8FC] p-4 space-y-1">
                  <div className="font-semibold text-[#9E466E]">Vocabulary Feedback</div>
                  <p className="text-[#4E4462]">{savedProgress.feedback.vocabFeedback}</p>
                </div>
              </div>
              <div className="rounded-xl border border-[#E9E2F2] p-4 text-xs space-y-1">
                <div className="font-semibold text-[#5A3A8A]">Alternative Expression</div>
                <p className="editorial-prose text-[15px] text-[#2A2338]">
                  “{savedProgress.feedback.alternativeLine}”
                </p>
                <p className="text-[#6E6482] pt-1">Next tip: {savedProgress.feedback.nextTip}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
