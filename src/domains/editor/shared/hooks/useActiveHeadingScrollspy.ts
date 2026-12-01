import { useEffect, useState, type RefObject } from "react";
import type { HeadingNode } from "@/domains/editor/shared/utils/headingTree";

/**
 * Tracks the currently active heading ID inside `scrollContainerRef` for live
 * outline highlighting and emits `sidra-active-heading` for the Right Dock outline.
 */
export function useActiveHeadingScrollspy(
  scrollContainerRef: RefObject<HTMLDivElement>,
  headings: readonly HeadingNode[],
  isReading: boolean,
) {
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(
    headings[0]?.id ?? null,
  );

  useEffect(() => {
    setActiveHeadingId(headings[0]?.id ?? null);
  }, [headings]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || headings.length === 0) return;

    let rafId: number | null = null;

    const updateActive = () => {
      const containerTop = el.getBoundingClientRect().top;
      let currentId: string | null = headings[0]?.id ?? null;

      if (isReading) {
        for (const h of headings) {
          const target = el.querySelector<HTMLElement>(`[data-heading-id="${CSS.escape(h.id)}"]`);
          if (!target) continue;
          const top = target.getBoundingClientRect().top - containerTop;
          if (top <= 110) {
            currentId = h.id;
          } else {
            break;
          }
        }
      }

      setActiveHeadingId((prev) => {
        if (prev !== currentId && typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("sidra-active-heading", { detail: { id: currentId } }),
          );
        }
        return currentId;
      });
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        updateActive();
      });
    };

    updateActive();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      el.removeEventListener("scroll", onScroll);
    };
  }, [scrollContainerRef, headings, isReading]);

  return activeHeadingId;
}
