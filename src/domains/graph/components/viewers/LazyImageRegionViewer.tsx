import { useState } from 'react';
import { BookmarkPlus, Crop } from 'lucide-react';
import { Button } from '@/global/ui/button';
import { Input } from '@/global/ui/input';
import { useTranslation } from '@/global/i18n';
import type { DeepAnchorSpec, ImageRegionRect } from '@/domains/vault/shared/utils/mediaDeepAnchors';

export interface LazyImageRegionViewerProps {
  nodeName: string;
  dataUrl: string;
  onCaptureAnchor?: (spec: DeepAnchorSpec, excerpt?: string) => void;
}

function clampPct(value: number, max = 100): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(max, Math.round(value)));
}

export default function LazyImageRegionViewer({
  nodeName,
  dataUrl,
  onCaptureAnchor,
}: LazyImageRegionViewerProps) {
  const { t } = useTranslation();
  const [rect, setRect] = useState<ImageRegionRect>({
    x: 15,
    y: 15,
    w: 40,
    h: 35,
    unit: 'percent',
  });
  const [noteExcerpt, setNoteExcerpt] = useState('');

  const updateField = (field: 'x' | 'y' | 'w' | 'h', raw: string) => {
    const val = clampPct(Number.parseFloat(raw));
    setRect((prev) => ({
      ...prev,
      [field]: field === 'w' || field === 'h' ? Math.max(5, val) : Math.min(95, val),
    }));
  };

  const handleCapture = () => {
    onCaptureAnchor?.({ kind: 'image', rect }, noteExcerpt);
    setNoteExcerpt('');
  };

  return (
    <div
      className="bg-muted/30 rounded-lg p-4 border border-border space-y-3"
      data-testid="lazy-image-viewer"
    >
      <div className="relative rounded-lg overflow-hidden bg-background/60 flex justify-center">
        <div className="relative inline-block">
          <img
            src={dataUrl}
            alt={nodeName}
            className="max-w-full max-h-[460px] object-contain rounded"
          />
          {onCaptureAnchor && (
            <div
              aria-hidden="true"
              className="absolute border-2 border-primary bg-primary/15 pointer-events-none rounded-sm"
              style={{
                left: `${rect.x}%`,
                top: `${rect.y}%`,
                width: `${Math.min(100 - rect.x, rect.w)}%`,
                height: `${Math.min(100 - rect.y, rect.h)}%`,
              }}
            />
          )}
        </div>
      </div>

      {onCaptureAnchor && (
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Crop className="w-3.5 h-3.5 text-primary" />
            <span className="font-medium">{t('media.image.regionLabel')}</span>
            {(['x', 'y', 'w', 'h'] as const).map((field) => (
              <label key={field} className="flex items-center gap-1">
                <span>{t(`media.image.${field}Label` as const)}</span>
                <Input
                  type="number"
                  min={field === 'w' || field === 'h' ? 5 : 0}
                  max={100}
                  value={rect[field]}
                  onChange={(e) => updateField(field, e.target.value)}
                  className="w-16 h-7 text-xs px-1.5"
                />
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              data-testid="capture-image-anchor-btn"
              onClick={handleCapture}
            >
              <BookmarkPlus className="w-3.5 h-3.5 mr-1.5" />
              {t('media.captureAnchor')} (#xywh={rect.x},{rect.y},{rect.w},{rect.h})
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
