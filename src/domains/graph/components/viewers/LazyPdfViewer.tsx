import { useState } from 'react';
import { FileText, BookmarkPlus, Download, ExternalLink } from 'lucide-react';
import { Button } from '@/global/ui/button';
import { Input } from '@/global/ui/input';
import { useTranslation } from '@/global/i18n';
import type { DeepAnchorSpec } from '@/domains/vault/shared/utils/mediaDeepAnchors';

export interface LazyPdfViewerProps {
  nodeName: string;
  dataUrl: string;
  storagePath?: string;
  onCaptureAnchor?: (spec: DeepAnchorSpec, excerpt?: string) => void;
}

function isValidPdfUrl(url: string | undefined): url is string {
  if (!url) return false;
  return /^(blob:|data:application\/pdf|https?:\/\/)/i.test(url);
}

export default function LazyPdfViewer({
  nodeName,
  dataUrl,
  storagePath,
  onCaptureAnchor,
}: LazyPdfViewerProps) {
  const { t } = useTranslation();
  const [pageNumber, setPageNumber] = useState(1);
  const [noteExcerpt, setNoteExcerpt] = useState('');

  const handleCapture = () => {
    onCaptureAnchor?.({ kind: 'pdf', page: pageNumber }, noteExcerpt);
    setNoteExcerpt('');
  };

  const pagedUrl = `${dataUrl}#page=${pageNumber}`;

  return (
    <div className="bg-muted/30 rounded-lg p-4 border border-border space-y-3" data-testid="lazy-pdf-viewer">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-red-500/10 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5 text-red-500" />
          </div>
          <div className="min-w-0">
            <h3 className="font-medium text-sm truncate">{nodeName}</h3>
            <p className="text-xs text-muted-foreground">
              {storagePath ? t('media.signedUrlNotice') : t('media.pdf.hint')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild size="sm" variant="outline">
            <a href={pagedUrl} download={`${nodeName}.pdf`}>
              <Download className="w-3.5 h-3.5 mr-1.5" />
              Download
            </a>
          </Button>
          <Button asChild size="sm" variant="outline">
            <a href={pagedUrl} target="_blank" rel="noreferrer">
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </Button>
        </div>
      </div>

      {isValidPdfUrl(dataUrl) ? (
        <div className="rounded-lg border border-border overflow-hidden bg-background" style={{ height: '480px' }}>
          <object data={pagedUrl} type="application/pdf" className="w-full h-full">
            <iframe
              src={pagedUrl}
              className="w-full h-full border-0"
              title={nodeName}
            />
          </object>
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-muted/20 p-6 text-center text-sm text-muted-foreground">
          {t('media.pdf.unavailable')}
        </div>
      )}

      {onCaptureAnchor && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <span>{t('media.pdf.pageLabel')}</span>
            <Input
              type="number"
              min={1}
              value={pageNumber}
              data-testid="pdf-anchor-page-input"
              onChange={(e) => setPageNumber(Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
              className="w-20 h-8 text-xs"
            />
          </label>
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
            data-testid="capture-pdf-anchor-btn"
            onClick={handleCapture}
          >
            <BookmarkPlus className="w-3.5 h-3.5 mr-1.5" />
            {t('media.captureAnchor')} (#page={pageNumber})
          </Button>
        </div>
      )}
    </div>
  );
}
