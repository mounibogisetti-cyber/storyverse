import { useMemo } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  Compass,
  Feather,
  Flame,
  Heart,
  Lock,
  MessageSquareQuote,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { AchievementId, AppSection, StoryVerseState } from '../types/storyverse';
import { ACHIEVEMENT_DEFINITIONS, buildWritingPortfolio } from '../data/achievements';

interface WritingPortfolioViewProps {
  state: StoryVerseState;
  onNavigate?: (section: AppSection) => void;
}

const BADGE_ICONS: Record<AchievementId, typeof Award> = {
  'first-completed-story': BookOpen,
  'first-metaphor': Feather,
  'first-descriptive': Sparkles,
  'first-dialogue': MessageSquareQuote,
  'first-plot-twist': Compass,
  'consistent-practice': Flame,
  'vocab-mastery': BookOpen,
  'story-completion-master': Award,
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function truncateExcerpt(text: string, limit = 240): string {
  const clean = text.trim();
  if (clean.length <= limit) return clean;
  return `${clean.slice(0, limit).trim()}…`;
}

export function WritingPortfolioView({ state, onNavigate }: WritingPortfolioViewProps) {
  const portfolio = useMemo(() => buildWritingPortfolio(state), [state]);
  const unlockedMap = useMemo(
    () => new Map((state.unlockedAchievements ?? []).map((a) => [a.id, a])),
    [state.unlockedAchievements]
  );

  const unlockedCount = unlockedMap.size;
  const totalBadges = ACHIEVEMENT_DEFINITIONS.length;
  const vocabMasteryPct =
    portfolio.vocabStats.total > 0
      ? Math.round((portfolio.vocabStats.mastered / portfolio.vocabStats.total) * 100)
      : 0;

  return (
    <div className="space-y-8 sv-fade-in">
      {/* Portfolio Snapshot Header */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#E9E2F2] bg-white p-5 space-y-1.5">
          <div className="text-xs text-[#655B78]">Most Improved Skill</div>
          {portfolio.mostImprovedSkill ? (
            <>
              <div className="font-display text-xl font-medium text-[#2A2338]">
                {portfolio.mostImprovedSkill.label}
              </div>
              <div className="text-xs text-[#734FA8] tabular-nums font-medium">
                +{portfolio.mostImprovedSkill.delta} pts since start · now {portfolio.mostImprovedSkill.current}
              </div>
            </>
          ) : (
            <>
              <div className="font-display text-lg text-[#2A2338]">Still calibrating</div>
              <div className="text-xs text-[#655B78]">
                Complete a chapter or review to track real skill growth.
              </div>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-[#E9E2F2] bg-white p-5 space-y-2">
          <div className="text-xs text-[#655B78]">Vocabulary Growth</div>
          <div className="font-display text-2xl font-medium text-[#2A2338] tabular-nums">
            {portfolio.vocabStats.mastered}{' '}
            <span className="text-sm font-sans font-normal text-[#655B78]">
              mastered of {portfolio.vocabStats.total}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-[#F3EFF9] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#734FA8] transition-all duration-300"
              style={{ width: `${vocabMasteryPct}%` }}
            />
          </div>
          <div className="text-xs text-[#655B78] tabular-nums">
            {portfolio.vocabStats.saved} saved for practice
          </div>
        </div>

        <div className="rounded-2xl border border-[#E9E2F2] bg-white p-5 space-y-1.5">
          <div className="text-xs text-[#655B78]">Creative Achievements</div>
          <div className="font-display text-2xl font-medium text-[#2A2338] tabular-nums">
            {unlockedCount}{' '}
            <span className="text-sm font-sans font-normal text-[#655B78]">
              / {totalBadges} earned
            </span>
          </div>
          <div className="text-xs text-[#655B78]">
            Rewarded for craft, imagery, voice, and consistency.
          </div>
        </div>
      </div>

      {/* Personal Writing Portfolio */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-medium text-[#2A2338]">
              Personal Writing Portfolio
            </h2>
            <p className="text-sm text-[#655B78]">
              Real excerpts drawn strictly from your saved story chapters and AI Mentor submissions.
            </p>
          </div>
          {onNavigate && !portfolio.firstSubmission && (
            <button
              type="button"
              onClick={() => onNavigate('journey')}
              className="text-xs font-medium text-[#734FA8] hover:text-[#5A3A8A] underline cursor-pointer self-start sm:self-auto"
            >
              Start Daily Story Journey
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* First Submission */}
          <article className="rounded-2xl border border-[#E9E2F2] bg-white p-5 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#655B78]">
                <span className="font-medium text-[#2A2338]">First Writing Submission</span>
                {portfolio.firstSubmission && (
                  <span>{formatDate(portfolio.firstSubmission.date)}</span>
                )}
              </div>
              {portfolio.firstSubmission ? (
                <>
                  <div className="text-xs text-[#734FA8]">{portfolio.firstSubmission.title}</div>
                  <p className="font-display text-sm text-[#2A2338] leading-relaxed italic">
                    “{truncateExcerpt(portfolio.firstSubmission.text)}”
                  </p>
                </>
              ) : (
                <p className="text-sm text-[#655B78] leading-relaxed">
                  Write your first story chapter or submit a passage in AI Writing Mentor to anchor the beginning of your portfolio.
                </p>
              )}
            </div>
          </article>

          {/* Most Recent Submission */}
          <article className="rounded-2xl border border-[#E9E2F2] bg-white p-5 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#655B78]">
                <span className="font-medium text-[#2A2338]">Most Recent Submission</span>
                {portfolio.mostRecentSubmission && (
                  <span>{formatDate(portfolio.mostRecentSubmission.date)}</span>
                )}
              </div>
              {portfolio.mostRecentSubmission ? (
                <>
                  <div className="text-xs text-[#734FA8]">
                    {portfolio.mostRecentSubmission.title}
                  </div>
                  <p className="font-display text-sm text-[#2A2338] leading-relaxed italic">
                    “{truncateExcerpt(portfolio.mostRecentSubmission.text)}”
                  </p>
                </>
              ) : (
                <p className="text-sm text-[#655B78] leading-relaxed">
                  Your latest reviewed writing will appear here so you can compare it beside your earliest work.
                </p>
              )}
            </div>
          </article>

          {/* Best Descriptive Paragraph */}
          <article className="rounded-2xl border border-[#E9E2F2] bg-white p-5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#2A2338] inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#734FA8]" />
                Best Descriptive Paragraph
              </span>
              {portfolio.bestDescriptive && (
                <span className="text-[#734FA8] font-medium tabular-nums">
                  {portfolio.bestDescriptive.indicator} craft indicator
                </span>
              )}
            </div>
            {portfolio.bestDescriptive ? (
              <>
                <div className="text-xs text-[#655B78]">{portfolio.bestDescriptive.title}</div>
                <p className="font-display text-sm text-[#2A2338] leading-relaxed italic">
                  “{truncateExcerpt(portfolio.bestDescriptive.text)}”
                </p>
              </>
            ) : (
              <p className="text-sm text-[#655B78] leading-relaxed">
                Earned automatically after your first evaluated passage or chapter.
              </p>
            )}
          </article>

          {/* Best Emotional Expression */}
          <article className="rounded-2xl border border-[#E9E2F2] bg-white p-5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#2A2338] inline-flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 text-[#B85D87]" />
                Best Emotional Expression
              </span>
              {portfolio.bestEmotional && (
                <span className="text-[#B85D87] font-medium tabular-nums">
                  {portfolio.bestEmotional.indicator} craft indicator
                </span>
              )}
            </div>
            {portfolio.bestEmotional ? (
              <>
                <div className="text-xs text-[#655B78]">{portfolio.bestEmotional.title}</div>
                <p className="font-display text-sm text-[#2A2338] leading-relaxed italic">
                  “{truncateExcerpt(portfolio.bestEmotional.text)}”
                </p>
              </>
            ) : (
              <p className="text-sm text-[#655B78] leading-relaxed">
                Highlights the passage where your character’s inner life resonates most clearly.
              </p>
            )}
          </article>
        </div>
      </section>

      {/* Creative Achievements Grid */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-medium text-[#2A2338]">
            Creative Achievement Badges
          </h2>
          <p className="text-sm text-[#655B78]">
            Unlocked solely through your real writing, imagery, dialogue, revisions, and steady practice.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ACHIEVEMENT_DEFINITIONS.map((def) => {
            const unlocked = unlockedMap.get(def.id);
            const Icon = BADGE_ICONS[def.id];
            return (
              <div
                key={def.id}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                  unlocked
                    ? 'bg-white border-[#C9B8E6]'
                    : 'bg-[#FAF8FC] border-[#E9E2F2] opacity-85'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                        unlocked
                          ? 'bg-[#F3EFF9] text-[#734FA8]'
                          : 'bg-[#EEE9F4] text-[#9B90AD]'
                      }`}
                    >
                      {unlocked ? <Icon className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                    </div>
                    <span className="text-[11px] text-[#655B78]">{def.category}</span>
                  </div>

                  <div>
                    <h3 className="font-medium text-sm text-[#2A2338]">{def.title}</h3>
                    <p className="text-xs text-[#655B78] mt-0.5 leading-relaxed">
                      {unlocked ? def.subtitle : def.criteria}
                    </p>
                  </div>
                </div>

                {unlocked ? (
                  <div className="pt-2.5 border-t border-[#F0EAF7] space-y-0.5">
                    <div className="text-[11px] font-medium text-[#734FA8]">
                      Earned {formatDate(unlocked.unlockedAt)}
                    </div>
                    {unlocked.evidence && (
                      <div className="text-[11px] text-[#655B78] leading-snug">
                        {unlocked.evidence}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="pt-2.5 border-t border-[#E9E2F2] text-[11px] text-[#8C80A2]">
                    Not yet earned
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Writing Milestones */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#734FA8]" />
          <h2 className="font-display text-xl font-medium text-[#2A2338]">Writing Milestones</h2>
        </div>

        {portfolio.milestones.length > 0 ? (
          <div className="rounded-2xl border border-[#E9E2F2] bg-white divide-y divide-[#F0EAF7]">
            {portfolio.milestones.map((m, idx) => (
              <div
                key={`${m.label}-${m.date}-${idx}`}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-5 py-3.5"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#2A2338]">{m.label}</div>
                  {m.detail && <div className="text-xs text-[#655B78]">{m.detail}</div>}
                </div>
                <div className="text-xs text-[#655B78] inline-flex items-center gap-1 shrink-0">
                  <Calendar className="w-3 h-3" />
                  {formatDate(m.date)}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E9E2F2] bg-[#FAF8FC] p-6 text-sm text-[#655B78]">
            Completed stories, weekly assessments, and newly unlocked achievement badges will appear here chronologically.
          </div>
        )}
      </section>
    </div>
  );
}
