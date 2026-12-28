import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Edit3,
  Loader2,
  RotateCcw,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { SentenceCoachFeedback } from '../types/storyverse';
import { requestSentenceCoach } from '../services/api';

interface SentenceCoachProps {
  originalText: string;
  genre?: string;
  storyContext?: string;
  title?: string;
  applyLabel?: string;
  onApplySentenceEdit?: (originalSentence: string, replacement: string) => void;
}

function splitIntoSentences(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const matches = cleaned.match(/[^.!?]+[.!?]+["”’)]*|[^.!?]+$/g);
  if (!matches) return [cleaned];
  return matches.map((s) => s.trim()).filter((s) => s.length >= 6);
}

export function SentenceCoach({
  originalText,
  genre,
  storyContext,
  title = 'Sentence-Level AI Coaching',
  applyLabel = 'Use in Rewrite',
  onApplySentenceEdit,
}: SentenceCoachProps) {
  const sentences = useMemo(() => splitIntoSentences(originalText), [originalText]);

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [cache, setCache] = useState<Record<string, SentenceCoachFeedback>>({});
  const [loadingSentence, setLoadingSentence] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Track accepted/rejected/custom outcomes per original sentence
  const [decisions, setDecisions] = useState<
    Record<string, { status: 'accepted' | 'rejected' | 'custom'; chosenText?: string; altIndex?: number }>
  >({});
  const [rejectedAlts, setRejectedAlts] = useState<Record<string, number[]>>({});
  const [customDraft, setCustomDraft] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedSentence = selectedIndex !== null ? sentences[selectedIndex] ?? null : null;
  const activeFeedback = selectedSentence ? cache[selectedSentence] : undefined;
  const activeDecision = selectedSentence ? decisions[selectedSentence] : undefined;
  const dismissedIndices = selectedSentence ? rejectedAlts[selectedSentence] ?? [] : [];

  const handleSelectSentence = async (index: number) => {
    const sentence = sentences[index];
    if (!sentence) return;
    setSelectedIndex(index);
    setError(null);
    setShowCustomInput(false);
    setCustomDraft(decisions[sentence]?.chosenText || sentence);

    if (cache[sentence]) {
      return;
    }

    setLoadingSentence(sentence);
    try {
      const feedback = await requestSentenceCoach({
        sentence,
        fullPassage: originalText,
        genre,
        storyContext,
      });
      setCache((prev) => ({ ...prev, [sentence]: feedback }));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not load sentence feedback. Please try again.'
      );
    } finally {
      setLoadingSentence(null);
    }
  };

  const handleAcceptAlternative = (sentence: string, text: string, altIndex: number) => {
    setDecisions((prev) => ({
      ...prev,
      [sentence]: { status: 'accepted', chosenText: text, altIndex },
    }));
    setShowCustomInput(false);
    onApplySentenceEdit?.(sentence, text);
  };

  const handleRejectAlternative = (sentence: string, altIndex: number) => {
    setRejectedAlts((prev) => {
      const current = prev[sentence] ?? [];
      if (current.includes(altIndex)) return prev;
      return { ...prev, [sentence]: [...current, altIndex] };
    });
  };

  const handleRestoreAlternatives = (sentence: string) => {
    setRejectedAlts((prev) => ({ ...prev, [sentence]: [] }));
    setDecisions((prev) => {
      const next = { ...prev };
      delete next[sentence];
      return next;
    });
  };

  const handleApplyCustom = (sentence: string) => {
    const trimmed = customDraft.trim();
    if (!trimmed) return;
    setDecisions((prev) => ({
      ...prev,
      [sentence]: { status: 'custom', chosenText: trimmed },
    }));
    setShowCustomInput(false);
    onApplySentenceEdit?.(sentence, trimmed);
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Clipboard may be unavailable inside restricted iframes; ignore quietly.
    }
  };

  if (sentences.length === 0) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-[#E9E2F2] bg-white p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-medium text-[#2A2338] flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-[#734FA8]" />
            {title}
          </h3>
          <p className="text-xs sm:text-sm text-[#655B78] mt-1">
            Select any sentence below for targeted craft notes and three distinct style alternatives. Your original text is always preserved.
          </p>
        </div>
        <span className="text-xs text-[#655B78] tabular-nums shrink-0">
          {sentences.length} sentence{sentences.length === 1 ? '' : 's'} · original locked
        </span>
      </div>

      {/* Interactive Sentence Picker */}
      <div className="rounded-xl bg-[#FAF8FC] border border-[#E9E2F2] p-3.5 sm:p-4 space-y-2">
        <div className="text-[11px] uppercase tracking-wider text-[#655B78] font-medium">
          Your Original Submission (Read-Only)
        </div>
        <div className="flex flex-wrap gap-2">
          {sentences.map((sentence, idx) => {
            const isSelected = selectedIndex === idx;
            const decision = decisions[sentence];
            const isCached = Boolean(cache[sentence]);
            return (
              <button
                key={`${idx}-${sentence.slice(0, 18)}`}
                type="button"
                onClick={() => handleSelectSentence(idx)}
                className={`text-left text-sm leading-relaxed px-3 py-2 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#734FA8] text-white border-[#734FA8] shadow-sm'
                    : decision?.status === 'accepted' || decision?.status === 'custom'
                      ? 'bg-[#F3EFF9] text-[#2A2338] border-[#C9B8E6] hover:border-[#734FA8]'
                      : isCached
                        ? 'bg-white text-[#2A2338] border-[#D8CBEB] hover:border-[#734FA8]'
                        : 'bg-white text-[#2A2338] border-[#E9E2F2] hover:bg-[#F6F2FB] hover:border-[#C9B8E6]'
                }`}
              >
                <span className={`text-[10px] font-mono mr-1.5 ${isSelected ? 'text-[#E6DDF5]' : 'text-[#8C80A2]'}`}>
                  {String(idx + 1).padStart(2, '0')}
                </span>
                {sentence}
                {(decision?.status === 'accepted' || decision?.status === 'custom') && (
                  <Check
                    className={`inline w-3.5 h-3.5 ml-1.5 align-text-bottom ${
                      isSelected ? 'text-white' : 'text-[#734FA8]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Feedback Panel */}
      {selectedSentence && (
        <div className="rounded-xl border border-[#E9E2F2] bg-[#FAF8FC] p-4 sm:p-5 space-y-4 sv-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-[#E9E2F2]">
            <div className="space-y-0.5 min-w-0">
              <div className="text-[11px] uppercase tracking-wider text-[#734FA8] font-medium">
                Coaching Sentence {selectedIndex !== null ? selectedIndex + 1 : ''}
              </div>
              <p className="font-display text-sm sm:text-base text-[#2A2338] italic">
                “{selectedSentence}”
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {activeDecision && (
                <button
                  type="button"
                  onClick={() => handleRestoreAlternatives(selectedSentence)}
                  className="inline-flex items-center gap-1 text-xs text-[#655B78] hover:text-[#2A2338] px-2.5 py-1.5 rounded-lg border border-[#E9E2F2] bg-white cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowCustomInput((v) => !v);
                  setCustomDraft(activeDecision?.chosenText || selectedSentence);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#734FA8] hover:text-[#5A3A8A] px-2.5 py-1.5 rounded-lg border border-[#D8CBEB] bg-white cursor-pointer"
              >
                <Edit3 className="w-3 h-3" />
                Write My Own
              </button>
            </div>
          </div>

          {loadingSentence === selectedSentence && (
            <div className="flex items-center gap-2.5 py-6 justify-center text-sm text-[#655B78]">
              <Loader2 className="w-4 h-4 animate-spin text-[#734FA8]" />
              Analyzing phrasing, rhythm, and clarity in context…
            </div>
          )}

          {error && loadingSentence !== selectedSentence && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-white border border-[#EBC7D6] text-sm text-[#8B3A5E]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={() => selectedIndex !== null && handleSelectSentence(selectedIndex)}
                  className="text-xs font-medium underline cursor-pointer"
                >
                  Retry sentence analysis
                </button>
              </div>
            </div>
          )}

          {/* Independent Rewrite Box */}
          {showCustomInput && (
            <div className="rounded-xl bg-white border border-[#C9B8E6] p-4 space-y-2.5">
              <div className="text-xs font-medium text-[#2A2338]">
                Rewrite this sentence in your own voice
              </div>
              <textarea
                value={customDraft}
                onChange={(e) => setCustomDraft(e.target.value)}
                rows={3}
                className="w-full rounded-xl border border-[#E9E2F2] bg-[#FAF8FC] px-3 py-2 text-sm text-[#2A2338] focus:outline-none focus:border-[#734FA8] resize-y"
                placeholder="Type your own revised version…"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCustomInput(false)}
                  className="text-xs text-[#655B78] hover:text-[#2A2338] px-3 py-1.5 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyCustom(selectedSentence)}
                  disabled={!customDraft.trim()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium bg-[#734FA8] hover:bg-[#5A3A8A] disabled:opacity-50 text-white px-3.5 py-1.5 rounded-lg cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  {onApplySentenceEdit ? applyLabel : 'Save Rewrite'}
                </button>
              </div>
            </div>
          )}

          {activeDecision?.chosenText && (
            <div className="rounded-xl bg-[#F3EFF9] border border-[#D8CBEB] p-3.5 text-sm text-[#2A2338] space-y-1">
              <div className="text-xs font-medium text-[#5A3A8A]">
                {activeDecision.status === 'custom'
                  ? 'Your independent rewrite applied (original preserved)'
                  : 'Accepted suggestion applied (original preserved)'}
              </div>
              <p className="font-display italic">“{activeDecision.chosenText}”</p>
            </div>
          )}

          {activeFeedback && loadingSentence !== selectedSentence && (
            <div className="space-y-4">
              {/* Contextual Note */}
              <div className="text-sm text-[#2A2338] leading-relaxed">
                {activeFeedback.overallNote}
              </div>

              {/* Diagnostic Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeFeedback.weakExpressions.length > 0 && (
                  <div className="rounded-xl bg-white border border-[#E9E2F2] p-3.5 space-y-1.5">
                    <div className="text-[11px] uppercase tracking-wider text-[#B85D87] font-medium">
                      Weak Expressions
                    </div>
                    <p className="text-xs sm:text-sm text-[#2A2338]">
                      {activeFeedback.weakExpressions.join(' · ')}
                    </p>
                  </div>
                )}

                {activeFeedback.repetitiveWords.length > 0 && (
                  <div className="rounded-xl bg-white border border-[#E9E2F2] p-3.5 space-y-1.5">
                    <div className="text-[11px] uppercase tracking-wider text-[#56739C] font-medium">
                      Repetitive Words
                    </div>
                    <p className="text-xs sm:text-sm text-[#2A2338]">
                      {activeFeedback.repetitiveWords.join(' · ')}
                    </p>
                  </div>
                )}

                {activeFeedback.unclearDescription && (
                  <div className="rounded-xl bg-white border border-[#E9E2F2] p-3.5 space-y-1.5">
                    <div className="text-[11px] uppercase tracking-wider text-[#655B78] font-medium">
                      Clarity & Description
                    </div>
                    <p className="text-xs sm:text-sm text-[#2A2338] leading-relaxed">
                      {activeFeedback.unclearDescription}
                    </p>
                  </div>
                )}

                {activeFeedback.grammarNotes && (
                  <div className="rounded-xl bg-white border border-[#E9E2F2] p-3.5 space-y-1.5">
                    <div className="text-[11px] uppercase tracking-wider text-[#655B78] font-medium">
                      Grammar & Construction
                    </div>
                    <p className="text-xs sm:text-sm text-[#2A2338] leading-relaxed">
                      {activeFeedback.grammarNotes}
                    </p>
                  </div>
                )}
              </div>

              {/* Three Styled Alternatives */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-medium text-[#2A2338] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#734FA8]" />
                    Three Styled Alternatives
                  </div>
                  {dismissedIndices.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setRejectedAlts((prev) => ({ ...prev, [selectedSentence]: [] }))
                      }
                      className="text-xs text-[#734FA8] hover:underline cursor-pointer"
                    >
                      Show dismissed ({dismissedIndices.length})
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3">
                  {activeFeedback.alternatives.map((alt, altIdx) => {
                    const isRejected = dismissedIndices.includes(altIdx);
                    const isAccepted =
                      activeDecision?.status === 'accepted' && activeDecision.altIndex === altIdx;
                    if (isRejected) return null;

                    return (
                      <div
                        key={`${alt.style}-${altIdx}`}
                        className={`rounded-xl border p-4 space-y-2.5 transition-colors ${
                          isAccepted
                            ? 'bg-[#F3EFF9] border-[#734FA8]'
                            : 'bg-white border-[#E9E2F2]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-medium text-[#734FA8]">
                            {alt.style} <span className="text-[#9B90AD]">·</span>{' '}
                            <span className="text-[#655B78] font-normal">{alt.technique}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleCopy(alt.text, `${selectedIndex}-${altIdx}`)}
                              className="inline-flex items-center gap-1 text-xs text-[#655B78] hover:text-[#2A2338] px-2 py-1 rounded-lg border border-[#E9E2F2] bg-[#FAF8FC] cursor-pointer"
                              aria-label="Copy suggestion"
                            >
                              {copiedKey === `${selectedIndex}-${altIdx}` ? (
                                <Check className="w-3 h-3 text-[#734FA8]" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRejectAlternative(selectedSentence, altIdx)}
                              className="inline-flex items-center gap-1 text-xs text-[#655B78] hover:text-[#8B3A5E] px-2.5 py-1 rounded-lg border border-[#E9E2F2] bg-[#FAF8FC] cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                              Reject
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleAcceptAlternative(selectedSentence, alt.text, altIdx)
                              }
                              className={`inline-flex items-center gap-1 text-xs font-medium px-3 py-1 rounded-lg cursor-pointer ${
                                isAccepted
                                  ? 'bg-[#5A3A8A] text-white'
                                  : 'bg-[#734FA8] hover:bg-[#5A3A8A] text-white'
                              }`}
                            >
                              <Check className="w-3 h-3" />
                              {isAccepted
                                ? 'Accepted'
                                : onApplySentenceEdit
                                  ? applyLabel
                                  : 'Accept'}
                            </button>
                          </div>
                        </div>

                        <p className="font-display text-sm sm:text-base text-[#2A2338] leading-relaxed">
                          “{alt.text}”
                        </p>
                        <p className="text-xs text-[#655B78] leading-relaxed">
                          <span className="font-medium text-[#2A2338]">Why it works:</span>{' '}
                          {alt.explanation}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
