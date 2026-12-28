import { useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  Download,
  Trash2,
  X,
} from 'lucide-react';
import { Story } from '../types/storyverse';
import { formatRelativeTime } from '../data/seedData';
import { SafeImage } from './SafeImage';

interface MyStoriesViewProps {
  stories: Story[];
  onContinueStory: (storyId: string) => void;
  onStartNew: () => void;
  onDeleteStory: (storyId: string) => void;
}

export function MyStoriesView({
  stories,
  onContinueStory,
  onStartNew,
  onDeleteStory,
}: MyStoriesViewProps) {
  const [filter, setFilter] = useState<'all' | 'in_progress' | 'completed'>('all');
  const [readingStory, setReadingStory] = useState<Story | null>(null);
  const [showVersion, setShowVersion] = useState<'accepted' | 'original'>('accepted');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = stories.filter((s) => (filter === 'all' ? true : s.status === filter));

  const handleDownloadStory = (story: Story) => {
    const lines: string[] = [
      `# ${story.title}`,
      story.subtitle ? `*${story.subtitle}*` : '',
      `Genre: ${story.genre} | Chapters: ${story.chapters.length} | Words: ${story.totalWords}`,
      '',
    ];
    for (const ch of story.chapters) {
      lines.push(`## ${ch.title}`);
      lines.push(ch.sceneDescription);
      lines.push('');
      const decisionLabel =
        ch.customDecision || ch.decisions.find((d) => d.id === ch.selectedDecisionId)?.label;
      if (decisionLabel) {
        lines.push(`> Decision: ${decisionLabel}`);
        lines.push('');
      }
      const userText =
        ch.acceptedVersion === 'improved' && ch.improvedWriting
          ? ch.improvedWriting
          : ch.originalWriting;
      if (userText) {
        lines.push(userText);
        lines.push('');
      }
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${story.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-semibold text-[#2A2338]">My Stories</h1>
          <p className="text-[15px] text-[#5D5371]">
            Every chapter, decision, original draft, and finished ending you have written.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-[#EFE9F7] p-1">
          {(
            [
              { id: 'all', label: 'All Stories' },
              { id: 'in_progress', label: 'In Progress' },
              { id: 'completed', label: 'Completed' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                filter === tab.id ? 'bg-white text-[#2A2338] shadow-sm' : 'text-[#655B78]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E9E2F2] rounded-2xl p-12 text-center space-y-4">
          <BookMarked className="w-8 h-8 mx-auto text-[#B59FD6]" />
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-medium text-[#2A2338]">
              No stories here yet
            </h2>
            <p className="text-sm text-[#6E6482] max-w-md mx-auto">
              Begin your first interactive chapter in Daily Story Journey—your completed worlds and
              drafts will live right here.
            </p>
          </div>
          <button
            onClick={onStartNew}
            className="inline-flex items-center gap-2 rounded-xl bg-[#734FA8] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#5F3F90]"
          >
            <span>Start a Story</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map((story) => (
            <article
              key={story.id}
              className="bg-white border border-[#E9E2F2] rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="relative h-44">
                <SafeImage
                  src={story.imageUrl}
                  alt={story.title}
                  fallbackTitle={story.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#211830]/60 via-transparent to-transparent" />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="text-xs text-[#6E6482]">
                    {story.status === 'completed' ? 'Completed' : 'In progress'} · {story.chapters.length}/{story.targetChapters} chapters · {story.totalWords} words
                  </div>
                  <h2 className="font-display text-xl font-medium text-[#2A2338]">{story.title}</h2>
                  {story.subtitle && (
                    <p className="text-xs italic text-[#734FA8]">{story.subtitle}</p>
                  )}
                  <p className="text-xs text-[#746988]">
                    Updated {formatRelativeTime(story.updatedAt)}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#F1EBF8]">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setReadingStory(story)}
                      className="rounded-lg bg-[#F4EFFB] px-3 py-1.5 text-xs font-medium text-[#5A3A8A] hover:bg-[#EAE1F7]"
                    >
                      Read
                    </button>
                    {story.status === 'in_progress' && (
                      <button
                        onClick={() => onContinueStory(story.id)}
                        className="rounded-lg bg-[#734FA8] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#5F3F90]"
                      >
                        Continue
                      </button>
                    )}
                    <button
                      onClick={() => handleDownloadStory(story)}
                      title="Export as Markdown"
                      className="p-1.5 rounded-lg text-[#6E6482] hover:bg-[#F3EFF9] hover:text-[#2A2338]"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  </div>

                  {confirmDeleteId === story.id ? (
                    <div className="flex items-center gap-2 text-[11px]">
                      <button
                        onClick={() => {
                          onDeleteStory(story.id);
                          setConfirmDeleteId(null);
                        }}
                        className="font-semibold text-[#9E3254] hover:underline"
                      >
                        Delete
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-[#6E6482]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmDeleteId(story.id)}
                      aria-label={`Delete ${story.title}`}
                      className="p-1.5 rounded-lg text-[#9488AA] hover:text-[#9E3254]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Book-style Reader Modal */}
      {readingStory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#241B35]/50 backdrop-blur-[2px]">
          <div className="bg-[#FAF8FC] rounded-2xl border border-[#E2D9EE] max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-white border-b border-[#E9E2F2] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h2 className="font-display text-xl font-semibold text-[#2A2338] truncate">
                  {readingStory.title}
                </h2>
                <div className="text-xs text-[#6E6482]">
                  {readingStory.genre} · {readingStory.totalWords} words
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="inline-flex rounded-lg bg-[#F1EBF8] p-0.5 text-[11px]">
                  <button
                    onClick={() => setShowVersion('accepted')}
                    className={`px-2.5 py-1 rounded-md font-medium ${
                      showVersion === 'accepted' ? 'bg-white text-[#2A2338] shadow-sm' : 'text-[#6E6482]'
                    }`}
                  >
                    Final
                  </button>
                  <button
                    onClick={() => setShowVersion('original')}
                    className={`px-2.5 py-1 rounded-md font-medium ${
                      showVersion === 'original' ? 'bg-white text-[#2A2338] shadow-sm' : 'text-[#6E6482]'
                    }`}
                  >
                    Original
                  </button>
                </div>
                <button
                  onClick={() => handleDownloadStory(readingStory)}
                  className="p-2 rounded-lg text-[#655B78] hover:bg-[#F3EFF9]"
                  title="Download Markdown"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setReadingStory(null)}
                  className="p-2 rounded-lg text-[#655B78] hover:bg-[#F3EFF9]"
                  aria-label="Close reader"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-6 sm:px-10 py-8 space-y-10">
              {readingStory.chapters.map((ch) => {
                const decisionLabel =
                  ch.customDecision || ch.decisions.find((d) => d.id === ch.selectedDecisionId)?.label;
                const userWriting =
                  showVersion === 'original'
                    ? ch.originalWriting
                    : ch.acceptedVersion === 'improved' && ch.improvedWriting
                      ? ch.improvedWriting
                      : ch.originalWriting;
                return (
                  <div key={ch.number} className="space-y-4 pb-8 border-b border-[#EAE2F3] last:border-b-0">
                    <h3 className="font-display text-2xl font-medium text-[#2A2338]">
                      {ch.title}
                    </h3>
                    <p className="editorial-prose text-[16.5px] text-[#4E4462]">
                      {ch.sceneDescription}
                    </p>
                    {decisionLabel && (
                      <div className="text-xs text-[#734FA8] font-medium pt-1">
                        Your choice: {decisionLabel}
                      </div>
                    )}
                    {userWriting && (
                      <div className="rounded-xl bg-white border border-[#E6DCF3] p-5 editorial-prose text-[16.5px] text-[#2A2338] whitespace-pre-wrap">
                        {userWriting}
                      </div>
                    )}
                  </div>
                );
              })}

              {readingStory.finalReflection && (
                <div className="rounded-2xl bg-[#F4EFFB] p-6 space-y-2">
                  <div className="text-xs font-semibold text-[#5A3A8A]">Mentor Closing Note</div>
                  <p className="text-sm leading-relaxed text-[#3E3452]">
                    {readingStory.finalReflection.reflection}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
