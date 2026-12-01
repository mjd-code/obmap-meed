import React, { useState } from "react";
import { FileImage, Maximize2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/global/ui/dialog";

export interface ResolvedMediaEmbed {
  name: string;
  dataUrl: string;
  mediaType?: "image" | "audio" | "video" | "pdf" | "epub";
}

interface MarkdownMediaEmbedProps {
  target: string;
  resolved: ResolvedMediaEmbed | null;
  onWikilinkClick?: (target: string) => void;
}

/**
 * Renders inline vault embeds (`![[filename]]`) seamlessly inside Reading Mode,
 * supporting images (with click-to-lightbox), audio, video, and graceful wikilink fallback.
 */
export const MarkdownMediaEmbed: React.FC<MarkdownMediaEmbedProps> = ({
  target,
  resolved,
  onWikilinkClick,
}) => {
  const [lightboxOpen, setLightboxOpen] = useState(false);

  if (!resolved || !resolved.dataUrl) {
    return (
      <button
        type="button"
        onClick={() => onWikilinkClick?.(target)}
        className="inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-muted/40 px-2 py-0.5 sidra-text-xs text-primary hover:bg-muted/70 transition-colors cursor-pointer"
      >
        <FileImage className="w-3.5 h-3.5 opacity-80" />
        <span>{target}</span>
      </button>
    );
  }

  if (resolved.mediaType === "audio") {
    return (
      <figure className="my-3 rounded-xl border border-border/60 bg-muted/20 p-3 space-y-1.5">
        <figcaption className="sidra-text-xs font-medium text-muted-foreground">{resolved.name}</figcaption>
        <audio controls src={resolved.dataUrl} className="w-full h-9" />
      </figure>
    );
  }

  if (resolved.mediaType === "video") {
    return (
      <figure className="my-3 rounded-xl border border-border/60 bg-muted/20 overflow-hidden">
        <video controls src={resolved.dataUrl} className="w-full max-h-[65vh] bg-black" />
        <figcaption className="px-3 py-1.5 sidra-text-xs text-muted-foreground">{resolved.name}</figcaption>
      </figure>
    );
  }

  if (resolved.mediaType === "image" || resolved.dataUrl.startsWith("data:image/")) {
    return (
      <>
        <figure className="my-4 group relative inline-block max-w-full rounded-xl border border-border/60 overflow-hidden bg-muted/15">
          <img
            src={resolved.dataUrl}
            alt={resolved.name}
            loading="lazy"
            onClick={() => setLightboxOpen(true)}
            className="max-w-full max-h-[70vh] object-contain cursor-zoom-in block"
          />
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label={resolved.name}
            className="absolute top-2 right-2 p-1.5 rounded-md bg-background/80 backdrop-blur border border-border/60 text-foreground opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </figure>
        {lightboxOpen && (
          <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
            <DialogContent className="max-w-[92vw] max-h-[90vh] flex flex-col p-3 overflow-hidden">
              <DialogHeader className="shrink-0">
                <DialogTitle className="sidra-text-xs truncate">{resolved.name}</DialogTitle>
              </DialogHeader>
              <div className="flex-1 min-h-0 flex items-center justify-center overflow-auto">
                <img
                  src={resolved.dataUrl}
                  alt={resolved.name}
                  className="max-w-full max-h-[78vh] object-contain rounded"
                />
              </div>
            </DialogContent>
          </Dialog>
        )}
      </>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onWikilinkClick?.(resolved.name)}
      className="inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-muted/35 px-2.5 py-1 sidra-text-xs text-primary hover:bg-muted/60 transition-colors cursor-pointer"
    >
      <FileImage className="w-3.5 h-3.5 opacity-80" />
      <span>{resolved.name}</span>
    </button>
  );
};
