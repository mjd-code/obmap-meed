import { useEffect, useSyncExternalStore } from "react";

const KEYBOARD_DELTA_PX = 120;
const SHORT_MOBILE_HEIGHT_PX = 540;
const MOBILE_MAX_WIDTH_PX = 639;

let imeOrShortViewport = false;
const activeEditingSources = new Set<string>();
const listeners = new Set<() => void>();

function computeCompactState(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.innerWidth <= MOBILE_MAX_WIDTH_PX &&
    imeOrShortViewport &&
    activeEditingSources.size > 0
  );
}

let cachedCompactSnapshot = false;

function notifyViewportCompactChange() {
  const next = computeCompactState();
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-mobile-ime-open", next ? "true" : "false");
  }
  if (next === cachedCompactSnapshot) return;
  cachedCompactSnapshot = next;
  for (const listener of listeners) {
    listener();
  }
}

export function setMobileEditorEditing(editing: boolean, sourceId = "__default__"): void {
  const prevSize = activeEditingSources.size;
  const hadSource = activeEditingSources.has(sourceId);
  if (editing) {
    if (hadSource) return;
    activeEditingSources.add(sourceId);
  } else {
    if (sourceId === "__default__") {
      if (prevSize === 0) return;
      activeEditingSources.clear();
    } else {
      if (!hadSource) return;
      activeEditingSources.delete(sourceId);
    }
  }
  notifyViewportCompactChange();
}

export function useMobileKeyboardCompact(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => cachedCompactSnapshot,
    () => false,
  );
}

function scrollFocusedElementIntoView() {
  const active = document.activeElement as HTMLElement | null;
  if (!active || active === document.body) return;

  const cmEditor = active.closest(".cm-editor");
  if (cmEditor) {
    const activeLine = cmEditor.querySelector<HTMLElement>(".cm-activeLine");
    if (activeLine) {
      activeLine.scrollIntoView({ block: "nearest", behavior: "smooth" });
      return;
    }
  }

  const tag = active.tagName;
  if (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    active.isContentEditable
  ) {
    active.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
}

/**
 * Tracks mobile/tablet virtual keyboard height via window.visualViewport,
 * updates `--sidra-viewport-h` on :root, and scrolls the active cursor/input into view.
 */
export function useVisualViewport() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const root = document.documentElement;
    let prevKeyboardOpen = false;
    let rafId: number | null = null;

    const scheduleScrollToActive = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        scrollFocusedElementIntoView();
        rafId = null;
      });
    };

    const syncViewport = () => {
      const vv = window.visualViewport;
      if (vv && vv.scale > 1.05) return;
      const height = vv ? vv.height : window.innerHeight;
      root.style.setProperty("--sidra-viewport-h", `${Math.round(height)}px`);

      const isKeyboardOpen =
        window.innerHeight - height > KEYBOARD_DELTA_PX ||
        (window.innerWidth <= MOBILE_MAX_WIDTH_PX && height < SHORT_MOBILE_HEIGHT_PX);
      imeOrShortViewport = isKeyboardOpen;
      notifyViewportCompactChange();
      if (isKeyboardOpen && !prevKeyboardOpen) {
        scheduleScrollToActive();
      }
      prevKeyboardOpen = isKeyboardOpen;
    };

    const handleFocusIn = () => {
      if (prevKeyboardOpen) scheduleScrollToActive();
    };

    syncViewport();
    window.addEventListener("resize", syncViewport);
    window.addEventListener("focusin", handleFocusIn);
    window.visualViewport?.addEventListener("resize", syncViewport);
    window.visualViewport?.addEventListener("scroll", syncViewport);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", syncViewport);
      window.removeEventListener("focusin", handleFocusIn);
      window.visualViewport?.removeEventListener("resize", syncViewport);
      window.visualViewport?.removeEventListener("scroll", syncViewport);
      root.style.removeProperty("--sidra-viewport-h");
      root.removeAttribute("data-mobile-ime-open");
      imeOrShortViewport = false;
      notifyViewportCompactChange();
    };
  }, []);
}
