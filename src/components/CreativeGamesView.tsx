import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Lightbulb,
  Loader2,
  RefreshCw,
  Send,
  Trophy,
} from 'lucide-react';
import { GameAttempt, GameDifficulty, GameEvaluation } from '../types/storyverse';
import { GAME_HINTS } from '../data/programData';
import { CREATIVE_GAMES, GameDefinition, SKILL_LABELS, formatRelativeTime } from '../data/seedData';
import { evaluateGameResponse } from '../services/api';

interface CreativeGamesViewProps {
  attempts: GameAttempt[];
  gameBests: Record<string, number>;
  recommendedSkillLabel: string;
  onRecordAttempt: (attempt: GameAttempt) => void;
}

const TIMER_OPTIONS = [
  { label: 'No timer', seconds: 0 },
  { label: '60s', seconds: 60 },
  { label: '120s', seconds: 120 },
  { label: '180s', seconds: 180 },
];

export function CreativeGamesView({
  attempts,
  gameBests,
  recommendedSkillLabel,
  onRecordAttempt,
}: CreativeGamesViewProps) {
  const [selectedGame, setSelectedGame] = useState<GameDefinition | null>(null);
  const [promptIndex, setPromptIndex] = useState(0);
  const [difficulty, setDifficulty] = useState<GameDifficulty>('intermediate');
  const [timerChoice, setTimerChoice] = useState(0);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [timerActive, setTimerActive] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [responseText, setResponseText] = useState('');
  const [result, setResult] = useState<GameEvaluation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!timerActive || timeLeft === null) return;
    if (timeLeft <= 0) {
      setTimerActive(false);
      return;
    }
    const id = window.setInterval(() => {
      setTimeLeft((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerActive, timeLeft]);

  const openGame = (game: GameDefinition) => {
    setSelectedGame(game);
    setPromptIndex(Math.floor(Math.random() * game.prompts.length));
    setResponseText('');
    setResult(null);
    setError(null);
    setShowHint(false);
    setTimerActive(false);
    setTimeLeft(null);
  };

  const shufflePrompt = () => {
    if (!selectedGame) return;
    setPromptIndex((prev) => (prev + 1) % selectedGame.prompts.length);
    setResult(null);
    setError(null);
    setShowHint(false);
    if (timerChoice > 0) {
      setTimeLeft(timerChoice);
      setTimerActive(false);
    }
  };

  const startTimer = () => {
    if (timerChoice <= 0) return;
    setTimeLeft(timerChoice);
    setTimerActive(true);
  };

  const handleSubmit = async () => {
    if (!selectedGame) return;
    if (responseText.trim().length < 8) {
      setError('Write a little more before submitting your answer.');
      return;
    }
    setTimerActive(false);
    const elapsed =
      timerChoice > 0 && timeLeft !== null ? Math.max(1, timerChoice - timeLeft) : undefined;
    setError(null);
    setLoading(true);
    try {
      const prompt = selectedGame.prompts[promptIndex];
      const evaluation = await evaluateGameResponse({
        gameName: selectedGame.name,
        prompt,
        responseText: responseText.trim(),
        difficulty,
        timedSeconds: elapsed,
      });
      setResult(evaluation);
      onRecordAttempt({
        id: `game-${Date.now()}`,
        gameId: selectedGame.id,
        gameName: selectedGame.name,
        difficulty,
        timedSeconds: elapsed,
        prompt,
        responseText: responseText.trim(),
        result: evaluation,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate your response.');
    } finally {
      setLoading(false);
    }
  };

  if (selectedGame) {
    const prompt = selectedGame.prompts[promptIndex];
    const hint = GAME_HINTS[selectedGame.id];
    const best = gameBests[selectedGame.id] ?? 0;

    return (
      <div className="max-w-3xl mx-auto space-y-6 sv-fade-in">
        <button
          onClick={() => setSelectedGame(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#655B78] hover:text-[#2A2338]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All Creative Games</span>
        </button>

        <div className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[#734FA8]">
                {selectedGame.skillFocus}
                {best > 0 ? ` · Personal Best: ${best} XP` : ''}
              </div>
              <h1 className="font-display text-3xl font-semibold text-[#2A2338]">
                {selectedGame.name}
              </h1>
              <p className="text-sm text-[#5D5371]">{selectedGame.description}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowHint((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] px-3 py-2 text-xs font-medium text-[#5A3A8A] hover:bg-[#F3EFF9]"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>{showHint ? 'Hide Hint' : 'Hint'}</span>
              </button>
              <button
                onClick={shufflePrompt}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] px-3 py-2 text-xs font-medium text-[#524866] hover:bg-[#F3EFF9]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>New Prompt</span>
              </button>
            </div>
          </div>

          {/* Difficulty & Timer Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-y border-[#F1EBF8]">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-[#6E6482] mr-1">Difficulty:</span>
              {(['beginner', 'intermediate', 'advanced'] as GameDifficulty[]).map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setDifficulty(lvl)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium capitalize ${
                    difficulty === lvl
                      ? 'bg-[#734FA8] text-white'
                      : 'bg-[#F1EBF8] text-[#524866] hover:bg-[#E7DDF5]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-[#6E6482]" />
              <select
                value={timerChoice}
                onChange={(e) => {
                  const s = Number(e.target.value);
                  setTimerChoice(s);
                  setTimerActive(false);
                  setTimeLeft(s > 0 ? s : null);
                }}
                aria-label="Challenge timer"
                className="rounded-lg border border-[#E2D9EE] bg-[#FAF8FC] px-2.5 py-1 text-xs text-[#463C5A]"
              >
                {TIMER_OPTIONS.map((t) => (
                  <option key={t.seconds} value={t.seconds}>
                    {t.label}
                  </option>
                ))}
              </select>
              {timerChoice > 0 && !timerActive && (
                <button
                  onClick={startTimer}
                  className="text-xs font-medium text-[#734FA8] hover:underline"
                >
                  Start timer
                </button>
              )}
              {timeLeft !== null && timerChoice > 0 && (
                <span className="font-mono text-xs tabular-nums font-semibold text-[#5A3A8A]">
                  {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}
                </span>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-[#F4EFFB] p-5 editorial-prose text-[17px] text-[#2F2542]">
            {prompt}
          </div>

          {showHint && hint && (
            <div className="rounded-xl bg-[#FAF0F5] p-4 text-xs leading-relaxed text-[#593E4B]">
              <span className="font-semibold text-[#9E466E]">Craft Hint: </span>
              {hint}
            </div>
          )}

          <textarea
            value={responseText}
            onChange={(e) => setResponseText(e.target.value)}
            rows={6}
            placeholder="Write your playful, vivid response here..."
            className="w-full rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] p-4 editorial-prose text-[16px] text-[#2A2338] placeholder:text-[#9C91AF] placeholder:font-sans focus:bg-white focus:border-[#734FA8] focus:outline-none"
          />

          {error && (
            <div className="rounded-xl border border-[#E7C2CF] bg-[#FDF3F6] p-3.5 flex items-start gap-2.5 text-sm text-[#84304E]">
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
                <span>Evaluating...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>Submit &amp; Earn XP</span>
              </>
            )}
          </button>

          {result && (
            <div className="pt-6 border-t border-[#EFE9F7] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#5A3A8A]">
                  <Trophy className="w-4 h-4" />
                  <span>
                    +{result.xpEarned} XP Earned · {SKILL_LABELS[result.skillBoosted] || 'Creativity'}
                  </span>
                </div>
                <span className="text-xs text-[#746988]">
                  Technique: {result.craftPrinciple}
                </span>
              </div>

              <div className="space-y-4">
                <div>
                  <h4 className="text-xs font-semibold text-[#5A3A8A] mb-1">What Shined</h4>
                  <p className="text-[14.5px] leading-relaxed text-[#3F3553]">{result.praise}</p>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-[#B85D87] mb-1">Push It Further</h4>
                  <p className="text-[14.5px] leading-relaxed text-[#3F3553]">{result.growthTip}</p>
                </div>
                {result.craftLesson && (
                  <div className="rounded-xl bg-[#F4EFFB] p-4 text-xs leading-relaxed text-[#3E3452]">
                    <span className="font-semibold text-[#5A3A8A]">Why This Matters: </span>
                    {result.craftLesson}
                  </div>
                )}
                <div className="rounded-xl bg-[#FAF8FC] border border-[#E9E2F2] p-4">
                  <h4 className="text-xs font-semibold text-[#56739C] mb-1">Alternative Spark</h4>
                  <p className="editorial-prose text-[15.5px] text-[#2A2338]">
                    “{result.alternativeSpark}”
                  </p>
                </div>
                {result.nextDifficultyTip && (
                  <p className="text-xs text-[#6E6482]">
                    Next challenge tip: {result.nextDifficultyTip}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 sv-fade-in">
      <div className="space-y-1.5">
        <h1 className="font-display text-3xl font-semibold text-[#2A2338]">
          Creative Thinking Games
        </h1>
        <p className="text-[15px] text-[#5D5371] max-w-2xl">
          Seven interactive craft games with difficulty tiers, optional timed rounds, hints, and
          personal best XP records. Recommended focus right now: <span className="font-semibold text-[#5A3A8A]">{recommendedSkillLabel}</span>.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {CREATIVE_GAMES.map((game) => {
          const playedCount = attempts.filter((a) => a.gameId === game.id).length;
          const best = gameBests[game.id] ?? 0;
          return (
            <button
              key={game.id}
              onClick={() => openGame(game)}
              className="text-left bg-white border border-[#E9E2F2] hover:border-[#C2AFDF] rounded-2xl p-6 flex flex-col justify-between gap-5 transition-colors"
            >
              <div className="space-y-2">
                <div className="text-xs text-[#6E6482]">
                  {game.skillFocus}
                  {playedCount > 0 ? ` · ${playedCount}× played` : ''}
                  {best > 0 ? ` · Best ${best} XP` : ''}
                </div>
                <h2 className="font-display text-xl font-medium text-[#2A2338]">{game.name}</h2>
                <p className="text-sm text-[#5D5371] leading-relaxed">{game.description}</p>
              </div>
              <div className="text-xs font-semibold text-[#734FA8]">Play challenge →</div>
            </button>
          );
        })}
      </div>

      {attempts.length > 0 && (
        <section className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-7 space-y-4">
          <h2 className="font-display text-xl font-medium text-[#2A2338]">Recent Game Runs</h2>
          <div className="divide-y divide-[#F1EBF8]">
            {attempts.slice(0, 6).map((attempt) => (
              <div
                key={attempt.id}
                className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#2A2338]">
                    {attempt.gameName}{' '}
                    <span className="font-normal text-[#746988]">
                      · {attempt.difficulty ?? 'intermediate'} · {attempt.result.craftPrinciple}
                    </span>
                  </div>
                  <p className="text-xs text-[#6E6482] truncate max-w-xl mt-0.5">
                    {attempt.responseText}
                  </p>
                </div>
                <div className="text-xs text-[#734FA8] font-mono tabular-nums whitespace-nowrap shrink-0">
                  +{attempt.result.xpEarned} XP · {formatRelativeTime(attempt.createdAt)}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
