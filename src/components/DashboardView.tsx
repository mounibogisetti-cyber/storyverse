import {
  ArrowRight,
  Award,
  BookMarked,
  CalendarDays,
  Check,
  ClipboardCheck,
  Compass,
  PenTool,
} from 'lucide-react';
import {
  ActivityItem,
  AppSection,
  CachedSmartRecommendation,
  DailyMission,
  ScenarioTemplate,
  SkillKey,
  SkillScores,
  Story,
  UserProfile,
} from '../types/storyverse';
import {
  SKILL_LABELS,
  STUDIO_HERO_IMAGE,
  formatRelativeTime,
  getLevelInfo,
} from '../data/seedData';
import { SafeImage } from './SafeImage';
import { SmartRecommendationCard } from './SmartRecommendationCard';

interface DashboardViewProps {
  profile: UserProfile;
  skills: SkillScores;
  stories: Story[];
  activeStory: Story | null;
  todayScenario: ScenarioTemplate;
  weakestSkill: SkillKey;
  programDaysCompleted: number;
  weeklyAssessmentsCount: number;
  missions: DailyMission[];
  activities: ActivityItem[];
  totalWordsWritten: number;
  unlockedBadgesCount: number;
  totalBadgesCount: number;
  smartRecommendation?: CachedSmartRecommendation;
  onNavigate: (section: AppSection) => void;
  onOpenProgram: () => void;
  onOpenAssessment: () => void;
  onOpenPortfolio: () => void;
  onStartScenario: (scenario: ScenarioTemplate) => void;
  onContinueStory: (storyId: string) => void;
  onToggleMission: (missionId: string) => void;
}

export function DashboardView({
  profile,
  skills,
  stories,
  activeStory,
  todayScenario,
  weakestSkill,
  programDaysCompleted,
  weeklyAssessmentsCount,
  missions,
  activities,
  totalWordsWritten,
  unlockedBadgesCount,
  totalBadgesCount,
  smartRecommendation,
  onNavigate,
  onOpenProgram,
  onOpenAssessment,
  onOpenPortfolio,
  onStartScenario,
  onContinueStory,
  onToggleMission,
}: DashboardViewProps) {
  const levelInfo = getLevelInfo(profile.xp);
  const completedStories = stories.filter((s) => s.status === 'completed').length;
  const missionsDone = missions.filter((m) => m.completed).length;

  const skillKeys: SkillKey[] = [
    'storytelling',
    'descriptiveWriting',
    'emotionalExpression',
    'dialogueWriting',
    'vocabulary',
    'creativity',
    'sentenceConstruction',
    'clarity',
    'grammar',
  ];

  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  })();

  return (
    <div className="space-y-8 sv-fade-in">
      {/* Split Editorial Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between bg-white border border-[#E9E2F2] rounded-2xl p-7 sm:p-9">
          <div className="space-y-4">
            <div className="text-xs font-medium text-[#734FA8]">
              {greeting}, {profile.name || 'Writer'} · {levelInfo.title} · Focus:{' '}
              {SKILL_LABELS[weakestSkill]}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#2A2338] leading-[1.16] text-balance">
              Today’s story is waiting for your voice.
            </h1>
            <p className="text-[15px] leading-relaxed text-[#5D5371] max-w-xl">
              {todayScenario.title} — {todayScenario.tagline} Shape every chapter with your choices,
              refine with Before &amp; After coaching, and build lasting creative confidence.
            </p>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              onClick={() => onStartScenario(todayScenario)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#734FA8] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#5F3F90] transition-colors whitespace-nowrap shrink-0"
            >
              <Compass className="w-4 h-4" />
              <span>Start Today’s Story</span>
            </button>

            {activeStory && (
              <button
                onClick={() => onContinueStory(activeStory.id)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#DED4ED] bg-[#FAF8FC] px-5 py-2.5 text-sm font-medium text-[#4B3B66] hover:bg-[#F1EAF9] transition-colors whitespace-nowrap shrink-0"
              >
                <BookMarked className="w-4 h-4" />
                <span>Continue “{activeStory.title}”</span>
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-[#E9E2F2] min-h-[260px] lg:min-h-0">
          <SafeImage
            src={todayScenario.imageUrl || STUDIO_HERO_IMAGE}
            alt={todayScenario.title}
            fallbackTitle={todayScenario.title}
            className="w-full h-full object-cover lg:absolute lg:inset-0"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#241B35]/85 via-[#241B35]/30 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 text-white space-y-1.5">
            <div className="text-xs text-[#E7DDF8]">
              Daily Challenge · {todayScenario.genre} · {todayScenario.targetChapters} chapters
            </div>
            <div className="font-display text-2xl font-medium leading-tight">
              {todayScenario.title}
            </div>
            <button
              onClick={() => onStartScenario(todayScenario)}
              className="pt-1 inline-flex items-center gap-1.5 text-xs font-medium text-[#F5EEFD] hover:text-white underline underline-offset-4"
            >
              Open Chapter 1
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Quiet KPI strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <div className="bg-white border border-[#E9E2F2] rounded-2xl p-5">
          <div className="text-xs text-[#6E6482]">Writing Level</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-display text-2xl font-semibold text-[#2A2338] tabular-nums">
              Lv. {levelInfo.level}
            </span>
            <span className="text-xs text-[#734FA8] font-mono tabular-nums">{profile.xp} XP</span>
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-[#EFE9F7] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#734FA8] transition-all duration-300"
              style={{ width: `${levelInfo.progressPercent}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-[#E9E2F2] rounded-2xl p-5">
          <div className="text-xs text-[#6E6482]">Daily Writing Streak</div>
          <div className="mt-1.5 font-display text-2xl font-semibold text-[#2A2338] tabular-nums">
            {profile.streak} {profile.streak === 1 ? 'day' : 'days'}
          </div>
          <div className="mt-2 text-xs text-[#746988]">Goal: {profile.dailyWordGoal} words/day</div>
        </div>

        <div className="bg-white border border-[#E9E2F2] rounded-2xl p-5">
          <div className="text-xs text-[#6E6482]">Stories Completed</div>
          <div className="mt-1.5 font-display text-2xl font-semibold text-[#2A2338] tabular-nums">
            {completedStories}
          </div>
          <div className="mt-2 text-xs text-[#746988]">
            {stories.filter((s) => s.status === 'in_progress').length} currently in progress
          </div>
        </div>

        <div className="bg-white border border-[#E9E2F2] rounded-2xl p-5">
          <div className="text-xs text-[#6E6482]">Total Words Written</div>
          <div className="mt-1.5 font-display text-2xl font-semibold text-[#2A2338] tabular-nums">
            {totalWordsWritten.toLocaleString()}
          </div>
          <div className="mt-2 text-xs text-[#746988]">Across stories, studio &amp; practice</div>
        </div>
      </section>

      {/* Guided Programs & Portfolio Quick Access Row */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <button
          onClick={onOpenProgram}
          className="text-left bg-white border border-[#E9E2F2] hover:border-[#C5B2E0] rounded-2xl p-6 flex items-center justify-between gap-4 transition-colors cursor-pointer"
        >
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#734FA8] flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5" />
              30-Day Writing Program
            </div>
            <div className="font-display text-xl font-medium text-[#2A2338]">
              Day {Math.min(30, programDaysCompleted + 1)} of 30
            </div>
            <div className="text-xs text-[#6E6482]">
              {programDaysCompleted} days completed · Catch up anytime
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-[#734FA8] shrink-0" />
        </button>

        <button
          onClick={onOpenAssessment}
          className="text-left bg-white border border-[#E9E2F2] hover:border-[#C5B2E0] rounded-2xl p-6 flex items-center justify-between gap-4 transition-colors cursor-pointer"
        >
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#9E466E] flex items-center gap-1.5">
              <ClipboardCheck className="w-3.5 h-3.5" />
              Weekly Writing Assessment
            </div>
            <div className="font-display text-xl font-medium text-[#2A2338]">
              Week {weeklyAssessmentsCount + 1} Check-In
            </div>
            <div className="text-xs text-[#6E6482]">
              {weeklyAssessmentsCount} completed · Track real growth
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-[#9E466E] shrink-0" />
        </button>

        <button
          onClick={onOpenPortfolio}
          className="text-left bg-white border border-[#E9E2F2] hover:border-[#C5B2E0] rounded-2xl p-6 flex items-center justify-between gap-4 transition-colors cursor-pointer"
        >
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#56739C] flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" />
              Portfolio &amp; Badges
            </div>
            <div className="font-display text-xl font-medium text-[#2A2338] tabular-nums">
              {unlockedBadgesCount} / {totalBadgesCount} Earned
            </div>
            <div className="text-xs text-[#6E6482]">
              Best moments, skill delta &amp; milestones
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-[#56739C] shrink-0" />
        </button>
      </section>

      {smartRecommendation && (
        <SmartRecommendationCard
          cached={smartRecommendation}
          compact
          onOpenVocabulary={() => onNavigate('vocabulary')}
        />
      )}

      {/* Main Content Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Daily mission checklist */}
          <div className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-7">
            <div className="flex items-baseline justify-between gap-2 mb-4">
              <h2 className="font-display text-xl font-medium text-[#2A2338]">Daily Missions</h2>
              <span className="text-xs text-[#6E6482] tabular-nums">
                {missionsDone} of {missions.length} complete
              </span>
            </div>
            <div className="divide-y divide-[#F1EBF8]">
              {missions.map((mission) => (
                <div
                  key={mission.id}
                  className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-4"
                >
                  <button
                    onClick={() => onToggleMission(mission.id)}
                    className="flex items-center gap-3 text-left flex-1 min-w-0 group"
                  >
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        mission.completed
                          ? 'bg-[#734FA8] border-[#734FA8] text-white'
                          : 'border-[#CFC3E2] bg-white group-hover:border-[#734FA8]'
                      }`}
                    >
                      {mission.completed && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <span
                      className={`text-[14px] ${
                        mission.completed
                          ? 'text-[#8B80A0] line-through'
                          : 'text-[#352D46] group-hover:text-[#5A3A8A]'
                      }`}
                    >
                      {mission.label}
                    </span>
                  </button>
                  <button
                    onClick={() => onNavigate(mission.section)}
                    className="text-xs font-medium text-[#734FA8] hover:text-[#4F327D] whitespace-nowrap shrink-0"
                  >
                    Open
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Recent writing activity */}
          <div className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-7">
            <div className="flex items-baseline justify-between gap-2 mb-4">
              <h2 className="font-display text-xl font-medium text-[#2A2338]">
                Recent Writing Activity
              </h2>
              <button
                onClick={() => onNavigate('studio')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#734FA8] hover:text-[#4F327D]"
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>Quick freewrite</span>
              </button>
            </div>
            {activities.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <p className="font-display text-lg text-[#3D3352]">Your journal is ready.</p>
                <p className="text-sm text-[#746988] max-w-sm mx-auto">
                  Start today’s story chapter, try Day 1 of the 30-Day Program, or write in Writing
                  Studio to begin tracking your journey.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#F1EBF8]">
                {activities.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-baseline justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="text-[14px] font-medium text-[#2E263E] truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-[#746988] truncate mt-0.5">{item.detail}</div>
                    </div>
                    <div className="text-xs text-[#837897] whitespace-nowrap shrink-0 tabular-nums">
                      {item.xp ? `+${item.xp} XP · ` : ''}
                      {formatRelativeTime(item.timestamp)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column: 9-Skill Progress */}
        <div className="lg:col-span-5 bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-7 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-medium text-[#2A2338]">
              Creative Skill Progress
            </h2>
            <button
              onClick={() => onNavigate('analytics')}
              className="text-xs font-medium text-[#734FA8] hover:text-[#4F327D] whitespace-nowrap"
            >
              View analytics
            </button>
          </div>

          <div className="space-y-3.5">
            {skillKeys.map((key) => {
              const value = Math.round(skills[key]);
              return (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-medium text-[#3F3652]">{SKILL_LABELS[key]}</span>
                    <span className="font-mono text-xs text-[#6E6482] tabular-nums">{value}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#F1EBF8] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#7D57B5] via-[#9D70C6] to-[#C2789A] transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(8, value))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <p className="pt-3 border-t border-[#F1EBF8] text-xs leading-relaxed text-[#746988]">
            Skill bars are approximate learning indicators updated from your submitted chapters,
            mentorship reviews, and creative games.
          </p>
        </div>
      </section>
    </div>
  );
}
