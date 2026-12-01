import { useCallback, useEffect, useRef, useState } from "react";
import type { EditorMode } from "@/domains/editor/shared/utils/editor.types";

interface PendingAnchor {
  ratio: number;
  headingId?: string;
  targetLine?: number;
}

/**
 * Preserves scroll and heading anchor continuity when toggling between Reading,
 * Live Preview, and Source modes on a single unified scroll container, and tracks
 * normalized `scrollProgress`, `isScrollable`, and `scrollDirection`.
 */
export function useScrollAnchorSync(activeMode: EditorMode, documentKey: string) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pendingAnchorRef = useRef<PendingAnchor | null>(null);
  const lastScrollTopRef = useRef(0);

  const [scrollProgress, setScrollProgress] = useState(0);
  const [isScrollable, setIsScrollable] = useState(false);
  const [scrollDirection, setScrollDirection] = useState<"up" | "down">("up");

  const captureAnchor = useCallback((override?: Partial<PendingAnchor>) => {
    const el = scrollContainerRef.current;
    let ratio = 0;
    let detectedHeadingId: string | undefined;

    if (el) {
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      ratio = maxScroll > 0 ? Math.min(1, Math.max(0, el.scrollTop / maxScroll)) : 0;

      // Locate top-most visible heading inside the viewport for cleaner semantic sync
      const containerTop = el.getBoundingClientRect().top;
      const headings = el.querySelectorAll<HTMLElement>("[data-heading-id]");
      for (const h of headings) {
        const top = h.getBoundingClientRect().top - containerTop;
        if (top <= 80) {
          detectedHeadingId = h.getAttribute("data-heading-id") ?? undefined;
        } else {
          break;
        }
      }
    }

    pendingAnchorRef.current = {
      ratio,
      headingId: override?.headingId ?? detectedHeadingId,
      targetLine: override?.targetLine,
    };
  }, []);

  // Reset scroll metrics when switching documents
  useEffect(() => {
    lastScrollTopRef.current = 0;
    setScrollProgress(0);
    setScrollDirection("up");
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = 0;
      setIsScrollable(el.scrollHeight - el.clientHeight > 40);
    }
  }, [documentKey]);

  // Restore captured scroll anchor or jump to target line after mode change mounts
  useEffect(() => {
    const anchor = pendingAnchorRef.current;
    if (!anchor) return;
    pendingAnchorRef.current = null;

    const rafId = requestAnimationFrame(() => {
      if (typeof anchor.targetLine === "number" && activeMode !== "reading") {
        window.dispatchEvent(
          new CustomEvent("sidra-jump-heading", {
            detail: { line: anchor.targetLine, id: anchor.headingId },
          }),
        );
        return;
      }

      const el = scrollContainerRef.current;
      if (!el) return;
      if (anchor.headingId && activeMode === "reading") {
        const headingEl = el.querySelector<HTMLElement>(
          `[data-heading-id="${CSS.escape(anchor.headingId)}"]`,
        );
        if (headingEl) {
          headingEl.scrollIntoView({ behavior: "auto", block: "start" });
          return;
        }
      }
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      if (maxScroll > 0) {
        el.scrollTop = Math.round(anchor.ratio * maxScroll);
      }
    });

    return () => cancelAnimationFrame(rafId);
  }, [activeMode]);

  // Track scroll progress & direction smoothly
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    let rafId: number | null = null;
    const syncMetrics = () => {
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      setIsScrollable(maxScroll > 48);
      setScrollProgress(maxScroll > 0 ? Math.min(1, Math.max(0, el.scrollTop / maxScroll)) : 0);

      const delta = el.scrollTop - lastScrollTopRef.current;
      if (Math.abs(delta) > 8) {
        setScrollDirection(delta > 0 && el.scrollTop > 48 ? "down" : "up");
        lastScrollTopRef.current = el.scrollTop;
      }
    };

    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        syncMetrics();
      });
    };

    syncMetrics();
    el.addEventListener("scroll", handleScroll, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(syncMetrics);
      ro.observe(el);
    }

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      el.removeEventListener("scroll", handleScroll);
      ro?.disconnect();
    };
  }, [activeMode, documentKey]);

  return {
    scrollContainerRef,
    captureAnchor,
    scrollProgress,
    isScrollable,
    scrollDirection,
  };
}
