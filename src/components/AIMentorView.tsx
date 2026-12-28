import { useState } from 'react';
import { AlertCircle, Feather, Loader2 } from 'lucide-react';
import {
  CachedSmartRecommendation,
  ComparisonRecord,
  MentorSession,
  StudioDraft,
  WritingEvaluation,
} from '../types/storyverse';
import { countWords, formatRelativeTime } from '../data/seedData';
import { requestMentorReview } from '../services/api';
import { FeedbackView } from './FeedbackView';
import { SentenceCoach } from './SentenceCoach';
import { SmartRecommendationCard } from './SmartRecommendationCard';
import { BeforeAfterComparison } from './BeforeAfterComparison';

interface AIMentorViewProps {
  sessions: MentorSession[];
  drafts: StudioDraft[];
  comparisons: ComparisonRecord[];
  weakSkillsList: string[];
  smartRecommendation?: CachedSmartRecommendation;
  smartRecLoading?: boolean;
  smartRecError?: string | null;
  onRefreshSmartRecommendation?: (sourceTitle: string, latestWriting: string) => void;
  onOpenVocabulary?: () => void;
  onSaveSession: (session: MentorSession, wordsDelta: number) => void;
}

const FOCUS_AREAS = [
  'All 9 Dimensions',
  'Grammar & Sentence Construction',
  'Vocabulary & Word Selection',
  'Emotional Expression',
  'Descriptive Writing',
  'Creativity & Originality',
  'Dialogue Writing',
  'Clarity & Coherence',
  'Story Structure & Pacing',
];

export function AIMentorView({
  sessions,
  drafts,
  comparisons,
  weakSkillsList,
  smartRecommendation,
  smartRecLoading = false,
  smartRecError = null,
  onRefreshSmartRecommendation,
  onOpenVocabulary,
  onSaveSession,
}: AIMentorViewProps) {
  const [tab, setTab] = useState<'coach' | 'comparisons'>('coach');
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('Literary Fiction');
  const [focus, setFocus] = useState(FOCUS_AREAS[0]);
  const [text, setText] = useState('');
  const [activeSession, setActiveSession] = useState<MentorSession | null>(sessions[0] ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    const trimmed = text.trim();
    if (countWords(trimmed) < 10) {
      setError('Share at least 10 words so your mentor can give detailed craft feedback.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const evaluation: WritingEvaluation = await requestMentorReview({
        title: title.trim() || 'Untitled Passage',
        genre,
        focus,
        text: trimmed,
        weakSkills: weakSkillsList,
      });
      const session: MentorSession = {
        id: `mentor-${Date.now()}`,
        title: title.trim() || 'Untitled Passage',
        genre,
        focus,
        submittedText: trimmed,
        evaluation,
        createdAt: new Date().toISOString(),
      };
      setActiveSession(session);
      onSaveSession(session, countWords(trimmed));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review your writing right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 sv-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-semibold text-[#2A2338]">AI Writing Mentor</h1>
          <p className="text-[15px] text-[#5D5371] max-w-2xl">
            Personalized coaching tuned to your growth areas
            {weakSkillsList.length > 0 ? ` (${weakSkillsList.join(', ')})` : ''}—never rewriting
            your story, always elevating your own voice.
          </p>
        </div>
        <div className="inline-flex rounded-xl bg-[#EFE9F7] p-1">
          <button
            onClick={() => setTab('coach')}
            className={`px-4 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap ${
              tab === 'coach' ? 'bg-white text-[#2A2338] shadow-sm' : 'text-[#655B78]'
            }`}
          >
            Mentor Review
          </button>
          <button
            onClick={() => setTab('comparisons')}
            className={`px-4 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap ${
              tab === 'comparisons' ? 'bg-white text-[#2A2338] shadow-sm' : 'text-[#655B78]'
            }`}
          >
            Before &amp; After ({comparisons.length})
          </button>
        </div>
      </div>

      {tab === 'comparisons' ? (
        <BeforeAfterComparison comparisons={comparisons} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Submission panel */}
          <section className="lg:col-span-5 bg-white border border-[#E9E2F2] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-xl font-medium text-[#2A2338]">
              Submit Writing for Coaching
            </h2>

            {drafts.length > 0 && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#6E6482]">
                  Import from Writing Studio
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const found = drafts.find((d) => d.id === e.target.value);
                    if (found) {
                      setTitle(found.title);
                      setText(found.plainText);
                    }
                  }}
                  className="w-full rounded-xl border border-[#E2D9EE] bg-[#FAF8FC] px-3 py-2 text-xs text-[#463C5A]"
                >
                  <option value="">Choose a draft to load...</option>
                  {drafts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title} ({d.wordCount} words)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title of your passage"
              className="w-full rounded-xl border border-[#E2D9EE] bg-[#FAF8FC] px-4 py-2.5 text-sm text-[#2A2338] focus:bg-white focus:border-[#734FA8] focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                placeholder="Genre"
                className="rounded-xl border border-[#E2D9EE] bg-[#FAF8FC] px-3 py-2 text-xs text-[#2A2338] focus:bg-white focus:border-[#734FA8] focus:outline-none"
              />
              <select
                value={focus}
                onChange={(e) => setFocus(e.target.value)}
                aria-label="Coaching focus"
                className="rounded-xl border border-[#E2D9EE] bg-[#FAF8FC] px-3 py-2 text-xs text-[#463C5A] focus:outline-none focus:border-[#734FA8]"
              >
                {FOCUS_AREAS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={9}
              placeholder="Paste a paragraph, scene, dialogue exchange, or excerpt here..."
              className="w-full rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] p-4 editorial-prose text-[15.5px] text-[#2A2338] placeholder:text-[#9C91AF] placeholder:font-sans focus:bg-white focus:border-[#734FA8] focus:outline-none"
            />

            <div className="flex items-center justify-between text-xs text-[#6E6482]">
              <span className="font-mono tabular-nums">{countWords(text)} words</span>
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
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#734FA8] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#5F3F90] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing Across 9 Dimensions...</span>
                </>
              ) : (
                <>
                  <Feather className="w-4 h-4" />
                  <span>Request Mentor Review</span>
                </>
              )}
            </button>

            {sessions.length > 0 && (
              <div className="pt-4 border-t border-[#F1EBF8] space-y-2">
                <h3 className="text-xs font-semibold text-[#5A3A8A]">Past Mentor Reviews</h3>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {sessions.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setActiveSession(s)}
                      className={`w-full text-left rounded-lg px-3 py-2 text-xs transition-colors ${
                        activeSession?.id === s.id
                          ? 'bg-[#F4EFFB] text-[#5A3A8A] font-medium'
                          : 'hover:bg-[#FAF8FC] text-[#554B6A]'
                      }`}
                    >
                      <div className="truncate">{s.title}</div>
                      <div className="text-[11px] text-[#837897]">
                        {s.focus} · {formatRelativeTime(s.createdAt)}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Feedback display */}
          <section className="lg:col-span-7">
            {activeSession ? (
              <div className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-8 space-y-6">
                <div className="pb-4 border-b border-[#F1EBF8]">
                  <div className="text-xs text-[#6E6482]">
                    {activeSession.genre} · Focus: {activeSession.focus} ·{' '}
                    {formatRelativeTime(activeSession.createdAt)}
                  </div>
                  <h2 className="font-display text-2xl font-medium text-[#2A2338] mt-1">
                    {activeSession.title}
                  </h2>
                </div>
                <FeedbackView evaluation={activeSession.evaluation} />
                {(smartRecommendation || smartRecLoading || smartRecError) && (
                  <div className="pt-4 border-t border-[#F1EBF8]">
                    <SmartRecommendationCard
                      cached={smartRecommendation}
                      loading={smartRecLoading}
                      error={smartRecError}
                      compact
                      onRefresh={
                        onRefreshSmartRecommendation
                          ? () =>
                              onRefreshSmartRecommendation(
                                activeSession.title,
                                activeSession.submittedText
                              )
                          : undefined
                      }
                      onOpenVocabulary={onOpenVocabulary}
                    />
                  </div>
                )}
                <div className="pt-6 border-t border-[#F1EBF8]">
                  <SentenceCoach
                    originalText={activeSession.submittedText}
                    genre={activeSession.genre}
                    storyContext={`Mentor review: ${activeSession.title} (focus: ${activeSession.focus})`}
                    title="Coach Individual Sentences"
                    applyLabel="Save Note"
                  />
                </div>
              </div>
            ) : (
              <div className="bg-white border border-[#E9E2F2] rounded-2xl p-10 text-center space-y-3">
                <Feather className="w-8 h-8 mx-auto text-[#B59FD6]" />
                <h3 className="font-display text-2xl font-medium text-[#2A2338]">
                  Your Mentor Desk Awaits
                </h3>
                <p className="text-sm text-[#6E6482] max-w-md mx-auto leading-relaxed">
                  Submit any piece of writing on the left—a scene, diary entry, dialogue exchange,
                  or draft excerpt—to receive structured feedback across all nine storytelling
                  skills.
                </p>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
