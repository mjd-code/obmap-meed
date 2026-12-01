import React, { useEffect, useRef, useState, type RefObject } from "react";
import { CaseSensitive, ChevronDown, ChevronUp, Search, X } from "lucide-react";
import { Button } from "@/global/ui/button";
import { useTranslation } from "@/global/i18n";
import { cn } from "@/global/utils";

interface DocumentFindBarProps {
  open: boolean;
  onClose: () => void;
  scrollContainerRef: RefObject<HTMLDivElement>;
}

const MATCH_MARK_ATTR = "data-sidra-find-match";

function clearHighlightedMatches(container: HTMLElement | null) {
  if (!container) return;
  const marks = container.querySelectorAll<HTMLElement>(`mark[${MATCH_MARK_ATTR}]`);
  marks.forEach((mark) => {
    const parent = mark.parentNode;
    if (!parent) return;
    parent.replaceChild(document.createTextNode(mark.textContent || ""), mark);
    parent.normalize();
  });
}

function highlightMatchesInContainer(
  container: HTMLElement | null,
  query: string,
  matchCase: boolean,
): HTMLElement[] {
  clearHighlightedMatches(container);
  const needle = query.trim();
  if (!container || !needle) return [];

  const targetRoot =
    container.querySelector<HTMLElement>('[data-testid="foldable-markdown-root"]') ?? container;
  const cmpNeedle = matchCase ? needle : needle.toLowerCase();
  const walker = document.createTreeWalker(targetRoot, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  let current: Node | null;
  while ((current = walker.nextNode())) {
    const parentEl = (current as Text).parentElement;
    if (!parentEl || parentEl.closest("script, style, mark")) continue;
    textNodes.push(current as Text);
  }

  const createdMarks: HTMLElement[] = [];
  for (const textNode of textNodes) {
    const raw = textNode.nodeValue || "";
    const hay = matchCase ? raw : raw.toLowerCase();
    let idx = hay.indexOf(cmpNeedle);
    if (idx === -1) continue;

    const frag = document.createDocumentFragment();
    let cursor = 0;
    while (idx !== -1) {
      if (idx > cursor) {
        frag.appendChild(document.createTextNode(raw.slice(cursor, idx)));
      }
      const mark = document.createElement("mark");
      mark.setAttribute(MATCH_MARK_ATTR, "true");
      mark.className = "rounded px-0.5 bg-warning/40 text-foreground";
      mark.textContent = raw.slice(idx, idx + needle.length);
      frag.appendChild(mark);
      createdMarks.push(mark);
      cursor = idx + needle.length;
      idx = hay.indexOf(cmpNeedle, cursor);
    }
    if (cursor < raw.length) {
      frag.appendChild(document.createTextNode(raw.slice(cursor)));
    }
    textNode.parentNode?.replaceChild(frag, textNode);
  }

  return createdMarks;
}

/**
 * In-note Find bar for Reading Mode (`Ctrl/Cmd+F` or Header Search icon).
 * Non-destructively highlights matching text inside the rendered DOM and steps through results.
 */
export const DocumentFindBar: React.FC<DocumentFindBarProps> = ({
  open,
  onClose,
  scrollContainerRef,
}) => {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const marksRef = useRef<HTMLElement[]>([]);
  const [query, setQuery] = useState("");
  const [matchCase, setMatchCase] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [totalMatches, setTotalMatches] = useState(0);

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => inputRef.current?.focus());
    } else {
      clearHighlightedMatches(scrollContainerRef.current);
      marksRef.current = [];
      setQuery("");
      setTotalMatches(0);
      setActiveIdx(0);
    }
  }, [open, scrollContainerRef]);

  useEffect(() => {
    if (!open) return;
    const container = scrollContainerRef.current;
    const found = highlightMatchesInContainer(container, query, matchCase);
    marksRef.current = found;
    setTotalMatches(found.length);
    setActiveIdx(found.length > 0 ? 0 : 0);
    return () => clearHighlightedMatches(container);
  }, [open, query, matchCase, scrollContainerRef]);

  useEffect(() => {
    const marks = marksRef.current;
    marks.forEach((m, idx) => {
      if (idx === activeIdx) {
        m.className = "rounded px-0.5 bg-primary text-primary-foreground ring-2 ring-primary/60";
        m.scrollIntoView?.({ behavior: "smooth", block: "center" });
      } else {
        m.className = "rounded px-0.5 bg-warning/40 text-foreground";
      }
    });
  }, [activeIdx, totalMatches]);

  if (!open) return null;

  const step = (delta: 1 | -1) => {
    if (totalMatches === 0) return;
    setActiveIdx((prev) => (prev + delta + totalMatches) % totalMatches);
  };

  return (
    <div
      data-testid="document-find-bar"
      className="flex items-center gap-1.5 px-3 py-1.5 border-b border-border/60 bg-muted/40 backdrop-blur-md shrink-0"
    >
      <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          } else if (e.key === "Enter") {
            e.preventDefault();
            step(e.shiftKey ? -1 : 1);
          }
        }}
        placeholder={t("editor.findPlaceholder")}
        data-testid="document-find-input"
        className="flex-1 min-w-0 h-7 bg-background/80 border border-border/60 rounded-md px-2.5 sidra-text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary/70"
      />
      <span
        data-testid="document-find-counter"
        className="sidra-text-2xs font-mono text-muted-foreground whitespace-nowrap px-1"
      >
        {totalMatches > 0 ? `${activeIdx + 1} / ${totalMatches}` : query.trim() ? t("editor.findNoMatches") : "0 / 0"}
      </span>
      <Button
        type="button"
        variant={matchCase ? "secondary" : "ghost"}
        size="icon"
        onClick={() => setMatchCase((v) => !v)}
        aria-pressed={matchCase}
        className="h-7 w-7"
        title={t("editor.findMatchCase")}
        aria-label={t("editor.findMatchCase")}
      >
        <CaseSensitive className={cn("w-3.5 h-3.5", matchCase && "text-primary")} />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={totalMatches === 0}
        onClick={() => step(-1)}
        className="h-7 w-7"
        title={t("editor.findPrev")}
        aria-label={t("editor.findPrev")}
      >
        <ChevronUp className="w-3.5 h-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={totalMatches === 0}
        onClick={() => step(1)}
        className="h-7 w-7"
        title={t("editor.findNext")}
        aria-label={t("editor.findNext")}
      >
        <ChevronDown className="w-3.5 h-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onClose}
        data-testid="document-find-close"
        className="h-7 w-7"
        title={t("editor.findClose")}
        aria-label={t("editor.findClose")}
      >
        <X className="w-3.5 h-3.5" />
      </Button>
    </div>
  );
};
