import { useEffect, useState } from 'react';
import { BookOpen, BookmarkPlus } from 'lucide-react';
import { Button } from '@/global/ui/button';
import { Input } from '@/global/ui/input';
import { useTranslation } from '@/global/i18n';
import type { DeepAnchorSpec } from '@/domains/vault/shared/utils/mediaDeepAnchors';
import type { ParsedEpubSummary } from '@/domains/vault/shared/utils/epubArchiveParser';

export interface LazyEpubViewerProps {
  nodeName: string;
  dataUrl: string;
  onCaptureAnchor?: (spec: DeepAnchorSpec, excerpt?: string) => void;
  onIndexedEpub?: (summary: ParsedEpubSummary) => void;
}

export default function LazyEpubViewer({
  nodeName,
  dataUrl,
  onCaptureAnchor,
  onIndexedEpub,
}: LazyEpubViewerProps) {
  const { t } = useTranslation();
  const [summary, setSummary] = useState<ParsedEpubSummary | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [noteExcerpt, setNoteExcerpt] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    import('@/domains/vault/shared/utils/epubArchiveParser')
      .then(({ parseEpubArchive }) => parseEpubArchive(dataUrl, nodeName))
      .then((parsed) => {
        if (!active) return;
        setSummary(parsed);
        setSelectedIndex(0);
        onIndexedEpub?.(parsed);
      })
      .catch(() => {
        if (!active) return;
        setSummary({ title: nodeName, author: '', chapterCount: 0, chapters: [] });
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dataUrl, nodeName, onIndexedEpub]);

  const activeChapter = summary?.chapters[selectedIndex] ?? null;

  const handleCapture = () => {
    const cfi = activeChapter?.cfi ?? '/6/2!/4/1:0';
    const excerpt = noteExcerpt.trim() || activeChapter?.title;
    onCaptureAnchor?.({ kind: 'epub', cfi }, excerpt);
    setNoteExcerpt('');
  };

  return (
    <div className="bg-muted/30 rounded-lg p-4 border border-border space-y-3" data-testid="lazy-epub-viewer">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-info/15 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5 text-info" />
          </div>
          <div className="min-w-0">
            <h3 className="font-medium text-sm truncate">{summary?.title || nodeName}</h3>
            <p className="text-xs text-muted-foreground">
              {summary?.author ? t('media.epub.authorBy', { author: summary.author }) : 'EPUB'}
              {' · '}
              {t('media.epub.chapters', { count: summary?.chapterCount ?? 0 })}
            </p>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-md border border-border bg-background/70 p-4 text-xs text-muted-foreground">
          {t('media.epub.loading')}
        </div>
      ) : summary && summary.chapters.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="space-y-1 max-h-60 overflow-y-auto pr-1">
            {summary.chapters.map((chapter, idx) => (
              <button
                key={chapter.id}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className={`w-full text-left px-2.5 py-1.5 rounded text-xs transition-colors ${
                  idx === selectedIndex
                    ? 'bg-primary text-primary-foreground font-medium'
                    : 'bg-background hover:bg-muted text-foreground'
                }`}
              >
                <span className="truncate block">{chapter.title}</span>
              </button>
            ))}
          </div>
          <div className="md:col-span-2 rounded-md border border-border bg-background p-3 max-h-60 overflow-y-auto space-y-2">
            <div className="flex items-center justify-between gap-2 border-b border-border pb-1.5">
              <span className="text-xs font-semibold truncate">{activeChapter?.title}</span>
              <code className="text-[11px] text-muted-foreground">{activeChapter?.cfi}</code>
            </div>
            <p className="text-xs leading-relaxed whitespace-pre-wrap text-foreground/90">
              {activeChapter?.textContent || activeChapter?.excerpt}
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-md border border-border bg-background/70 p-4 text-xs text-muted-foreground">
          {t('media.epub.noChapters')}
        </div>
      )}

      {onCaptureAnchor && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Input
            type="text"
            value={noteExcerpt}
            onChange={(e) => setNoteExcerpt(e.target.value)}
            placeholder={t('media.anchorNotePlaceholder')}
            className="flex-1 min-w-[180px] h-8 text-xs"
          />
          <Button
            type="button"
            size="sm"
            data-testid="capture-epub-anchor-btn"
            onClick={handleCapture}
          >
            <BookmarkPlus className="w-3.5 h-3.5 mr-1.5" />
            {t('media.captureAnchor')}
          </Button>
        </div>
      )}
    </div>
  );
}
