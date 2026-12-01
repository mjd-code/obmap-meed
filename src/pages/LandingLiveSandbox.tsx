import { useEffect, useMemo, useState } from "react";
import { PenLine, Sparkles } from "lucide-react";
import {
  loadSandboxDraft,
  saveSandboxDraft,
  type SandboxModeId,
} from "@/domains/auth/shared/utils/localGuestSession";
import { LandingSandboxGraphPanel } from "@/pages/LandingSandboxGraphPanel";
import {
  SANDBOX_INITIAL_NOTES,
  SANDBOX_MODE_IDS,
  buildSandboxGraph,
  type SandboxNoteDraft,
} from "@/pages/landingSandboxData";
import { useTranslation, type TranslationKey } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";
import { cn } from "@/global/utils";

interface LandingLiveSandboxProps {
  onContinueInLocalVault: (mode: SandboxModeId) => void;
}

export default function LandingLiveSandbox({
  onContinueInLocalVault,
}: LandingLiveSandboxProps) {
  const { t } = useTranslation();

  const [activeMode, setActiveMode] = useState<SandboxModeId>(() => {
    const saved = loadSandboxDraft();
    return saved?.mode ?? "atlas";
  });

  const [notes, setNotes] = useState<SandboxNoteDraft[]>(() => {
    const base = SANDBOX_INITIAL_NOTES.map((n) => ({ ...n }));
    const saved = loadSandboxDraft();
    if (saved && saved.content.trim()) {
      base[0] = {
        ...base[0],
        title: saved.title || base[0].title,
        content: saved.content,
      };
    }
    return base;
  });

  const [activeNoteId, setActiveNoteId] = useState<string>(
    () => notes[0]?.id ?? "sandbox-core-thesis",
  );
  const [masteredUnits, setMasteredUnits] = useState<Record<string, boolean>>({
    "sandbox-core-thesis": true,
  });

  const activeNote = notes.find((n) => n.id === activeNoteId) ?? notes[0];
  const graph = useMemo(() => buildSandboxGraph(notes, activeMode), [notes, activeMode]);

  useEffect(() => {
    if (!activeNote) return;
    saveSandboxDraft({
      title: activeNote.title,
      content: activeNote.content,
      mode: activeMode,
    });
  }, [activeNote, activeMode]);

  const handleContentChange = (nextContent: string) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === activeNote.id ? { ...n, content: nextContent } : n)),
    );
  };

  const handleSelectGraphNode = (nodeId: string, title: string, isNote: boolean) => {
    if (isNote) {
      setActiveNoteId(nodeId);
      return;
    }
    const createdId = `sandbox-note-${notes.length + 1}`;
    const newDraft: SandboxNoteDraft = {
      id: createdId,
      title,
      role: "question",
      content: `# ${title}\n\nLinked from [[${activeNote.title}]].\n\n#emergent`,
    };
    setNotes((prev) => [...prev, newDraft]);
    setActiveNoteId(createdId);
  };

  const toggleStudyUnit = (unitId: string) => {
    setMasteredUnits((prev) => ({ ...prev, [unitId]: !prev[unitId] }));
  };

  return (
    <section
      id="live-sandbox"
      data-testid="landing-live-sandbox"
      className="relative z-10 container mx-auto px-4 sm:px-6 pb-12 sm:pb-16"
    >
      <div className="mx-auto max-w-5xl rounded-2xl border border-border/80 bg-card/75 backdrop-blur-sm shadow-lg overflow-hidden">
        {/* Sandbox Header & 4-Mode Switcher */}
        <div className="border-b border-border/70 px-4 py-3 sm:px-6 flex flex-wrap items-center justify-between gap-3 bg-muted/30">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="sidra-text-2xs gap-1 border-primary/40 text-primary">
                <Sparkles className="h-3 w-3" />
                {t("sandbox.badge")}
              </Badge>
              <Badge variant="secondary" className="sidra-text-2xs font-mono">
                {t("sandbox.offlineBadge")}
              </Badge>
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-foreground">{t("sandbox.title")}</h2>
            <p className="sidra-text-xs text-muted-foreground">{t("sandbox.subtitle")}</p>
          </div>

          <div
            role="group"
            aria-label="Sandbox Workspace Mode"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-background p-1"
          >
            {SANDBOX_MODE_IDS.map((modeId) => (
              <button
                key={modeId}
                type="button"
                data-sandbox-mode-btn={modeId}
                aria-pressed={activeMode === modeId}
                onClick={() => setActiveMode(modeId)}
                className={cn(
                  "rounded-md px-2.5 py-1 sidra-text-xs font-medium transition-colors",
                  activeMode === modeId
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted",
                )}
              >
                {t(`sandbox.mode.${modeId}` as TranslationKey)}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Split: Live Markdown Editor <-> Live Graph Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-border/70">
          <div className="p-4 sm:p-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 sidra-text-xs font-semibold text-foreground">
                <PenLine className="h-3.5 w-3.5 text-primary" />
                {t("sandbox.editorLabel")}
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {notes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    data-sandbox-note-tab={n.id}
                    onClick={() => setActiveNoteId(n.id)}
                    className={cn(
                      "rounded-md border px-2 py-0.5 sidra-text-2xs transition-colors",
                      n.id === activeNote.id
                        ? "border-primary bg-primary/10 text-primary font-medium"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {n.title}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              data-testid="sandbox-note-editor"
              aria-label={t("sandbox.editorLabel")}
              value={activeNote.content}
              onChange={(e) => handleContentChange(e.target.value)}
              rows={9}
              spellCheck={false}
              className="w-full rounded-xl border border-border bg-background p-3 font-mono text-xs leading-relaxed text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 resize-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="sidra-text-2xs text-muted-foreground">{t("sandbox.tipWikilink")}</p>
              <div className="flex flex-wrap items-center gap-1">
                {graph.allTags.map((tag) => (
                  <Badge
                    key={tag}
                    variant="secondary"
                    data-sandbox-tag={tag}
                    className="sidra-text-2xs font-mono"
                  >
                    #{tag}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          <LandingSandboxGraphPanel
            activeMode={activeMode}
            activeNoteId={activeNote.id}
            nodes={graph.nodes}
            edges={graph.edges}
            masteredUnits={masteredUnits}
            onSelectNode={handleSelectGraphNode}
            onToggleStudyUnit={toggleStudyUnit}
            onContinueInLocalVault={onContinueInLocalVault}
          />
        </div>
      </div>
    </section>
  );
}
