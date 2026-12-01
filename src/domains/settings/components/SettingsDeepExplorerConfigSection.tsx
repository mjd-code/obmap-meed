import { Compass, Layers, Sliders } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/global/ui/badge";
import { HelpHint } from "@/global/components/HelpHint";
import { useTranslation } from "@/global/i18n";
import { Button } from "@/global/ui/button";
import { Switch } from "@/global/ui/switch";
import { FeatureTogglesPanel } from "@/domains/settings/components/SettingsFeatureTogglesPanel";
import { SettingsSectionCard } from "@/domains/settings/components/SettingsSectionCard";
import { SettingsStudyRulesCard } from "@/domains/settings/components/SettingsStudyRulesCard";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { openDeepExplorerTab } from "@/domains/workspace/shared/api/graphCanvasCommands";
import type {
  DeepExplorerViewKind,
  ReorganizeBy,
  RestructureMode,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";

const VIEW_KINDS: readonly DeepExplorerViewKind[] = ["table", "cards", "tree", "graph", "diagram"];
const REORG_BY_OPTIONS: readonly ReorganizeBy[] = [
  "hierarchy",
  "properties",
  "tags",
  "backlinks",
  "keywords",
];

export interface SettingsDeepExplorerConfigSectionProps {
  sectionGroup?: "all" | "explorer" | "rules";
}

/** Deep Explorer defaults, YAML schema, Academy rules & feature toggles bound to `.sidra/config.json`. */
export function SettingsDeepExplorerConfigSection({
  sectionGroup = "all",
}: SettingsDeepExplorerConfigSectionProps = {}) {
  const { t } = useTranslation();
  const deepExplorer = useSidraConfigStore((s) => s.config.deep_explorer);
  const patchDeepExplorer = useSidraConfigStore((s) => s.patchDeepExplorer);

  const showExplorer = sectionGroup !== "rules";
  const showRules = sectionGroup !== "explorer";

  const setRestructureMode = (mode: RestructureMode) => {
    patchDeepExplorer({ restructure_mode: mode });
    toast.success(`Mode restrukturisasi diatur ke "${mode}".`);
  };

  return (
    <div className="space-y-6">
      {showExplorer && (
      <>
      <SettingsSectionCard
        id="explorer-lenses"
        icon={Compass}
        title="Explorer Views Defaults & Filter"
        description="Default Table, Cards, or Tree view when opening the Workspace Explorer."
        badge={
          <div className="inline-flex items-center gap-1">
            <HelpHint topic="canvas-layout" />
            <Badge variant="outline" className="sidra-text-2xs font-mono">
              depth={deepExplorer.default_depth}
            </Badge>
          </div>
        }
      >

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {VIEW_KINDS.map((kind) => {
            const active = deepExplorer.default_view === kind;
            return (
              <button
                key={kind}
                type="button"
                onClick={() => patchDeepExplorer({ default_view: kind })}
                className={`rounded-lg border px-3 py-2 text-xs font-medium capitalize transition-colors ${
                  active
                    ? "border-primary bg-primary/12 text-primary"
                    : "border-border bg-background hover:bg-muted text-foreground"
                }`}
              >
                {kind}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-border/70 p-3.5">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-foreground">{t("settings.canvasViews.defaultDepth")}</p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="explorer-depth-dec"
                disabled={deepExplorer.default_depth <= 1}
                onClick={() => patchDeepExplorer({ default_depth: Math.max(1, deepExplorer.default_depth - 1) })}
                className="h-7 w-7 p-0 text-xs"
              >
                -
              </Button>
              <span data-testid="explorer-depth-value" className="w-8 text-center text-xs font-mono font-semibold tabular-nums">
                {deepExplorer.default_depth}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="explorer-depth-inc"
                disabled={deepExplorer.default_depth >= 10}
                onClick={() => patchDeepExplorer({ default_depth: Math.min(10, deepExplorer.default_depth + 1) })}
                className="h-7 w-7 p-0 text-xs"
              >
                +
              </Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-foreground">{t("settings.canvasViews.branchFilter")}</p>
            <input
              type="text"
              data-testid="explorer-branch-filter-input"
              value={deepExplorer.branch_filter ?? "all"}
              onChange={(e) => patchDeepExplorer({ branch_filter: e.target.value })}
              placeholder="all"
              className="h-7 w-full rounded-md border border-border bg-background px-2.5 text-xs font-mono text-foreground"
            />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-border/70 px-3.5 py-2.5">
          <div>
            <p className="text-xs font-medium text-foreground">Tampilkan Catatan Yatim (Tanpa Tautan)</p>
            <p className="sidra-text-2xs text-muted-foreground">
              Menyertakan catatan tanpa tautan keluar maupun masuk di Explorer Views.
            </p>
          </div>
          <Switch
            checked={deepExplorer.show_orphans}
            onCheckedChange={(show_orphans) => patchDeepExplorer({ show_orphans })}
          />
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard
        id="reorganize-restructure"
        icon={Layers}
        title="Reorganize & Restructure Mode"
        description="Tentukan bagaimana klasterisasi ulang bekerja di Deep Explorer (aman virtual atau sinkron ke folder)."
      >

        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <p className="sidra-text-2xs text-muted-foreground">Kelompokkan Berdasarkan</p>
            <HelpHint topic="explorer-group-by" />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {REORG_BY_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => patchDeepExplorer({ reorganize_by: opt })}
                className={`rounded-md border px-2.5 py-1 sidra-text-xs capitalize transition-colors ${
                  deepExplorer.reorganize_by === opt
                    ? "border-primary bg-primary/12 text-primary font-semibold"
                    : "border-border bg-background hover:bg-muted text-muted-foreground"
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {(
            [
              {
                id: "virtual_grouping",
                label: "Virtual Grouping (Aman)",
                desc: "Mengubah tampilan & klasterisasi tanpa memindahkan file asli.",
              },
              {
                id: "physical_file_sync",
                label: "Sync to Files (Fisik)",
                desc: "Menyelaraskan perubahan grup ke struktur folder/frontmatter.",
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setRestructureMode(item.id)}
              className={`text-left rounded-lg border p-3 transition-colors ${
                deepExplorer.restructure_mode === item.id
                  ? "border-primary bg-primary/10"
                  : "border-border bg-background hover:bg-muted/40"
              }`}
            >
              <p className="text-xs font-semibold text-foreground">{item.label}</p>
              <p className="sidra-text-2xs text-muted-foreground mt-0.5">{item.desc}</p>
            </button>
          ))}
        </div>
      </SettingsSectionCard>
      </>
      )}

      {showRules && <SettingsStudyRulesCard />}

      {showExplorer && (
      <>
      <SettingsSectionCard
        id="explorer-inline-canvas"
        icon={Sliders}
        title="Feature Toggles & Peluncur Deep Explorer"
        description="Sesuaikan modul workspace serta buka Deep Explorer langsung sebagai tab penuh di ruang kerja."
        actions={
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 px-2.5 sidra-text-2xs gap-1.5"
            onClick={() => openDeepExplorerTab()}
          >
            <Compass className="h-3.5 w-3.5 text-primary" />
            Buka Deep Explorer di Tab Workspace
          </Button>
        }
      >
        <div className="rounded-lg border border-border/70 bg-muted/20 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground">
            Default Explorer View: <strong className="text-foreground capitalize">{deepExplorer.default_view}</strong> · Restrukturisasi:{" "}
            <strong className="font-mono text-foreground">{deepExplorer.restructure_mode}</strong>
          </span>
          <Badge variant="outline" className="sidra-text-2xs font-mono">
            depth={deepExplorer.default_depth}
          </Badge>
        </div>
        <FeatureTogglesPanel />
      </SettingsSectionCard>
      </>
      )}
    </div>
  );
}
