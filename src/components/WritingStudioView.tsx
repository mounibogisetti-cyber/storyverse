import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bold,
  BookOpen,
  Feather,
  FolderOpen,
  Heading2,
  Highlighter,
  History,
  Italic,
  List,
  Loader2,
  Plus,
  Quote,
  Redo2,
  Save,
  Sparkles,
  Trash2,
  Underline,
  Undo2,
  Wand2,
} from 'lucide-react';
import { StudioDraft, WritingEvaluation } from '../types/storyverse';
import { countWords, formatRelativeTime } from '../data/seedData';
import { requestMentorReview, requestStudioAssist } from '../services/api';
import { sanitizeRichHtml } from '../utils/sanitizeHtml';
import { FeedbackView } from './FeedbackView';

interface WritingStudioViewProps {
  drafts: StudioDraft[];
  onSaveDraft: (draft: StudioDraft) => void;
  onCreateDraft: (folder?: string) => StudioDraft;
  onDeleteDraft: (draftId: string) => void;
  onRecordMentorReview: (draftTitle: string, evaluation: WritingEvaluation, wordsDelta: number) => void;
}

const FOLDERS = ['Personal Essays', 'Short Stories', 'Character Notes', 'Poetry & Fragments'];

export function WritingStudioView({
  drafts,
  onSaveDraft,
  onCreateDraft,
  onDeleteDraft,
  onRecordMentorReview,
}: WritingStudioViewProps) {
  const [activeId, setActiveId] = useState<string>(drafts[0]?.id ?? '');
  const activeDraft = drafts.find((d) => d.id === activeId) ?? drafts[0];

  const editorRef = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState(activeDraft?.title ?? '');
  const [folder, setFolder] = useState(activeDraft?.folder ?? FOLDERS[0]);
  const [plainText, setPlainText] = useState(activeDraft?.plainText ?? '');
  const [savedNotice, setSavedNotice] = useState('Saved locally');
  const [showHistory, setShowHistory] = useState(false);
  const [assistTab, setAssistTab] = useState<'sentence-improve' | 'vocabulary' | 'continue-spark' | null>(null);
  const [assistInput, setAssistInput] = useState('');
  const [assistResult, setAssistResult] = useState<{
    heading: string;
    items: Array<{ title: string; suggestion: string; explanation: string }>;
  } | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!activeDraft) return;
    setTitle(activeDraft.title);
    setFolder(activeDraft.folder);
    setPlainText(activeDraft.plainText);
    const safeHtml = sanitizeRichHtml(activeDraft.html);
    if (editorRef.current && editorRef.current.innerHTML !== safeHtml) {
      editorRef.current.innerHTML = safeHtml;
    }
    setAssistResult(null);
    setError(null);
  }, [activeDraft?.id]);

  const persistCurrent = (snapshot = false) => {
    if (!activeDraft || !editorRef.current) return;
    const html = sanitizeRichHtml(editorRef.current.innerHTML);
    const text = editorRef.current.innerText || '';
    const words = countWords(text);
    const updated: StudioDraft = {
      ...activeDraft,
      title: title.trim() || 'Untitled Draft',
      folder,
      html,
      plainText: text,
      wordCount: words,
      charCount: text.length,
      updatedAt: new Date().toISOString(),
      history: snapshot
        ? [
            {
              id: `snap-${Date.now()}`,
              savedAt: new Date().toISOString(),
              wordCount: words,
              html,
              plainText: text,
            },
            ...activeDraft.history.slice(0, 14),
          ]
        : activeDraft.history,
    };
    onSaveDraft(updated);
    setPlainText(text);
    setSavedNotice(snapshot ? 'Snapshot saved' : 'Autosaved');
  };

  // Autosave debounce
  useEffect(() => {
    if (!activeDraft) return;
    const timer = window.setTimeout(() => {
      if (editorRef.current) {
        const html = editorRef.current.innerHTML;
        const text = editorRef.current.innerText || '';
        if (
          html !== activeDraft.html ||
          title !== activeDraft.title ||
          folder !== activeDraft.folder
        ) {
          persistCurrent(false);
        }
      }
    }, 800);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, folder, plainText]);

  const applyFormat = (cmd: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
    if (editorRef.current) {
      setPlainText(editorRef.current.innerText || '');
      setSavedNotice('Editing...');
    }
  };

  const handleNewDraft = () => {
    const created = onCreateDraft(folder);
    setActiveId(created.id);
  };

  const handleGetFeedback = async () => {
    if (!activeDraft || !editorRef.current) return;
    const text = (editorRef.current.innerText || '').trim();
    if (countWords(text) < 10) {
      setError('Write at least 10 words before asking your AI mentor for feedback.');
      return;
    }
    setError(null);
    setLoading('feedback');
    try {
      const prevWords = activeDraft.wordCount;
      const evaluation = await requestMentorReview({
        title: title.trim() || 'Untitled Draft',
        genre: folder,
        focus: 'Craft, emotion, and imagery',
        text,
      });
      const updated: StudioDraft = {
        ...activeDraft,
        title: title.trim() || 'Untitled Draft',
        folder,
        html: sanitizeRichHtml(editorRef.current.innerHTML),
        plainText: text,
        wordCount: countWords(text),
        charCount: text.length,
        updatedAt: new Date().toISOString(),
        lastEvaluation: evaluation,
      };
      onSaveDraft(updated);
      onRecordMentorReview(updated.title, evaluation, Math.max(0, countWords(text) - prevWords));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch feedback right now.');
    } finally {
      setLoading(null);
    }
  };

  const handleStudioAssist = async (mode: 'sentence-improve' | 'vocabulary' | 'continue-spark') => {
    const selected = window.getSelection()?.toString().trim();
    const fallbackText = (editorRef.current?.innerText || '').trim();
    const target = assistInput.trim() || selected || fallbackText.slice(0, 500);
    if (!target || target.length < 4) {
      setError('Write a few words or paste a sentence to get suggestions.');
      return;
    }
    setAssistTab(mode);
    setError(null);
    setLoading('assist');
    try {
      const result = await requestStudioAssist({
        mode,
        text: target,
        context: fallbackText.slice(0, 350),
      });
      setAssistResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load suggestions.');
    } finally {
      setLoading(null);
    }
  };

  const wordCount = countWords(plainText);
  const charCount = plainText.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-semibold text-[#2A2338]">Writing Studio</h1>
          <p className="text-sm text-[#5D5371]">
            A calm, distraction-free desk for freewriting, revisions, and targeted craft polish.
          </p>
        </div>
        <button
          onClick={handleNewDraft}
          className="inline-flex items-center gap-2 rounded-xl bg-[#734FA8] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#5F3F90] whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>New Draft</span>
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Drafts sidebar */}
        <aside className="xl:col-span-3 bg-white border border-[#E9E2F2] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-semibold text-[#5A3A8A] flex items-center gap-1.5">
              <FolderOpen className="w-3.5 h-3.5" />
              Drafts ({drafts.length})
            </h2>
          </div>
          <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-1">
            {drafts.map((draft) => {
              const active = draft.id === activeDraft?.id;
              return (
                <div
                  key={draft.id}
                  className={`rounded-xl p-3 border transition-colors ${
                    active
                      ? 'bg-[#F4EFFB] border-[#C9B6E4]'
                      : 'bg-[#FAF8FC] border-transparent hover:border-[#E6DCF3]'
                  }`}
                >
                  <button
                    onClick={() => setActiveId(draft.id)}
                    className="w-full text-left space-y-0.5"
                  >
                    <div className="text-[13.5px] font-medium text-[#2A2338] truncate">
                      {draft.title}
                    </div>
                    <div className="text-[11.5px] text-[#746988] truncate">
                      {draft.folder} · <span className="tabular-nums">{draft.wordCount} w</span>
                    </div>
                    <div className="text-[11px] text-[#9589AA]">
                      {formatRelativeTime(draft.updatedAt)}
                    </div>
                  </button>
                  {drafts.length > 1 && (
                    <div className="mt-2 pt-2 border-t border-[#EAE2F3] flex justify-end">
                      {confirmDeleteId === draft.id ? (
                        <div className="flex items-center gap-2 text-[11px]">
                          <button
                            onClick={() => {
                              onDeleteDraft(draft.id);
                              setConfirmDeleteId(null);
                              if (active) {
                                const fallback = drafts.find((d) => d.id !== draft.id);
                                if (fallback) setActiveId(fallback.id);
                              }
                            }}
                            className="font-semibold text-[#9E3254] hover:underline"
                          >
                            Confirm delete
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-[#6E6482] hover:underline"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(draft.id)}
                          className="text-[#8B80A0] hover:text-[#9E3254] transition-colors"
                          aria-label={`Delete ${draft.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Main editor */}
        <section className="xl:col-span-9 space-y-6">
          <div className="bg-white border border-[#E9E2F2] rounded-2xl overflow-hidden">
            {/* Title & folder row */}
            <div className="px-6 pt-6 pb-4 border-b border-[#F1EBF8] flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setSavedNotice('Editing...');
                }}
                placeholder="Draft title..."
                className="flex-1 font-display text-2xl font-medium text-[#2A2338] placeholder:text-[#A498B8] focus:outline-none bg-transparent"
              />
              <select
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                aria-label="Organize draft folder"
                className="rounded-lg border border-[#E2D9EE] bg-[#FAF8FC] px-3 py-1.5 text-xs font-medium text-[#4E4462] focus:outline-none focus:border-[#734FA8]"
              >
                {FOLDERS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            {/* Formatting toolbar */}
            <div className="px-4 py-2.5 bg-[#FAF8FC] border-b border-[#F1EBF8] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Text formatting">
                <button
                  onClick={() => applyFormat('bold')}
                  title="Bold"
                  aria-label="Bold"
                  className="p-2 rounded-lg text-[#524866] hover:bg-[#EAE1F6] hover:text-[#2A2338]"
                >
                  <Bold className="w-4 h-4" />
                </button>
                <button
                  onClick={() => applyFormat('italic')}
                  title="Italic"
                  aria-label="Italic"
                  className="p-2 rounded-lg text-[#524866] hover:bg-[#EAE1F6] hover:text-[#2A2338]"
                >
                  <Italic className="w-4 h-4" />
                </button>
                <button
                  onClick={() => applyFormat('underline')}
                  title="Underline"
                  aria-label="Underline"
                  className="p-2 rounded-lg text-[#524866] hover:bg-[#EAE1F6] hover:text-[#2A2338]"
                >
                  <Underline className="w-4 h-4" />
                </button>
                <span className="w-px h-5 bg-[#E0D6EE] mx-1" aria-hidden="true" />
                <button
                  onClick={() => applyFormat('formatBlock', '<h2>')}
                  title="Heading"
                  aria-label="Heading"
                  className="p-2 rounded-lg text-[#524866] hover:bg-[#EAE1F6] hover:text-[#2A2338]"
                >
                  <Heading2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => applyFormat('formatBlock', '<blockquote>')}
                  title="Blockquote"
                  aria-label="Blockquote"
                  className="p-2 rounded-lg text-[#524866] hover:bg-[#EAE1F6] hover:text-[#2A2338]"
                >
                  <Quote className="w-4 h-4" />
                </button>
                <button
                  onClick={() => applyFormat('insertUnorderedList')}
                  title="Bullet list"
                  aria-label="Bullet list"
                  className="p-2 rounded-lg text-[#524866] hover:bg-[#EAE1F6] hover:text-[#2A2338]"
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  onClick={() => applyFormat('hiliteColor', '#F1E6FA')}
                  title="Soft highlight"
                  aria-label="Soft highlight"
                  className="p-2 rounded-lg text-[#524866] hover:bg-[#EAE1F6] hover:text-[#2A2338]"
                >
                  <Highlighter className="w-4 h-4" />
                </button>
                <span className="w-px h-5 bg-[#E0D6EE] mx-1" aria-hidden="true" />
                <button
                  onClick={() => applyFormat('undo')}
                  title="Undo"
                  aria-label="Undo"
                  className="p-2 rounded-lg text-[#524866] hover:bg-[#EAE1F6] hover:text-[#2A2338]"
                >
                  <Undo2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => applyFormat('redo')}
                  title="Redo"
                  aria-label="Redo"
                  className="p-2 rounded-lg text-[#524866] hover:bg-[#EAE1F6] hover:text-[#2A2338]"
                >
                  <Redo2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => persistCurrent(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#5A3A8A] hover:bg-[#EAE1F6]"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Snapshot</span>
                </button>
                <button
                  onClick={() => setShowHistory((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#524866] hover:bg-[#EAE1F6]"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>History ({activeDraft?.history.length ?? 0})</span>
                </button>
              </div>
            </div>

            {/* Editable canvas */}
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              role="textbox"
              aria-multiline="true"
              aria-label="Draft editor"
              data-placeholder="Let your scene unfold here..."
              onInput={(e) => {
                setPlainText(e.currentTarget.innerText || '');
                setSavedNotice('Editing...');
              }}
              className="studio-editor min-h-[340px] px-6 sm:px-9 py-7 editorial-prose text-[17px] text-[#2E263E] leading-relaxed"
            />

            {/* Footer stats & AI actions */}
            <div className="px-6 py-4 bg-[#FAF8FC] border-t border-[#F1EBF8] flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-[#6E6482] font-mono tabular-nums">
                {wordCount} words · {charCount} chars · <span className="font-sans">{savedNotice}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleStudioAssist('sentence-improve')}
                  disabled={loading === 'assist'}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD2EC] bg-white px-3.5 py-2 text-xs font-medium text-[#4E4068] hover:bg-[#F4EFFB]"
                >
                  <Wand2 className="w-3.5 h-3.5 text-[#734FA8]" />
                  <span>Improve Sentence</span>
                </button>
                <button
                  onClick={() => handleStudioAssist('vocabulary')}
                  disabled={loading === 'assist'}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD2EC] bg-white px-3.5 py-2 text-xs font-medium text-[#4E4068] hover:bg-[#F4EFFB]"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#734FA8]" />
                  <span>Vocabulary Ideas</span>
                </button>
                <button
                  onClick={() => handleStudioAssist('continue-spark')}
                  disabled={loading === 'assist'}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD2EC] bg-white px-3.5 py-2 text-xs font-medium text-[#4E4068] hover:bg-[#F4EFFB]"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#B85D87]" />
                  <span>Next-Beat Prompts</span>
                </button>
                <button
                  onClick={handleGetFeedback}
                  disabled={loading === 'feedback'}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#734FA8] px-4 py-2 text-xs font-medium text-white hover:bg-[#5F3F90] disabled:opacity-60"
                >
                  {loading === 'feedback' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Feather className="w-3.5 h-3.5" />
                  )}
                  <span>AI Feedback</span>
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-[#E7C2CF] bg-[#FDF3F6] p-4 flex items-start gap-3 text-sm text-[#84304E]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Optional targeted sentence box */}
          <div className="bg-white border border-[#E9E2F2] rounded-2xl p-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
            <input
              type="text"
              value={assistInput}
              onChange={(e) => setAssistInput(e.target.value)}
              placeholder="Paste a specific sentence here (or highlight text in the editor) for targeted alternatives..."
              className="flex-1 rounded-xl border border-[#E2D9EE] bg-[#FAF8FC] px-4 py-2 text-sm text-[#2A2338] placeholder:text-[#9C91AF] focus:bg-white focus:border-[#734FA8] focus:outline-none"
            />
            <button
              onClick={() => handleStudioAssist(assistTab || 'sentence-improve')}
              disabled={loading === 'assist'}
              className="rounded-xl bg-[#F4EFFB] px-4 py-2 text-xs font-medium text-[#5A3A8A] hover:bg-[#EAE1F7] whitespace-nowrap"
            >
              {loading === 'assist' ? 'Thinking...' : 'Suggest Polish'}
            </button>
          </div>

          {/* Writing history snapshots */}
          {showHistory && activeDraft && (
            <div className="bg-white border border-[#E9E2F2] rounded-2xl p-6 space-y-3">
              <h3 className="font-display text-lg font-medium text-[#2A2338]">
                Writing History Snapshots
              </h3>
              {activeDraft.history.length === 0 ? (
                <p className="text-sm text-[#746988]">
                  Click “Save Snapshot” in the toolbar whenever you want to keep a version of your
                  draft.
                </p>
              ) : (
                <div className="divide-y divide-[#F1EBF8]">
                  {activeDraft.history.map((snap) => (
                    <div key={snap.id} className="py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-xs text-[#6E6482] tabular-nums">
                          {new Date(snap.savedAt).toLocaleString()} · {snap.wordCount} words
                        </div>
                        <p className="text-sm text-[#4E4462] truncate mt-0.5">{snap.plainText}</p>
                      </div>
                      <button
                        onClick={() => {
                          if (editorRef.current) {
                            editorRef.current.innerHTML = sanitizeRichHtml(snap.html);
                            setPlainText(snap.plainText);
                            setSavedNotice('Restored snapshot');
                          }
                        }}
                        className="text-xs font-medium text-[#734FA8] hover:underline whitespace-nowrap shrink-0"
                      >
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Studio quick suggestions output */}
          {assistResult && (
            <div className="bg-white border border-[#E9E2F2] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-medium text-[#2A2338]">
                  {assistResult.heading}
                </h3>
                <button
                  onClick={() => setAssistResult(null)}
                  className="text-xs text-[#746988] hover:text-[#2A2338]"
                >
                  Dismiss
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {assistResult.items.map((item, idx) => (
                  <div key={idx} className="rounded-xl bg-[#FAF8FC] border border-[#EAE2F3] p-4 space-y-1.5">
                    <div className="text-xs font-semibold text-[#5A3A8A]">{item.title}</div>
                    <p className="text-[14.5px] text-[#2A2338] leading-relaxed">{item.suggestion}</p>
                    <p className="text-xs text-[#655B78] leading-relaxed">{item.explanation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Full mentor evaluation for draft */}
          {activeDraft?.lastEvaluation && (
            <div className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-8">
              <FeedbackView evaluation={activeDraft.lastEvaluation} />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
