import { lazy, Suspense } from 'react';
import { BookMarked, ShieldCheck } from 'lucide-react';
import { Badge } from '@/global/ui/badge';
import { Button } from '@/global/ui/button';
import { HelpHint } from '@/global/components/HelpHint';
import { useInterfaceProfile, useTranslation } from '@/global/i18n';
import type { DeepAnchorSpec } from '@/domains/vault/shared/utils/mediaDeepAnchors';
import type { ParsedEpubSummary } from '@/domains/vault/shared/utils/epubArchiveParser';

const LazyPdfViewer = lazy(() => import('@/domains/graph/components/viewers/LazyPdfViewer'));
const LazyEpubViewer = lazy(() => import('@/domains/graph/components/viewers/LazyEpubViewer'));
const LazyAudioVideoViewer = lazy(
  () => import('@/domains/graph/components/viewers/LazyAudioVideoViewer'),
);
const LazyImageRegionViewer = lazy(
  () => import('@/domains/graph/components/viewers/LazyImageRegionViewer'),
);

export interface MediaPreviewNode {
  id: string;
  name: string;
  mediaType?: 'image' | 'audio' | 'video' | 'pdf' | 'epub';
  dataUrl?: string;
  mimeType?: string;
  storagePath?: string;
}

interface NodeMediaPreviewProps {
  node: MediaPreviewNode;
  onOpenCompanionNote?: () => void;
  onCaptureAnchor?: (spec: DeepAnchorSpec, excerpt?: string) => void;
  onIndexedEpub?: (summary: ParsedEpubSummary) => void;
}

/**
 * Layer 1-3 Lazy Media Preview Shell (`media-and-annotations.md`, `ADR-0031`).
 * Heavy format decoders (`EPUB`, `PDF`, `Audio/Video`, `Image Region`) are loaded on demand via
 * `React.lazy` so main entry JS stays below 350 KB while source binaries remain untouched.
 */
export const NodeMediaPreview = ({
  node,
  onOpenCompanionNote,
  onCaptureAnchor,
  onIndexedEpub,
}: NodeMediaPreviewProps) => {
  const { t } = useTranslation();
  const { interfaceProfile } = useInterfaceProfile();
  const isMinimalProfile = interfaceProfile === 'minimal';

  if (!node.dataUrl) {
    return null;
  }

  const loadingFallback = (
    <div
      className="rounded-lg border border-border bg-muted/20 p-6 text-center text-xs text-muted-foreground"
      data-testid="media-viewer-loading"
    >
      {t('media.viewerLoading')}
    </div>
  );

  const resolvedMedia = (() => {
    switch (node.mediaType) {
      case 'image':
        return (
          <LazyImageRegionViewer
            nodeName={node.name}
            dataUrl={node.dataUrl}
            onCaptureAnchor={onCaptureAnchor}
          />
        );
      case 'audio':
      case 'video':
        return (
          <LazyAudioVideoViewer
            kind={node.mediaType}
            nodeName={node.name}
            dataUrl={node.dataUrl}
            mimeType={node.mimeType}
            onCaptureAnchor={onCaptureAnchor}
          />
        );
      case 'pdf':
        return (
          <LazyPdfViewer
            nodeName={node.name}
            dataUrl={node.dataUrl}
            storagePath={node.storagePath}
            onCaptureAnchor={onCaptureAnchor}
          />
        );
      case 'epub':
        return (
          <LazyEpubViewer
            nodeName={node.name}
            dataUrl={node.dataUrl}
            onCaptureAnchor={onCaptureAnchor}
            onIndexedEpub={onIndexedEpub}
          />
        );
      default:
        return null;
    }
  })();

  if (!resolvedMedia) {
    return null;
  }

  return (
    <div className="space-y-2" data-testid="node-media-preview-shell">
      {(!isMinimalProfile || onOpenCompanionNote) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!isMinimalProfile && (
            <div className="flex items-center gap-1.5">
              <Badge variant="outline" className="text-[11px] gap-1 font-normal">
                <ShieldCheck className="w-3 h-3 text-emerald-500" />
                {t('media.sourceSovereigntyBadge')}
              </Badge>
              <HelpHint topic="media-anchors" />
            </div>
          )}
          {onOpenCompanionNote && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="open-companion-note-btn"
              onClick={onOpenCompanionNote}
              className="h-7 text-xs"
            >
              <BookMarked className="w-3.5 h-3.5 mr-1.5" />
              {t('media.openCompanionNote')}
            </Button>
          )}
        </div>
      )}
      <Suspense fallback={loadingFallback}>{resolvedMedia}</Suspense>
    </div>
  );
};
