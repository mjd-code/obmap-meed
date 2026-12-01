import { useRef, useState, type ReactNode } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Eye,
  FileText,
  RotateCcw,
  Sparkles,
  Upload,
} from "lucide-react";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { PortableConfigPreviewPanels } from "@/domains/settings/components/PortableConfigPreviewPanels";
import { SettingsSectionCard } from "@/domains/settings/components/SettingsSectionCard";
import type { ConfigValidationError } from "@/domains/settings/shared/utils/configSchemaValidator";
import { computeJsonDiffSummary } from "@/domains/settings/shared/utils/configPortabilityService";
import { useTranslation } from "@/global/i18n";
import { toast } from "sonner";

export interface SummaryBlockTopic {
  block: string;
  title: string;
  description: string;
  exampleKeys: readonly string[];
}

export interface PortableJsonConfigEditorProps {
  scope: "personal" | "vault";
  actionsSectionId: string;
  editorSectionId: string;
  title: ReactNode;
  description: string;
  editorTitle: string;
  editorDescription: string;
  ariaLabel: string;
  schemaTag: string;
  rawDraft: string;
  activeObject: unknown;
  isDirty: boolean;
  validation: {
    valid: boolean;
    statusLabel: string;
    errors: ConfigValidationError[];
    parsed?: unknown;
  };
  summaryBlocks: readonly SummaryBlockTopic[];
  applyLabel: string;
  resetScopeLabel: string;
  onChangeDraft: (next: string) => void;
  onFormat: () => void;
  onResetDraft: () => void;
  onApply: () => void;
  onExport: () => void;
  onImportText: (raw: string) => Promise<void> | void;
  onScopedReset: () => Promise<void> | void;
}

export function PortableJsonConfigEditor({
  scope,
  actionsSectionId,
  editorSectionId,
  title,
  description,
  editorTitle,
  editorDescription,
  ariaLabel,
  schemaTag,
  rawDraft,
  activeObject,
  isDirty,
  validation,
  summaryBlocks,
  applyLabel,
  resetScopeLabel,
  onChangeDraft,
  onFormat,
  onResetDraft,
  onApply,
  onExport,
  onImportText,
  onScopedReset,
}: PortableJsonConfigEditorProps) {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [configView, setConfigView] = useState<"raw" | "visual" | "diff">("raw");
  const [confirmReset, setConfirmReset] = useState(false);

  const diffs =
    validation.valid && validation.parsed
      ? computeJsonDiffSummary(activeObject, validation.parsed)
      : [];

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(rawDraft);
      toast.success("JSON copied to clipboard");
    } catch {
      toast.error("Clipboard copy unavailable");
    }
  };

  return (
    <div className="space-y-6" data-portable-config-scope={scope}>
      <SettingsSectionCard
        id={actionsSectionId}
        icon={FileText}
        title={title}
        description={description}
        badge={
          <div className="flex items-center gap-2">
            <Badge variant={validation.valid ? "success" : "destructive"} className="gap-1 sidra-text-2xs">
              {validation.valid ? <CheckCircle2 className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
              {validation.statusLabel}
            </Badge>
            {isDirty && (
              <Badge variant="outline" className="sidra-text-2xs">
                Unsaved Edit
              </Badge>
            )}
          </div>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onExport} className="h-7 gap-1 text-xs">
              <Download className="h-3.5 w-3.5" /> Export JSON
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="h-7 gap-1 text-xs"
            >
              <Upload className="h-3.5 w-3.5" /> Import JSON
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void f.text().then(onImportText);
                e.currentTarget.value = "";
              }}
            />
          </div>

          <div className="flex items-center gap-1.5">
            {confirmReset ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  data-testid={`confirm-scoped-reset-${scope}`}
                  onClick={() => {
                    void onScopedReset();
                    setConfirmReset(false);
                  }}
                  className="h-7 text-xs"
                >
                  Confirm {resetScopeLabel}
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmReset(false)} className="h-7 text-xs">
                  Cancel
                </Button>
              </>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                data-testid={`scoped-reset-trigger-${scope}`}
                onClick={() => setConfirmReset(true)}
                className="h-7 gap-1 text-xs text-muted-foreground hover:text-destructive"
              >
                <RotateCcw className="h-3.5 w-3.5" /> {resetScopeLabel}
              </Button>
            )}
          </div>
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard
        id={editorSectionId}
        icon={Code2}
        title={editorTitle}
        description={editorDescription}
        badge={<span className="sidra-text-2xs font-mono text-muted-foreground">{schemaTag}</span>}
        actions={
          <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 gap-0.5">
            <Button
              type="button"
              size="sm"
              data-testid={`config-view-raw-${scope}`}
              variant={configView === "raw" ? "secondary" : "ghost"}
              onClick={() => setConfigView("raw")}
              className="h-6 px-2 sidra-text-2xs"
            >
              {t("settings.configViewRawJson")}
            </Button>
            <Button
              type="button"
              size="sm"
              data-testid={`config-view-visual-${scope}`}
              variant={configView === "visual" ? "secondary" : "ghost"}
              onClick={() => setConfigView("visual")}
              className="h-6 px-2 sidra-text-2xs"
            >
              {t("settings.configViewVisual")}
            </Button>
            <Button
              type="button"
              size="sm"
              data-testid={`config-view-diff-${scope}`}
              variant={configView === "diff" ? "secondary" : "ghost"}
              onClick={() => setConfigView("diff")}
              className="h-6 px-2 sidra-text-2xs gap-1"
            >
              <Eye className="h-3 w-3" /> {t("settings.configViewDiff")} ({diffs.length})
            </Button>
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onFormat} disabled={!validation.valid} className="h-7 gap-1 text-xs">
            <Sparkles className="h-3.5 w-3.5" /> Format JSON
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => void handleCopy()} className="h-7 gap-1 text-xs">
            <Copy className="h-3.5 w-3.5" /> Copy
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={onResetDraft} className="h-7 gap-1 text-xs">
            <RotateCcw className="h-3.5 w-3.5" /> Reset Draft
          </Button>
          <Button type="button" size="sm" onClick={onApply} disabled={!validation.valid} className="h-7 gap-1 text-xs">
            {applyLabel}
          </Button>
        </div>

        <PortableConfigPreviewPanels
          scope={scope}
          configView={configView}
          summaryBlocks={summaryBlocks}
          diffs={diffs}
        />

        <textarea
          aria-label={ariaLabel}
          value={rawDraft}
          onChange={(e) => onChangeDraft(e.target.value)}
          spellCheck={false}
          rows={15}
          className={
            configView === "raw"
              ? "w-full rounded-lg border border-border bg-background p-3 font-mono text-xs text-foreground leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary/50"
              : "hidden"
          }
        />

        {!validation.valid && validation.errors.length > 0 && (
          <div role="alert" className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 space-y-1.5">
            <p className="text-xs font-semibold text-destructive">
              Found {validation.errors.length} schema error(s):
            </p>
            <ul className="space-y-1">
              {validation.errors.map((err, index) => (
                <li key={`${err.property ?? "err"}-${index}`} className="sidra-text-2xs font-mono text-destructive">
                  {err.line ? `Line ${err.line}: ` : ""}
                  {err.property ? `[${err.property}] ` : ""}
                  {err.message}
                </li>
              ))}
            </ul>
          </div>
        )}
      </SettingsSectionCard>
    </div>
  );
}
