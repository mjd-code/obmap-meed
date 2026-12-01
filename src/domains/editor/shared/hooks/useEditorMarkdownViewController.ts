import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EditorView } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import { openSearchPanel } from "@codemirror/search";
import {
  createEditorExtensions,
  appearanceTheme,
  appearanceCompartment,
} from "@/domains/editor/shared/utils/cmSetup";
import { createEditorApi } from "@/domains/editor/shared/utils/editorApi";
import { setActiveEditor } from "@/global/utils/activeEditor";
import {
  countWords,
  splitDocument,
  replaceBody,
} from "@/domains/editor/shared/utils/frontmatterField";
import type { SuggestSource } from "@/domains/editor/shared/utils/suggestions";
import type { EditorApi, EditorMode } from "@/domains/editor/shared/utils/editor.types";
import type { ResolvedMediaEmbed } from "@/global/components/MarkdownMediaEmbed";
import { useNodeStore } from "@/global/stores";
import { useEditorSettingsStore } from "@/domains/editor/shared/stores/useEditorSettingsStore";
import { fontEngine } from "@/domains/settings/shared/api/FontEngine";
import {
  resolveFootnotePreview,
  resolveWikilinkPreview,
  type EditorHoverPreviewData,
  type HoverPreviewNodeLike,
} from "@/domains/editor/shared/utils/hoverPreviewResolver";
import {
  splitDocumentFootnotes,
  assembleDocumentWithFootnotes,
  upsertFootnoteDefinition,
} from "@/domains/editor/shared/utils/footnoteParser";

interface UseEditorMarkdownViewControllerProps {
  value: string;
  onChange: (next: string) => void;
  mode: EditorMode;
  placeholder?: string;
  onWikilinkClick?: (target: string) => void;
  onTagClick?: (tag: string) => void;
  onSave?: () => void;
  onApiReady?: (api: EditorApi | null) => void;
}

export function useEditorMarkdownViewController({
  value,
  onChange,
  mode,
  placeholder,
  onWikilinkClick,
  onTagClick,
  onSave,
  onApiReady,
}: UseEditorMarkdownViewControllerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [view, setView] = useState<EditorView | null>(null);
  const valueRef = useRef(value);
  const changeRef = useRef(onChange);
  const saveRef = useRef(onSave);
  const apiReadyRef = useRef(onApiReady);
  const handlersRef = useRef({ onWikilinkClick, onTagClick });
  const [api, setApi] = useState<EditorApi | null>(null);

  valueRef.current = value;
  changeRef.current = onChange;
  saveRef.current = onSave;
  apiReadyRef.current = onApiReady;
  handlersRef.current = { onWikilinkClick, onTagClick };

  const { cleanBody, definitionsMap } = useMemo(() => {
    const { body: rawBody } = splitDocument(value);
    return splitDocumentFootnotes(rawBody);
  }, [value]);

  const cleanBodyRef = useRef(cleanBody);
  cleanBodyRef.current = cleanBody;

  const definitionsMapRef = useRef(definitionsMap);
  definitionsMapRef.current = definitionsMap;

  const nodes = useNodeStore((state) => state.nodes);
  const nodesRef = useRef<HoverPreviewNodeLike[]>([]);
  nodesRef.current = nodes as HoverPreviewNodeLike[];
  const suggestRef = useRef<SuggestSource>({ files: [], tags: [] });
  suggestRef.current = useMemo<SuggestSource>(() => {
    const tags = new Set<string>();
    nodes.forEach((n) => n.tags?.forEach((t) => tags.add(t)));
    return {
      files: nodes
        .filter((n) => n.type !== "folder")
        .map((n) => ({ name: n.name, type: n.type })),
      tags: Array.from(tags).sort(),
      properties: ["title", "tags", "aliases", "created", "updated", "status"],
    };
  }, [nodes]);

  const resolveMediaEmbed = useCallback(
    (target: string): ResolvedMediaEmbed | null => {
      const clean = target.split("|")[0]?.split("#")[0]?.trim().toLowerCase();
      if (!clean) return null;
      const match = nodes.find(
        (n) =>
          (n.type === "media" || n.type === "pdf") &&
          n.name.trim().toLowerCase() === clean,
      );
      if (!match || !match.dataUrl) return null;
      return {
        name: match.name,
        dataUrl: match.dataUrl,
        mediaType: match.mediaType ?? (match.type === "pdf" ? "pdf" : undefined),
      };
    },
    [nodes],
  );

  const isReading = mode === "reading";

  const appearance = useEditorSettingsStore((s) => s.appearance);
  const behavior = useEditorSettingsStore((s) => s.behavior);
  const suggestions = useEditorSettingsStore((s) => s.suggestions);
  const toolbarSettings = useEditorSettingsStore((s) => s.toolbar);

  const settingsRef = useRef({ appearance, behavior, suggestions });
  settingsRef.current = { appearance, behavior, suggestions };

  const [editingPopover, setEditingPopover] = useState<{
    isOpen: boolean;
    label: string;
    virtualElement: { getBoundingClientRect: () => DOMRect } | null;
  }>({ isOpen: false, label: "", virtualElement: null });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const handleOpenPopover = (e: Event) => {
      const customEvt = e as CustomEvent<{ label: string; rect: DOMRect }>;
      const { label, rect } = customEvt.detail;
      setEditingPopover({
        isOpen: true,
        label,
        virtualElement: {
          getBoundingClientRect: () => rect,
        },
      });
    };

    host.addEventListener("open-footnote-popover", handleOpenPopover);
    return () => {
      host.removeEventListener("open-footnote-popover", handleOpenPopover);
    };
  }, []);

  const structuralKey = JSON.stringify({
    behavior,
    suggestions,
    lineNumbers: appearance.showLineNumbers,
    activeLine: appearance.highlightActiveLine,
    selectionMatches: appearance.highlightSelectionMatches,
  });

  useEffect(() => {
    if (isReading || !hostRef.current) {
      setView(null);
      apiReadyRef.current?.(null);
      return;
    }

    const editorApi = createEditorApi(() => viewRef.current);
    const state = EditorState.create({
      doc: cleanBodyRef.current,
      extensions: createEditorExtensions({
        mode: mode === "live" ? "live" : "source",
        placeholder,
        settings: settingsRef.current,
        getSuggestSource: () => suggestRef.current,
        getTableContext: () => ({
          definitionsMap: definitionsMapRef.current,
          onWikilinkClick: handlersRef.current.onWikilinkClick,
          onTagClick: handlersRef.current.onTagClick,
        }),
        handlers: {
          onWikilinkClick: (t) => handlersRef.current.onWikilinkClick?.(t),
          onTagClick: (t) => handlersRef.current.onTagClick?.(t),
        },
        onChange: (nextCleanBody) => {
          isInternalChangeRef.current = true;
          cleanBodyRef.current = nextCleanBody;
          const bodyWithFootnotes = assembleDocumentWithFootnotes(
            nextCleanBody,
            definitionsMapRef.current,
          );
          const doc = replaceBody(valueRef.current, bodyWithFootnotes);
          valueRef.current = doc;
          changeRef.current(doc);
        },
        onSave: () => saveRef.current?.(),
      }),
    });

    const cmView = new EditorView({ state, parent: hostRef.current });
    viewRef.current = cmView;
    setView(cmView);
    setApi(editorApi);
    setActiveEditor(editorApi);
    apiReadyRef.current?.(editorApi);

    return () => {
      cmView.destroy();
      viewRef.current = null;
      setView(null);
      setApi(null);
      setActiveEditor(null);
      apiReadyRef.current?.(null);
    };
  }, [mode, isReading, placeholder, structuralKey]);

  useEffect(() => {
    const cmView = viewRef.current;
    if (!cmView) return;
    cmView.dispatch({
      effects: appearanceCompartment.reconfigure(appearanceTheme(appearance)),
    });
  }, [appearance]);

  useEffect(() => {
    return fontEngine.onTypographyInvalidated(() => {
      viewRef.current?.requestMeasure();
    });
  }, []);

  useEffect(() => {
    if (isReading) return;
    const handleJumpHeading = (e: Event) => {
      const cmView = viewRef.current;
      if (!cmView) return;
      const detail = (e as CustomEvent<{ line?: number; id?: string }>).detail;
      if (typeof detail?.line !== "number" || detail.line < 0) return;
      const { body } = splitDocument(valueRef.current);
      const prefix = valueRef.current.slice(0, valueRef.current.length - body.length);
      const prefixLines = prefix ? prefix.split("\n").length - 1 : 0;
      const targetLine = Math.min(Math.max(1, detail.line - prefixLines + 1), cmView.state.doc.lines);
      const lineInfo = cmView.state.doc.line(targetLine);
      cmView.dispatch({
        selection: { anchor: lineInfo.from },
        effects: EditorView.scrollIntoView(lineInfo.from, { y: "start" }),
      });
      cmView.focus();
    };

    const handleOpenSearch = () => {
      const cmView = viewRef.current;
      if (!cmView) return;
      openSearchPanel(cmView);
    };

    const handleFocusBody = () => {
      const cmView = viewRef.current;
      if (!cmView) return;
      cmView.focus();
    };

    window.addEventListener("sidra-jump-heading", handleJumpHeading);
    window.addEventListener("sidra-editor-open-search", handleOpenSearch);
    window.addEventListener("sidra-editor-focus-body", handleFocusBody);
    return () => {
      window.removeEventListener("sidra-jump-heading", handleJumpHeading);
      window.removeEventListener("sidra-editor-open-search", handleOpenSearch);
      window.removeEventListener("sidra-editor-focus-body", handleFocusBody);
    };
  }, [isReading]);

  const isInternalChangeRef = useRef(false);

  useEffect(() => {
    const cmView = viewRef.current;
    if (!cmView) return;
    const current = cmView.state.doc.toString();

    if (current === cleanBody) {
      isInternalChangeRef.current = false;
      return;
    }

    if (isInternalChangeRef.current) {
      isInternalChangeRef.current = false;
      return;
    }

    cmView.dispatch({
      changes: { from: 0, to: current.length, insert: cleanBody },
    });
  }, [cleanBody]);

  const words = useMemo(() => countWords(value), [value]);

  const handleSaveFootnote = (label: string, newText: string) => {
    const updatedDoc = upsertFootnoteDefinition(
      valueRef.current,
      label,
      newText,
    );
    changeRef.current(updatedDoc);
  };

  const handleJumpToCitation = () => {
    window.dispatchEvent(
      new CustomEvent("jump-to-citation-section", {
        detail: { label: editingPopover.label },
      }),
    );
  };

  const handleFocusEditor = () => {
    if (api) setActiveEditor(api);
  };

  const [hoverPreview, setHoverPreview] = useState<{
    data: EditorHoverPreviewData;
    rect: { left: number; top: number; bottom: number; width: number };
  } | null>(null);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelHoverClose = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  };

  const handleSurfaceMouseOver = (e: React.MouseEvent<HTMLElement>) => {
    if (typeof window !== "undefined" && window.matchMedia) {
      const canHover = window.matchMedia("(hover: hover)").matches;
      if (!canHover) return;
    }
    const rawTarget = e.target as HTMLElement | null;
    if (!rawTarget) return;
    const el = rawTarget.closest("[data-wikilink], .wikilink[data-target], [data-footnote-label]") as HTMLElement | null;
    if (!el) return;
    cancelHoverClose();
    const r = el.getBoundingClientRect();
    const rect = { left: r.left, top: r.top, bottom: r.bottom, width: r.width };
    const footnoteLabel = el.getAttribute("data-footnote-label");
    if (footnoteLabel) {
      setHoverPreview({ data: resolveFootnotePreview(footnoteLabel, definitionsMapRef.current), rect });
      return;
    }
    const wikilinkTarget = el.getAttribute("data-wikilink") || el.getAttribute("data-target") || "";
    if (wikilinkTarget) {
      setHoverPreview({ data: resolveWikilinkPreview(wikilinkTarget, nodesRef.current), rect });
    }
  };

  const handleSurfaceMouseOut = (e: React.MouseEvent<HTMLElement>) => {
    const rawTarget = e.target as HTMLElement | null;
    const related = e.relatedTarget as HTMLElement | null;
    if (!rawTarget) return;
    const el = rawTarget.closest("[data-wikilink], .wikilink[data-target], [data-footnote-label]");
    if (!el || (related && el.contains(related))) return;
    cancelHoverClose();
    hoverTimerRef.current = setTimeout(() => setHoverPreview(null), 90);
  };

  const handleCardMouseEnter = () => cancelHoverClose();
  const handleCardMouseLeave = () => {
    cancelHoverClose();
    hoverTimerRef.current = setTimeout(() => setHoverPreview(null), 90);
  };
  const dismissHoverPreview = () => {
    cancelHoverClose();
    setHoverPreview(null);
  };

  useEffect(() => () => cancelHoverClose(), []);

  return {
    hostRef,
    view,
    api,
    cleanBody,
    definitionsMap,
    isReading,
    toolbarSettings,
    editingPopover,
    setEditingPopover,
    words,
    hoverPreview,
    resolveMediaEmbed,
    handleSurfaceMouseOver,
    handleSurfaceMouseOut,
    handleCardMouseEnter,
    handleCardMouseLeave,
    dismissHoverPreview,
    handleSaveFootnote,
    handleJumpToCitation,
    handleFocusEditor,
  };
}
