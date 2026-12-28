import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, Info, Loader2, Sparkles } from 'lucide-react';
import {
  ActivityItem,
  AppSection,
  ComparisonRecord,
  DailyWordPoint,
  EvolutionComparison,
  GameAttempt,
  MentorSession,
  MonthlyAssessment,
  ProgramDayProgress,
  SkillKey,
  SkillScores,
  Story,
  StoryVerseState,
  UserProfile,
  VocabWord,
  WeeklyAssessment,
} from '../types/storyverse';
import { ACHIEVEMENT_DEFINITIONS } from '../data/achievements';
import { SKILL_LABELS } from '../data/seedData';
import { fetchPersonalizedRecommendations } from '../services/api';
import { AdaptiveIntelligenceView } from './AdaptiveIntelligenceView';
import { MonthlyAssessmentView } from './MonthlyAssessmentView';
import { WeeklyAssessmentView } from './WeeklyAssessmentView';
import { WritingPortfolioView } from './WritingPortfolioView';

interface ProgressAnalyticsViewProps {
  profile: UserProfile;
  skills: SkillScores;
  stories: Story[];
  vocab: VocabWord[];
  gameAttempts: GameAttempt[];
  mentorSessions: MentorSession[];
  comparisons: ComparisonRecord[];
  programProgress: Record<number, ProgramDayProgress>;
  weeklyAssessments: WeeklyAssessment[];
  wordHistory: DailyWordPoint[];
  activities: ActivityItem[];
  totalWordsWritten: number;
  state: StoryVerseState;
  initialTab?: 'overview' | 'intelligence' | 'assessments' | 'monthly' | 'portfolio';
  onSaveAssessment: (assessment: WeeklyAssessment) => void;
  onSaveMonthlyAssessment: (assessment: MonthlyAssessment) => void;
  onSaveEvolutionComparison: (comparison: EvolutionComparison) => void;
  onNavigate?: (section: AppSection) => void;
}

export function ProgressAnalyticsView({
  profile,
  skills,
  stories,
  vocab,
  gameAttempts,
  mentorSessions,
  comparisons,
  programProgress,
  weeklyAssessments,
  wordHistory,
  activities,
  totalWordsWritten,
  state,
  initialTab = 'overview',
  onSaveAssessment,
  onSaveMonthlyAssessment,
  onSaveEvolutionComparison,
  onNavigate,
}: ProgressAnalyticsViewProps) {
  const [tab, setTab] = useState<'overview' | 'intelligence' | 'assessments' | 'monthly' | 'portfolio'>(
    initialTab
  );
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<{
    summary: string;
    recommendations: Array<{ title: string; reason: string; actionArea: string }>;
  } | null>(null);

  const completedStories = stories.filter((s) => s.status === 'completed').length;
  const vocabLearned = vocab.filter((w) => w.mastered || w.saved).length;
  const vocabUsed = vocab.filter((w) => w.mastered || w.usedInWriting).length;
  const programCompleted = Object.values(programProgress).filter((p) => Boolean(p.completedAt)).length;
  const activeDaysLast7 = wordHistory.filter((p) => p.words > 0).length;
  const totalSessions =
    stories.reduce((sum, s) => sum + s.chapters.filter((c) => c.originalWriting.trim()).length, 0) +
    gameAttempts.length +
    mentorSessions.length +
    programCompleted;

  // Build real timeline of earliest vs. most recent writing excerpts
  const writingTimeline = useMemo(() => {
    const entries: Array<{ title: string; text: string; createdAt: string; label: string }> = [];
    stories.forEach((s) => {
      s.chapters.forEach((c) => {
        const text =
          c.acceptedVersion === 'improved' && c.improvedWriting
            ? c.improvedWriting
            : c.originalWriting;
        if (text && text.trim().length > 20) {
          entries.push({
            title: `${s.title} · Ch. ${c.number}`,
            text: text.trim(),
            createdAt: c.completedAt || s.updatedAt,
            label: 'Story Chapter',
          });
        }
      });
    });
    mentorSessions.forEach((m) => {
      if (m.submittedText.trim().length > 20) {
        entries.push({
          title: m.title,
          text: m.submittedText.trim(),
          createdAt: m.createdAt,
          label: 'Mentor Review',
        });
      }
    });
    entries.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    if (entries.length < 2) return null;
    return {
      earliest: entries[0],
      latest: entries[entries.length - 1],
    };
  }, [stories, mentorSessions]);

  const skillData = (Object.keys(SKILL_LABELS) as SkillKey[]).map((key) => ({
    skill: SKILL_LABELS[key]
      .replace('Construction', 'Craft')
      .replace('Expression', 'Expr.')
      .replace(' & Coherence', '')
      .replace(' Writing', ''),
    fullName: SKILL_LABELS[key],
    score: Math.round(skills[key]),
  }));

  const handleLoadRecommendations = async () => {
    setError(null);
    setLoading(true);
    try {
      const result = await fetchPersonalizedRecommendations({
        skills,
        stats: {
          streak: profile.streak,
          storiesCompleted: completedStories,
          wordsWritten: totalWordsWritten,
          totalSessions,
          dailyConsistencyLast7: `${activeDaysLast7}/7 days`,
          vocabLearned,
          vocabUsed,
          gamesCompleted: gameAttempts.length,
          programDaysCompleted: programCompleted,
          comparisonsSaved: comparisons.length,
        },
        recentActivities: activities.slice(0, 8).map((a) => `${a.title} (${a.detail})`),
      });
      setRecommendations(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load recommendations.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 sv-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-semibold text-[#2A2338]">
            Progress &amp; Analytics
          </h1>
          <p className="text-[15px] text-[#5D5371]">
            Real metrics from your writing history, weekly assessments, and evolving skills.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 max-w-full">
          <div className="inline-flex rounded-xl bg-[#EFE9F7] p-1 overflow-x-auto max-w-full">
            <button
              onClick={() => setTab('overview')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap ${
                tab === 'overview' ? 'bg-white text-[#2A2338] shadow-sm' : 'text-[#655B78]'
              }`}
            >
              Overview
            </button>
            <button
              onClick={() => setTab('intelligence')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap ${
                tab === 'intelligence' ? 'bg-white text-[#2A2338] shadow-sm' : 'text-[#655B78]'
              }`}
            >
              Intelligence
            </button>
            <button
              onClick={() => setTab('assessments')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap ${
                tab === 'assessments' ? 'bg-white text-[#2A2338] shadow-sm' : 'text-[#655B78]'
              }`}
            >
              Weekly ({weeklyAssessments.length})
            </button>
            <button
              onClick={() => setTab('monthly')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap ${
                tab === 'monthly' ? 'bg-white text-[#2A2338] shadow-sm' : 'text-[#655B78]'
              }`}
            >
              Monthly ({(state.monthlyAssessments ?? []).length})
            </button>
            <button
              onClick={() => setTab('portfolio')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap ${
                tab === 'portfolio' ? 'bg-white text-[#2A2338] shadow-sm' : 'text-[#655B78]'
              }`}
            >
              Portfolio ({(state.unlockedAchievements ?? []).length}/
              {ACHIEVEMENT_DEFINITIONS.length})
            </button>
          </div>
          {tab === 'overview' && (
            <button
              onClick={handleLoadRecommendations}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#734FA8] px-4 py-2 text-xs font-medium text-white hover:bg-[#5F3F90] disabled:opacity-60 whitespace-nowrap"
            >
              {loading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>Get AI Coaching Focus</span>
            </button>
          )}
        </div>
      </div>

      {tab === 'assessments' ? (
        <WeeklyAssessmentView
          assessments={weeklyAssessments}
          skills={skills}
          onSaveAssessment={onSaveAssessment}
        />
      ) : tab === 'monthly' ? (
        <MonthlyAssessmentView
          state={state}
          onSaveAssessment={onSaveMonthlyAssessment}
        />
      ) : tab === 'intelligence' ? (
        <AdaptiveIntelligenceView
          state={state}
          onSaveComparison={onSaveEvolutionComparison}
          onNavigate={onNavigate}
        />
      ) : tab === 'portfolio' ? (
        <WritingPortfolioView state={state} onNavigate={onNavigate} />
      ) : (
        <>
          {/* Gentle transparency notice */}
          <div className="rounded-xl bg-[#F4EFFB] px-4 py-3 flex items-start gap-2.5 text-xs leading-relaxed text-[#4E4068]">
            <Info className="w-4 h-4 text-[#734FA8] shrink-0 mt-0.5" />
            <span>
              Creativity and writing scores are approximate learning indicators generated to help
              you notice patterns and celebrate growth—not objective grades of your voice.
            </span>
          </div>

          {/* Summary Metrics */}
          <section className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
            {[
              { label: 'Writing Sessions', value: String(totalSessions) },
              { label: 'Words Written', value: totalWordsWritten.toLocaleString() },
              { label: 'Stories Done', value: String(completedStories) },
              { label: '7-Day Consistency', value: `${activeDaysLast7}/7d` },
              { label: 'Vocab Learned / Used', value: `${vocabLearned}/${vocabUsed}` },
              { label: '30-Day Program', value: `${programCompleted}/30` },
            ].map((stat) => (
              <div key={stat.label} className="bg-white border border-[#E9E2F2] rounded-2xl p-4">
                <div className="text-[11.5px] text-[#6E6482]">{stat.label}</div>
                <div className="mt-1.5 font-display text-xl sm:text-2xl font-semibold text-[#2A2338] tabular-nums">
                  {stat.value}
                </div>
              </div>
            ))}
          </section>

          {error && (
            <div className="rounded-xl border border-[#E7C2CF] bg-[#FDF3F6] p-4 flex items-start gap-2.5 text-sm text-[#84304E]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {recommendations && (
            <section className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-7 space-y-5">
              <div className="space-y-1">
                <h2 className="font-display text-xl font-medium text-[#2A2338]">
                  Personalized Next Steps
                </h2>
                <p className="text-sm text-[#524866]">{recommendations.summary}</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {recommendations.recommendations.map((rec, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-[#FAF8FC] border border-[#EAE2F3] p-4 space-y-1.5"
                  >
                    <div className="text-xs font-semibold text-[#734FA8]">{rec.actionArea}</div>
                    <div className="font-medium text-sm text-[#2A2338]">{rec.title}</div>
                    <p className="text-xs leading-relaxed text-[#5D5371]">{rec.reason}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Early vs. Recent Writing Timeline */}
          {writingTimeline && (
            <section className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-7 space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-xl font-medium text-[#2A2338]">
                  Early vs. Recent Writing Timeline
                </h2>
                <span className="text-xs text-[#6E6482]">
                  {comparisons.length} saved Before &amp; After comparison
                  {comparisons.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="rounded-xl bg-[#FAF8FC] border border-[#EAE2F3] p-4 space-y-2">
                  <div className="text-xs font-semibold text-[#6E6482]">
                    Earlier Writing · {writingTimeline.earliest.title}
                  </div>
                  <p className="editorial-prose text-[15px] text-[#4E4462] line-clamp-5">
                    “{writingTimeline.earliest.text}”
                  </p>
                </div>
                <div className="rounded-xl bg-[#F6F1FC] border border-[#D4C3EC] p-4 space-y-2">
                  <div className="text-xs font-semibold text-[#5A3A8A]">
                    More Recent · {writingTimeline.latest.title}
                  </div>
                  <p className="editorial-prose text-[15px] text-[#2A2338] line-clamp-5">
                    “{writingTimeline.latest.text}”
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-[#E9E2F2] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-xl font-medium text-[#2A2338]">
                9-Skill Creative Profile
              </h2>
              <div className="h-[310px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={skillData} outerRadius="70%">
                    <PolarGrid stroke="#E5DCF2" />
                    <PolarAngleAxis dataKey="skill" tick={{ fill: '#5B5070', fontSize: 11 }} />
                    <PolarRadiusAxis
                      angle={30}
                      domain={[0, 100]}
                      tick={{ fill: '#9488AA', fontSize: 10 }}
                    />
                    <Radar
                      name="Skill indicator"
                      dataKey="score"
                      stroke="#734FA8"
                      fill="#9D70C6"
                      fillOpacity={0.35}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #E9E2F2',
                        fontSize: '12px',
                      }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-[#E9E2F2] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-xl font-medium text-[#2A2338]">
                Words Written (Last 7 Days)
              </h2>
              <div className="h-[310px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={wordHistory} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="svWordsFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#734FA8" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#734FA8" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F0E9F7" />
                    <XAxis dataKey="label" tick={{ fill: '#6E6482', fontSize: 12 }} />
                    <YAxis tick={{ fill: '#6E6482', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #E9E2F2',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="words"
                      stroke="#734FA8"
                      strokeWidth={2.5}
                      fill="url(#svWordsFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Horizontal Skill Breakdown */}
          <div className="bg-white border border-[#E9E2F2] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-xl font-medium text-[#2A2338]">
              Skill-by-Skill Breakdown
            </h2>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={skillData}
                  layout="vertical"
                  margin={{ top: 5, right: 24, left: 40, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0E9F7" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: '#6E6482', fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="fullName"
                    width={145}
                    tick={{ fill: '#463C5A', fontSize: 12 }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E9E2F2',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="score" fill="#8C64C4" radius={[0, 8, 8, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
