import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { openGraphCanvas } from "@/domains/workspace/shared/api/graphCanvasCommands";
import { useNodeStore, useUIStore, useVaultStore } from "@/global/stores";
import { VcsMicroRevisionService } from "@/domains/vcs/shared/api/VcsMicroRevisionService";
import { summarizeNoteDiff } from "@/domains/vcs/shared/utils/notionDiffEngine";
import { translate, useTranslation } from "@/global/i18n";
import type { EditorApi, EditorMode } from "@/domains/editor/shared/utils/editor.types";
import { useEditorSettingsStore } from "@/domains/editor/shared/stores/useEditorSettingsStore";
import { splitDocument } from "@/domains/editor/shared/utils/frontmatterField";
import { splitDocumentFootnotes } from "@/domains/editor/shared/utils/footnoteParser";
import { parseHeadings, type HeadingNode } from "@/domains/editor/shared/utils/headingTree";
import {
  resolveInitialDocumentMode,
  toggleMarkdownTaskAtIndex,
} from "@/domains/editor/shared/utils/documentModeUtils";
import { useScrollAnchorSync } from "@/domains/editor/shared/hooks/useScrollAnchorSync";
import { useActiveHeadingScrollspy } from "@/domains/editor/shared/hooks/useActiveHeadingScrollspy";
import {
  appendAnchorToCompanionMarkdown,
  buildCompanionMarkdownNote,
  buildCompanionNoteName,
  formatDeepAnchor,
  isCompanionNoteForMedia,
  type DeepAnchorSpec,
} from "@/domains/vault/shared/utils/mediaDeepAnchors";
import { upsertDerivedMediaIndexEntry } from "@/domains/vault/shared/api/SidraAssetsDB";
import { flushScheduledNodeWrites } from "@/domains/vault/shared/api/VaultFileWriter";
import type { ParsedEpubSummary } from "@/domains/vault/shared/utils/epubArchiveParser";
import {
  undoActiveEditor,
  redoActiveEditor,
  canUndoActiveEditor,
  canRedoActiveEditor,
} from "@/domains/editor/shared/api/activeEditor";
import type { GraphPanelNode } from "@/domains/graph/shared/hooks/useGraphNodePanelController";

export interface UseDocumentWorkbenchControllerProps {
  node: GraphPanelNode | null;
  leafId?: string;
  leafMode?: EditorMode;
  readOnlyPreview?: boolean;
  onLeafModeChange?: (mode: EditorMode) => void;
  onClose: () => void;
  onUpdate: (node: GraphPanelNode) => void;
  onDelete: (nodeId: string) => void;
  autoSaveDelay?: number;
}

export function useDocumentWorkbenchController({
  node,
  leafMode,
  readOnlyPreview = false,
  onLeafModeChange,
  onClose,
  onUpdate,
  onDelete,
  autoSaveDelay: autoSaveDelayProp,
}: UseDocumentWorkbenchControllerProps) {
  const { t, locale } = useTranslation();
  const editorAppearance = useEditorSettingsStore((s) => s.appearance);
  const editorBehavior = useEditorSettingsStore((s) => s.behavior);
  const updateEditorAppearance = useEditorSettingsStore((s) => s.updateAppearance);
  const effectiveAutoSaveDelay = autoSaveDelayProp ?? editorBehavior.autoSaveDelay;

  const [name, setName] = useState(node?.name ?? "");
  const [content, setContent] = useState(node?.content ?? "");
  const [tags, setTags] = useState<string[]>(node?.tags ?? []);
  const [baseline, setBaseline] = useState<{
    id: string | null;
    name: string;
    content: string;
    tags: string[];
  }>({
    id: node?.id ?? null,
    name: node?.name ?? "",
    content: node?.content ?? "",
    tags: node?.tags ?? [],
  });

  const [activeMode, setActiveMode] = useState<EditorMode>(() =>
    resolveInitialDocumentMode({
      leafMode,
      defaultViewMode: editorBehavior.defaultViewMode,
      content: node?.content ?? "",
      readOnlyPreview,
    }),
  );

  const [splitPreviewOpen, setSplitPreviewOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editorApi, setEditorApi] = useState<EditorApi | null>(null);
  const [historyStatus, setHistoryStatus] = useState({ canUndo: false, canRedo: false });

  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastNodeIdRef = useRef<string | null>(node?.id ?? null);
  const latestFlushStateRef = useRef<{
    isDirty: boolean;
    node: GraphPanelNode | null;
    name: string;
    content: string;
    tags: string[];
    onUpdate: (n: GraphPanelNode) => void;
  }>({
    isDirty: false,
    node,
    name: node?.name ?? "",
    content: node?.content ?? "",
    tags: node?.tags ?? [],
    onUpdate,
  });

  const isDirty = useMemo(() => {
    if (!node) return false;
    return (
      content !== baseline.content ||
      name !== baseline.name ||
      JSON.stringify(tags) !== JSON.stringify(baseline.tags)
    );
  }, [baseline, content, name, node, tags]);

  // Only sync latestFlushStateRef when still on the same nodeId so switching notes
  // never overwrites the outgoing flush target with the incoming node.
  if ((node?.id ?? null) === lastNodeIdRef.current) {
    latestFlushStateRef.current = { isDirty, node, name, content, tags, onUpdate };
  }

  const flushPendingChanges = useCallback(() => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    const snap = latestFlushStateRef.current;
    if (snap.isDirty && snap.node && !readOnlyPreview) {
      const frozenNode = {
        ...snap.node,
        name: snap.name,
        content: snap.content,
        tags: [...snap.tags],
      };
      latestFlushStateRef.current = { ...snap, isDirty: false };
      snap.onUpdate(frozenNode);
    }
  }, [readOnlyPreview]);

  // Flush any dirty changes cleanly on unmount
  useEffect(() => () => flushPendingChanges(), [flushPendingChanges]);

  // Flush pending edits & debounced disk writes on window blur / tab hide / unload
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    const handleFlushLifecycle = () => {
      flushPendingChanges();
      void flushScheduledNodeWrites();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        handleFlushLifecycle();
      }
    };
    window.addEventListener("blur", handleFlushLifecycle);
    window.addEventListener("pagehide", handleFlushLifecycle);
    window.addEventListener("beforeunload", handleFlushLifecycle);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("blur", handleFlushLifecycle);
      window.removeEventListener("pagehide", handleFlushLifecycle);
      window.removeEventListener("beforeunload", handleFlushLifecycle);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [flushPendingChanges]);

  // Sync when switching to a different node (flush previous dirty node first!)
  useEffect(() => {
    const nextId = node?.id ?? null;
    if (nextId !== lastNodeIdRef.current) {
      flushPendingChanges();
      lastNodeIdRef.current = nextId;
      const nextName = node?.name ?? "";
      const nextContent = node?.content ?? "";
      const nextTags = node?.tags ?? [];
      latestFlushStateRef.current = {
        isDirty: false,
        node: node ?? null,
        name: nextName,
        content: nextContent,
        tags: [...nextTags],
        onUpdate,
      };
      setName(nextName);
      setContent(nextContent);
      setTags(nextTags);
      setBaseline({ id: nextId, name: nextName, content: nextContent, tags: nextTags });
      setFindOpen(false);
      setActiveMode(
        resolveInitialDocumentMode({
          leafMode,
          defaultViewMode: editorBehavior.defaultViewMode,
          content: nextContent,
          readOnlyPreview,
        }),
      );
      return;
    }

    if (node && !isDirty) {
      if (
        node.name !== baseline.name ||
        node.content !== baseline.content ||
        JSON.stringify(node.tags ?? []) !== JSON.stringify(baseline.tags)
      ) {
        setName(node.name);
        setContent(node.content);
        setTags(node.tags ?? []);
        setBaseline({
          id: node.id,
          name: node.name,
          content: node.content,
          tags: node.tags ?? [],
        });
      }
    }
  }, [baseline, editorBehavior.defaultViewMode, flushPendingChanges, isDirty, leafMode, node, onUpdate, readOnlyPreview]);

  // Force reading mode if Study Learner View becomes readOnlyPreview
  useEffect(() => {
    if (readOnlyPreview && activeMode !== "reading") {
      setActiveMode("reading");
    }
  }, [activeMode, readOnlyPreview]);

  const {
    scrollContainerRef,
    captureAnchor,
    scrollProgress,
    isScrollable,
    scrollDirection,
  } = useScrollAnchorSync(activeMode, node?.id ?? "none");

  const { cleanBody } = useMemo(() => {
    const { body } = splitDocument(content);
    return splitDocumentFootnotes(body);
  }, [content]);

  const headings = useMemo<HeadingNode[]>(
    () => (node?.type === "file" ? parseHeadings(cleanBody) : []),
    [cleanBody, node?.type],
  );

  const activeHeadingId = useActiveHeadingScrollspy(
    scrollContainerRef,
    headings,
    activeMode === "reading",
  );

  const refreshHistoryStatus = useCallback(() => {
    setHistoryStatus({
      canUndo: canUndoActiveEditor(),
      canRedo: canRedoActiveEditor(),
    });
  }, []);

  const handleSave = useCallback(
    (isAutoSave = false) => {
      if (!node || isSaving || readOnlyPreview) return;
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      const frozenNode = { ...node, name, content, tags: [...tags] };
      setIsSaving(true);
      latestFlushStateRef.current = {
        isDirty: false,
        node: frozenNode,
        name: frozenNode.name,
        content: frozenNode.content ?? "",
        tags: [...frozenNode.tags],
        onUpdate,
      };
      setBaseline({
        id: frozenNode.id,
        name: frozenNode.name,
        content: frozenNode.content ?? "",
        tags: frozenNode.tags,
      });
      onUpdate(frozenNode);
      setIsSaving(false);
      refreshHistoryStatus();
      if (!isAutoSave) {
        toast.success(t("editor.toastSaved"));
      }
    },
    [content, isSaving, name, node, onUpdate, readOnlyPreview, refreshHistoryStatus, t, tags],
  );

  // Debounced auto-save honoring Scope A behavior.autoSaveDelay
  useEffect(() => {
    if (!isDirty || !node || readOnlyPreview || effectiveAutoSaveDelay <= 0) return;
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      handleSave(true);
    }, effectiveAutoSaveDelay);
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [content, effectiveAutoSaveDelay, handleSave, isDirty, name, node, readOnlyPreview, tags]);

  const switchMode = useCallback(
    (nextMode: EditorMode, anchorOverride?: { headingId?: string; targetLine?: number }) => {
      if (readOnlyPreview && nextMode !== "reading") return;
      if (nextMode === activeMode && !anchorOverride) return;
      captureAnchor(anchorOverride);
      if (nextMode === "reading" && isDirty) {
        handleSave(true);
      }
      if (nextMode !== "reading") {
        setFindOpen(false);
      }
      setActiveMode(nextMode);
      onLeafModeChange?.(nextMode);
    },
    [activeMode, captureAnchor, handleSave, isDirty, onLeafModeChange, readOnlyPreview],
  );

  const handleRequestEditAtLine = useCallback(
    (line: number, headingId?: string) => {
      switchMode("live", { targetLine: line, headingId });
    },
    [switchMode],
  );

  const handleToggleTaskCheckbox = useCallback(
    (taskIndex: number, nextChecked: boolean) => {
      if (readOnlyPreview) return;
      setContent((prev) => toggleMarkdownTaskAtIndex(prev, taskIndex, nextChecked));
    },
    [readOnlyPreview],
  );

  const handleToggleLayoutWidth = useCallback(() => {
    updateEditorAppearance({
      layoutWidth: editorAppearance.layoutWidth === "wide" ? "readable" : "wide",
    });
  }, [editorAppearance.layoutWidth, updateEditorAppearance]);

  const handleOpenFind = useCallback(() => {
    if (activeMode === "reading") {
      setFindOpen((prev) => !prev);
      return;
    }
    window.dispatchEvent(new CustomEvent("sidra-editor-open-search"));
  }, [activeMode]);

  const handleSelectHeading = useCallback(
    (heading: HeadingNode) => {
      window.dispatchEvent(
        new CustomEvent("sidra-jump-heading", {
          detail: { line: heading.line, id: heading.id },
        }),
      );
    },
    [],
  );

  // Keyboard shortcuts + Omnibar/CommandRegistry events
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        Boolean(target?.isContentEditable);

      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (isDirty) handleSave(false);
        return;
      }

      if (mod && e.shiftKey && e.key.toLowerCase() === "e") {
        e.preventDefault();
        switchMode(activeMode === "reading" ? "live" : "reading");
        return;
      }

      if (mod && !e.shiftKey && e.key.toLowerCase() === "f" && activeMode === "reading") {
        e.preventDefault();
        setFindOpen(true);
        return;
      }

      if (
        !mod &&
        !e.altKey &&
        !e.shiftKey &&
        e.key.toLowerCase() === "e" &&
        activeMode === "reading" &&
        !readOnlyPreview &&
        !isTextInput
      ) {
        e.preventDefault();
        switchMode("live");
        return;
      }

      if (activeMode === "reading" || !mod) return;
      const isNonCmInput =
        target?.tagName === "INPUT" ||
        (target?.tagName === "TEXTAREA" && !target.closest(".cm-editor"));
      if (isNonCmInput) return;

      if (e.key === "z" || e.key === "Z") {
        e.preventDefault();
        if (e.shiftKey) redoActiveEditor();
        else undoActiveEditor();
        refreshHistoryStatus();
      } else if (e.key === "y" || e.key === "Y") {
        e.preventDefault();
        redoActiveEditor();
        refreshHistoryStatus();
      }
    };

    const onToggleModeEvt = () => switchMode(activeMode === "reading" ? "live" : "reading");
    const onSetModeEvt = (e: Event) => {
      const mode = (e as CustomEvent<{ mode?: EditorMode }>).detail?.mode;
      if (mode) switchMode(mode);
    };
    const onToggleWidthEvt = () => handleToggleLayoutWidth();
    const onToggleSplitEvt = () => {
      if (activeMode === "reading") switchMode("live");
      setSplitPreviewOpen((v) => !v);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("sidra-editor-toggle-mode", onToggleModeEvt);
    window.addEventListener("sidra-editor-set-mode", onSetModeEvt);
    window.addEventListener("sidra-editor-toggle-width", onToggleWidthEvt);
    window.addEventListener("sidra-editor-toggle-split", onToggleSplitEvt);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("sidra-editor-toggle-mode", onToggleModeEvt);
      window.removeEventListener("sidra-editor-set-mode", onSetModeEvt);
      window.removeEventListener("sidra-editor-toggle-width", onToggleWidthEvt);
      window.removeEventListener("sidra-editor-toggle-split", onToggleSplitEvt);
    };
  }, [activeMode, handleSave, handleToggleLayoutWidth, isDirty, readOnlyPreview, refreshHistoryStatus, switchMode]);

  const handleDelete = useCallback(() => {
    if (!node) return;
    onDelete(node.id);
    onClose();
    toast.success(t("editor.toastDeleted"));
  }, [node, onClose, onDelete, t]);

  const handleCopyMarkdown = useCallback(() => {
    void navigator.clipboard?.writeText(content).catch(() => {});
    toast.success(t("editor.toastCopied"));
  }, [content, t]);

  const copyEmbedLink = useCallback(() => {
    if (!node) return;
    const embedSyntax = node.mediaType === "image" ? `![[${node.name}]]` : `[[${node.name}]]`;
    void navigator.clipboard?.writeText(embedSyntax).catch(() => {});
    toast.success(t("editor.toastLinkCopied"));
  }, [node, t]);

  const handleOpenInGraph = useCallback(() => {
    if (!node) return;
    useNodeStore
      .getState()
      .setSelectedNode(node as Parameters<ReturnType<typeof useNodeStore.getState>["setSelectedNode"]>[0]);
    openGraphCanvas("graph");
  }, [node]);

  const handleContentRestore = useCallback((restoredContent: string) => {
    setContent(restoredContent);
  }, []);

  const handleCitationClick = useCallback((label: string) => {
    const targetDef = document.getElementById(`citation-def-${label}`);
    if (targetDef) {
      targetDef.scrollIntoView({ behavior: "smooth", block: "center" });
      targetDef.classList.add("ring-1", "ring-primary", "bg-primary/15");
      setTimeout(() => {
        targetDef.classList.remove("ring-1", "ring-primary", "bg-primary/15");
      }, 1200);
    }
  }, []);

  const resolveCompanionNote = useCallback(
    (initialAnchor?: DeepAnchorSpec, excerpt?: string) => {
      if (!node || (node.type !== "media" && node.type !== "pdf")) return null;
      const store = useNodeStore.getState();
      const mediaKind = node.mediaType ?? (node.type === "pdf" ? "pdf" : "image");
      const existing = store.nodes.find(
        (candidate) =>
          candidate.type === "file" &&
          isCompanionNoteForMedia(candidate.name, candidate.content, node.name),
      );
      if (existing) {
        if (initialAnchor) {
          const updated = {
            ...existing,
            content: appendAnchorToCompanionMarkdown(existing.content, {
              mediaName: node.name,
              anchor: initialAnchor,
              noteText: excerpt,
            }),
            wikilinks: Array.from(new Set([...(existing.wikilinks ?? []), node.name])),
          };
          store.updateNode(updated);
          return updated;
        }
        return existing;
      }

      const companionNode = {
        id: `companion-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: buildCompanionNoteName(node.name),
        content: buildCompanionMarkdownNote({
          mediaName: node.name,
          mediaType: mediaKind,
          initialAnchor,
          noteText: excerpt,
        }),
        type: "file" as const,
        parentId: node.parentId,
        depth: node.depth,
        tags: ["companion-note"],
        wikilinks: [node.name],
      };
      store.addNode(companionNode);
      return companionNode;
    },
    [node],
  );

  const handleOpenCompanionNote = useCallback(() => {
    const companion = resolveCompanionNote();
    if (!companion) return;
    useNodeStore.getState().setSelectedNode(companion);
  }, [resolveCompanionNote]);

  const handleCaptureMediaAnchor = useCallback(
    (spec: DeepAnchorSpec, excerpt?: string) => {
      if (!node) return;
      const companion = resolveCompanionNote(spec, excerpt);
      const vaultId = useVaultStore.getState().currentVaultId || "local-default";
      const mediaKind = node.mediaType ?? (node.type === "pdf" ? "pdf" : "image");
      upsertDerivedMediaIndexEntry(vaultId, {
        nodeId: node.id,
        mediaName: node.name,
        mediaType: mediaKind,
        mimeType: node.mimeType,
        companionNoteId: companion?.id,
        extractedTextExcerpt: excerpt?.trim() || undefined,
        indexedAt: new Date().toISOString(),
      });
      toast.success(
        translate("media.anchorCaptured", locale, {
          anchor: formatDeepAnchor(spec),
        }),
      );
    },
    [locale, node, resolveCompanionNote],
  );

  const handleIndexedEpub = useCallback(
    (summary: ParsedEpubSummary) => {
      if (!node) return;
      const vaultId = useVaultStore.getState().currentVaultId || "local-default";
      upsertDerivedMediaIndexEntry(vaultId, {
        nodeId: node.id,
        mediaName: node.name,
        mediaType: "epub",
        mimeType: node.mimeType || "application/epub+zip",
        chapterCount: summary.chapterCount,
        chapters: summary.chapters.map((ch) => ({
          id: ch.id,
          title: ch.title,
          href: ch.href,
          cfi: ch.cfi,
        })),
        extractedTextExcerpt: summary.chapters[0]?.excerpt,
        indexedAt: new Date().toISOString(),
      });
    },
    [node],
  );

  const activeHistoryPreview = useUIStore((s) => s.activeHistoryPreview);
  const clearHistoryPreview = useUIStore((s) => s.clearHistoryPreview);
  const isInspectingHistory = Boolean(
    node && node.type === "file" && activeHistoryPreview && activeHistoryPreview.nodeId === node.id,
  );

  const handleRestorePreviewedVersion = useCallback(async () => {
    if (!node || !activeHistoryPreview) return;
    const { summary, diffStats } = summarizeNoteDiff(
      content,
      activeHistoryPreview.contentBefore,
    );
    await VcsMicroRevisionService.saveGroupedRevision({
      vaultId: useVaultStore.getState().currentVaultId || "local-default",
      branchId: "main",
      noteId: node.id,
      path: node.name,
      title: node.name,
      content,
      authorType: "system",
      authorName: "System Safety Backup",
      summary: `Backup before restore (${summary})`,
      diffStats,
      isRestoreBackup: true,
    });
    handleContentRestore(activeHistoryPreview.contentBefore);
    clearHistoryPreview();
    window.dispatchEvent(
      new CustomEvent("sidra-note-history-updated", { detail: { nodeId: node.id } }),
    );
    toast.success("Version restored. Safety backup saved automatically.");
  }, [activeHistoryPreview, clearHistoryPreview, content, handleContentRestore, node]);

  return {
    name,
    setName,
    content,
    setContent,
    tags,
    activeMode,
    switchMode,
    splitPreviewOpen,
    setSplitPreviewOpen,
    findOpen,
    setFindOpen,
    outlineOpen,
    setOutlineOpen,
    hasChanges: isDirty,
    isSaving,
    layoutWidth: editorAppearance.layoutWidth,
    showReadingProgress: editorAppearance.showReadingProgress,
    doubleClickToEdit: editorBehavior.doubleClickToEdit,
    scrollContainerRef,
    scrollProgress,
    isScrollable,
    scrollDirection,
    headings,
    activeHeadingId,
    editorApi,
    setEditorApi,
    historyStatus,
    activeHistoryPreview,
    isInspectingHistory,
    clearHistoryPreview,
    handleRestorePreviewedVersion,
    handleSave,
    handleDelete,
    handleCopyMarkdown,
    copyEmbedLink,
    handleOpenInGraph,
    handleContentRestore,
    handleCitationClick,
    handleOpenCompanionNote,
    handleCaptureMediaAnchor,
    handleIndexedEpub,
    handleRequestEditAtLine,
    handleToggleTaskCheckbox,
    handleToggleLayoutWidth,
    handleOpenFind,
    handleSelectHeading,
  };
}
