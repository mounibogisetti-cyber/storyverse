import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Loader2,
  Plus,
  Send,
} from 'lucide-react';
import { StoryVerseState, VocabWord } from '../types/storyverse';
import { buildVocabularyIntelligence } from '../utils/writingIntelligence';
import { checkVocabSentence, generateVocabWord } from '../services/api';

interface VocabularyLabViewProps {
  words: VocabWord[];
  state?: StoryVerseState;
  onToggleSave: (wordId: string) => void;
  onMarkMastered: (wordId: string, xpEarned: number) => void;
  onAddWord: (word: VocabWord) => void;
}

type FilterTab = 'All' | 'Descriptive' | 'Emotional' | 'Metaphors & Similes' | 'Saved';

export function VocabularyLabView({
  words,
  state,
  onToggleSave,
  onMarkMastered,
  onAddWord,
}: VocabularyLabViewProps) {
  const [filter, setFilter] = useState<FilterTab>('All');
  const [mode, setMode] = useState<'explore' | 'quiz' | 'intelligence'>('explore');
  const vocabIntel = useMemo(
    () => (state ? buildVocabularyIntelligence(state) : null),
    [state]
  );
  const [selectedWordId, setSelectedWordId] = useState<string>(
    words.find((w) => w.isWordOfDay)?.id ?? words[0]?.id ?? ''
  );
  const [sentence, setSentence] = useState('');
  const [checkResult, setCheckResult] = useState<{
    usedNaturally: boolean;
    feedback: string;
    nuanceTip: string;
    polishedExample: string;
    xpEarned: number;
  } | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Quiz state
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizAnswer, setQuizAnswer] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);

  const wordOfDay = words.find((w) => w.isWordOfDay) ?? words[0];
  const filteredWords = useMemo(() => {
    if (filter === 'All') return words;
    if (filter === 'Saved') return words.filter((w) => w.saved);
    return words.filter((w) => w.category === filter);
  }, [words, filter]);

  const activeWord = words.find((w) => w.id === selectedWordId) ?? filteredWords[0] ?? wordOfDay;

  const quizQuestion = useMemo(() => {
    if (words.length < 3) return null;
    const target = words[quizIndex % words.length];
    const distractors = words
      .filter((w) => w.id !== target.id)
      .slice(0, 3)
      .map((w) => w.word);
    const options = [target.word, ...distractors].sort((a, b) => a.localeCompare(b));
    return { target, options };
  }, [words, quizIndex]);

  const handleGenerateWord = async () => {
    setError(null);
    setLoading('generate');
    try {
      const cat = filter === 'Saved' || filter === 'All' ? 'Descriptive' : filter;
      const generated = await generateVocabWord({
        category: cat,
        existingWords: words.map((w) => w.word),
      });
      const validCategories: Array<VocabWord['category']> = [
        'Descriptive',
        'Emotional',
        'Metaphors & Similes',
        'Contextual',
      ];
      const normalizedCat = validCategories.includes(generated.category as VocabWord['category'])
        ? (generated.category as VocabWord['category'])
        : 'Descriptive';
      const newWord: VocabWord = {
        ...generated,
        id: `vocab-${Date.now()}`,
        category: normalizedCat,
        saved: true,
        mastered: false,
      };
      onAddWord(newWord);
      setSelectedWordId(newWord.id);
      setCheckResult(null);
      setSentence('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate a new word.');
    } finally {
      setLoading(null);
    }
  };

  const handleCheckSentence = async () => {
    if (!activeWord) return;
    if (sentence.trim().length < 6) {
      setError('Write a complete sentence using the word.');
      return;
    }
    setError(null);
    setLoading('check');
    try {
      const result = await checkVocabSentence({
        word: activeWord.word,
        sentence: sentence.trim(),
      });
      setCheckResult(result);
      if (result.usedNaturally) {
        onMarkMastered(activeWord.id, result.xpEarned || 25);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check your sentence.');
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-semibold text-[#2A2338]">Vocabulary Lab</h1>
          <p className="text-[15px] text-[#5D5371] max-w-2xl">
            Learn expressive words through real storytelling nuance, metaphors, and live sentence
            challenges.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex rounded-xl bg-[#EFE9F7] p-1 overflow-x-auto max-w-full">
            <button
              onClick={() => setMode('explore')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                mode === 'explore' ? 'bg-white text-[#2A2338] shadow-sm' : 'text-[#655B78]'
              }`}
            >
              Explore &amp; Practice
            </button>
            <button
              onClick={() => {
                setMode('quiz');
                setQuizAnswer(null);
              }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                mode === 'quiz' ? 'bg-white text-[#2A2338] shadow-sm' : 'text-[#655B78]'
              }`}
            >
              Quiz Mode
            </button>
            {vocabIntel && (
              <button
                onClick={() => setMode('intelligence')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'intelligence' ? 'bg-white text-[#2A2338] shadow-sm' : 'text-[#655B78]'
                }`}
              >
                Vocab Intelligence
              </button>
            )}
          </div>
          <button
            onClick={handleGenerateWord}
            disabled={loading === 'generate'}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#734FA8] px-4 py-2 text-xs font-medium text-white hover:bg-[#5F3F90] disabled:opacity-60 whitespace-nowrap"
          >
            {loading === 'generate' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>New AI Word</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#E7C2CF] bg-[#FDF3F6] p-4 flex items-start gap-2.5 text-sm text-[#84304E]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {mode === 'intelligence' && vocabIntel ? (
        <div className="space-y-6 sv-fade-in">
          <div className="rounded-2xl border border-[#D8CBEB] bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[#734FA8]">
                Recommended Category · {vocabIntel.recommendedFocusCategory}
              </div>
              <h2 className="font-display text-xl font-medium text-[#2A2338]">
                Words Tailored to Your Actual Writing Habits
              </h2>
              <p className="text-sm text-[#5D5371]">{vocabIntel.recommendedReason}</p>
            </div>
            <button
              onClick={() => {
                setFilter(
                  vocabIntel.recommendedFocusCategory === 'Contextual'
                    ? 'All'
                    : vocabIntel.recommendedFocusCategory
                );
                setMode('explore');
              }}
              className="rounded-xl bg-[#734FA8] px-4 py-2 text-xs font-medium text-white hover:bg-[#5F3F90] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Explore {vocabIntel.recommendedFocusCategory}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-[#E9E2F2] bg-white p-5 space-y-2.5">
              <h3 className="font-display text-base font-medium text-[#2A2338]">
                Frequently Used Words
              </h3>
              {vocabIntel.frequentlyUsed.length > 0 ? (
                <p className="text-xs sm:text-sm text-[#463C5A] leading-relaxed">
                  {vocabIntel.frequentlyUsed.map((w) => `${w.word} (${w.count}×)`).join(' · ')}
                </p>
              ) : (
                <p className="text-xs text-[#655B78]">
                  Write a few chapters or drafts to surface repeated words from your prose.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-[#E9E2F2] bg-white p-5 space-y-2.5">
              <h3 className="font-display text-base font-medium text-[#2A2338]">
                Applied in Your Stories
              </h3>
              {vocabIntel.appliedInStories.length > 0 ? (
                <ul className="space-y-1 text-xs sm:text-sm text-[#463C5A]">
                  {vocabIntel.appliedInStories.map((item, idx) => (
                    <li key={idx}>
                      <span className="font-medium text-[#2A2338]">{item.word}</span> — used{' '}
                      {item.count}× in “{item.storyTitle}”
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#655B78]">
                  No Vocabulary Lab words spotted inside story chapters yet. Try weaving a saved
                  word into your next chapter.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-[#E9E2F2] bg-white p-5 space-y-2.5">
              <h3 className="font-display text-base font-medium text-[#2A2338]">
                Saved But Rarely Used
              </h3>
              {vocabIntel.rarelyUsedSaved.length > 0 ? (
                <p className="text-xs sm:text-sm text-[#463C5A] leading-relaxed">
                  {vocabIntel.rarelyUsedSaved.join(' · ')}
                </p>
              ) : (
                <p className="text-xs text-[#655B78]">
                  All saved words have either been applied or none are saved yet.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-[#E9E2F2] bg-white p-5 space-y-2.5">
              <h3 className="font-display text-base font-medium text-[#2A2338]">
                Recently Learned &amp; Practiced
              </h3>
              {vocabIntel.recentlyLearned.length > 0 ? (
                <p className="text-xs sm:text-sm text-[#463C5A] leading-relaxed">
                  {vocabIntel.recentlyLearned
                    .map((w) => `${w.word}${w.mastered ? ' ✓' : ''}`)
                    .join(' · ')}
                </p>
              ) : (
                <p className="text-xs text-[#655B78]">
                  Practice words in the sentence challenge to grow this list.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E9E2F2] bg-white p-5 space-y-2.5">
            <h3 className="font-display text-base font-medium text-[#2A2338]">
              Phrasing &amp; Usage Notes from Feedback
            </h3>
            {vocabIntel.flaggedUsage.length > 0 ? (
              <div className="divide-y divide-[#F0EAF7]">
                {vocabIntel.flaggedUsage.map((f, idx) => (
                  <div key={idx} className="py-2.5 first:pt-0 last:pb-0 text-xs">
                    <span className="font-medium text-[#9E466E]">“{f.wordOrPhrase}”</span>{' '}
                    <span className="text-[#655B78]">· {f.sourceTitle}</span>
                    <div className="text-[#463C5A] mt-0.5">{f.note}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#655B78]">
                Phrases flagged in your chapter evaluations or AI Mentor reviews will appear here
                so you can replace flat expressions over time.
              </p>
            )}
          </div>
        </div>
      ) : mode === 'quiz' && quizQuestion ? (
        <div className="max-w-2xl mx-auto bg-white border border-[#E9E2F2] rounded-2xl p-7 sm:p-9 space-y-6">
          <div className="flex items-center justify-between text-xs text-[#6E6482]">
            <span>Vocabulary Quiz · Question {(quizIndex % words.length) + 1}</span>
            <span className="font-mono tabular-nums">Score: {quizScore}</span>
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-medium text-[#2A2338]">
              Which word best matches this definition?
            </h2>
            <p className="rounded-xl bg-[#F4EFFB] p-5 text-[16px] text-[#352C47] leading-relaxed">
              “{quizQuestion.target.definition}”
            </p>
            <p className="text-xs text-[#746988] italic">{quizQuestion.target.nuanceNote}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {quizQuestion.options.map((opt) => {
              const isCorrect = opt === quizQuestion.target.word;
              const isPicked = quizAnswer === opt;
              let style = 'border-[#E6DCF3] bg-[#FAF8FC] hover:border-[#C2AFDF]';
              if (quizAnswer) {
                if (isCorrect) style = 'border-[#5B9A7C] bg-[#F1FAF5] text-[#23543E]';
                else if (isPicked) style = 'border-[#C97B92] bg-[#FDF3F6] text-[#84304E]';
                else style = 'border-[#EFE9F7] bg-[#FAF8FC] opacity-60';
              }
              return (
                <button
                  key={opt}
                  disabled={Boolean(quizAnswer)}
                  onClick={() => {
                    setQuizAnswer(opt);
                    if (isCorrect) setQuizScore((s) => s + 1);
                  }}
                  className={`rounded-xl border px-4 py-3 text-sm font-medium transition-colors text-left ${style}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {quizAnswer && (
            <div className="pt-4 border-t border-[#F1EBF8] flex items-center justify-between gap-4">
              <p className="text-sm text-[#463C5A]">
                {quizAnswer === quizQuestion.target.word
                  ? 'Exactly right — notice how it brings nuance to the sentence.'
                  : `The word was ${quizQuestion.target.word}. ${quizQuestion.target.examples[0]}`}
              </p>
              <button
                onClick={() => {
                  setQuizIndex((i) => i + 1);
                  setQuizAnswer(null);
                }}
                className="rounded-xl bg-[#734FA8] px-4 py-2 text-xs font-medium text-white hover:bg-[#5F3F90] whitespace-nowrap"
              >
                Next Word
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Word list */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {(['All', 'Descriptive', 'Emotional', 'Metaphors & Similes', 'Saved'] as FilterTab[]).map(
                (tab) => (
                  <button
                    key={tab}
                    onClick={() => setFilter(tab)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      filter === tab
                        ? 'bg-[#734FA8] text-white'
                        : 'bg-[#F1EBF8] text-[#564B6C] hover:bg-[#E7DDF5]'
                    }`}
                  >
                    {tab}
                  </button>
                )
              )}
            </div>

            <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
              {filteredWords.length === 0 ? (
                <div className="bg-white border border-[#E9E2F2] rounded-2xl p-6 text-sm text-[#746988]">
                  No words saved in this filter yet. Bookmark words you love or generate a new AI
                  word.
                </div>
              ) : (
                filteredWords.map((item) => {
                  const active = item.id === activeWord?.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setSelectedWordId(item.id);
                        setCheckResult(null);
                        setSentence('');
                        setError(null);
                      }}
                      className={`w-full text-left rounded-2xl border p-4 transition-colors ${
                        active
                          ? 'bg-[#F4EFFB] border-[#C5B2E0]'
                          : 'bg-white border-[#E9E2F2] hover:border-[#D5C6EC]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-baseline gap-2">
                            <span className="font-display text-lg font-medium text-[#2A2338]">
                              {item.word}
                            </span>
                            <span className="text-xs italic text-[#746988]">
                              {item.partOfSpeech}
                            </span>
                          </div>
                          <div className="text-xs text-[#6E6482] mt-0.5">
                            {item.isWordOfDay ? 'Word of the Day · ' : ''}
                            {item.category}
                            {item.mastered ? ' · Practiced' : ''}
                          </div>
                        </div>
                        {item.saved && <BookmarkCheck className="w-4 h-4 text-[#734FA8] shrink-0" />}
                      </div>
                      <p className="mt-1.5 text-xs text-[#554B6A] line-clamp-2">
                        {item.definition}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Active word detail + sentence challenge */}
          {activeWord && (
            <div className="lg:col-span-7 bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs text-[#734FA8]">
                    {activeWord.isWordOfDay ? 'Word of the Day · ' : ''}
                    {activeWord.category} · {activeWord.pronunciation}
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A2338]">
                    {activeWord.word}
                  </h2>
                  <p className="text-sm italic text-[#746988]">{activeWord.partOfSpeech}</p>
                </div>
                <button
                  onClick={() => onToggleSave(activeWord.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                    activeWord.saved
                      ? 'border-[#C9B6E4] bg-[#F4EFFB] text-[#5A3A8A]'
                      : 'border-[#E2D9EE] bg-white text-[#524866] hover:bg-[#FAF8FC]'
                  }`}
                >
                  {activeWord.saved ? (
                    <>
                      <BookmarkCheck className="w-4 h-4" />
                      <span>Saved</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-4 h-4" />
                      <span>Save Word</span>
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-2">
                <p className="text-[16px] leading-relaxed text-[#2F2640]">
                  {activeWord.definition}
                </p>
                <p className="text-sm text-[#655B78]">{activeWord.nuanceNote}</p>
              </div>

              <div className="space-y-2 pt-4 border-t border-[#F1EBF8]">
                <h3 className="text-xs font-semibold text-[#5A3A8A]">Synonyms in Context</h3>
                <p className="text-sm text-[#463C5A]">
                  {activeWord.synonyms.join(' · ')}
                </p>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-[#F1EBF8]">
                <h3 className="text-xs font-semibold text-[#5A3A8A]">Literary Usage</h3>
                {activeWord.examples.map((ex, idx) => (
                  <p key={idx} className="editorial-prose text-[16px] text-[#352C47]">
                    “{ex}”
                  </p>
                ))}
              </div>

              <div className="rounded-xl bg-[#FAF0F5] p-4 space-y-1">
                <h3 className="text-xs font-semibold text-[#9E466E]">Metaphor &amp; Simile</h3>
                <p className="editorial-prose text-[15.5px] text-[#4B3442]">
                  {activeWord.metaphorExample}
                </p>
              </div>

              {/* Interactive sentence-building challenge */}
              <div className="pt-4 border-t border-[#F1EBF8] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-medium text-[#2A2338]">
                    Sentence-Building Challenge
                  </h3>
                  {activeWord.mastered && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#2E6B4F]">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Practiced
                    </span>
                  )}
                </div>
                <p className="text-sm text-[#5D5371]">{activeWord.challengePrompt}</p>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={sentence}
                    onChange={(e) => setSentence(e.target.value)}
                    placeholder={`Write your own sentence using "${activeWord.word.toLowerCase()}"...`}
                    className="flex-1 rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] px-4 py-2.5 text-sm text-[#2A2338] focus:bg-white focus:border-[#734FA8] focus:outline-none"
                  />
                  <button
                    onClick={handleCheckSentence}
                    disabled={loading === 'check'}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#734FA8] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#5F3F90] disabled:opacity-60 whitespace-nowrap"
                  >
                    {loading === 'check' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>Check Sentence</span>
                  </button>
                </div>

                {checkResult && (
                  <div className="rounded-xl bg-[#F4EFFB] p-4 space-y-2 text-sm text-[#3E3452]">
                    <div className="font-semibold text-[#5A3A8A]">
                      {checkResult.usedNaturally
                        ? `Well used! +${checkResult.xpEarned} XP`
                        : 'Almost there — here is how to refine it'}
                    </div>
                    <p>{checkResult.feedback}</p>
                    <p className="text-xs text-[#5E5275]">{checkResult.nuanceTip}</p>
                    <p className="editorial-prose text-[15px] pt-2 border-t border-[#E3D8F3]">
                      Polished example: “{checkResult.polishedExample}”
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
