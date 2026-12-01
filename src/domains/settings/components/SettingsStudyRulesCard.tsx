import { GraduationCap } from "lucide-react";
import { HelpHint } from "@/global/components/HelpHint";
import { Switch } from "@/global/ui/switch";
import { SettingsNoteTemplatesPanel } from "@/domains/settings/components/SettingsNoteTemplatesPanel";
import { SchemaSettings } from "@/domains/settings/components/SettingsSchemaSection";
import { SettingsSectionCard } from "@/domains/settings/components/SettingsSectionCard";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { AcademyCompetenceTreePanel } from "@/domains/workspace/components/AcademyCompetenceTreePanel";
import { CONDITIONING_MODE_LABELS } from "@/domains/workspace/shared/utils/academyVaultParser";
import type { AcademyConditioningMode } from "@/domains/settings/shared/utils/sidraConfigV4.schema";

/** Study Mode rules, Note Templates (`.sidra/templates/`), & YAML Schema card (`#yaml-schema-academy`). */
export function SettingsStudyRulesCard() {
  const academy = useSidraConfigStore((s) => s.config.academy);
  const patchAcademy = useSidraConfigStore((s) => s.patchAcademy);

  return (
    <SettingsSectionCard
      id="yaml-schema-academy"
      icon={GraduationCap}
      title="YAML Schema & Study Rules"
      description="Configure Note Templates, YAML frontmatter schema, and Study Sequential Conditioning."
      actions={
        <div className="flex items-center gap-2">
          <span className="sidra-text-2xs text-muted-foreground">Study Mode Rules</span>
          <Switch
            checked={academy.enabled}
            onCheckedChange={(enabled) => patchAcademy({ enabled })}
          />
        </div>
      }
    >
      <div className="flex items-center justify-between rounded-lg border border-border/70 px-3.5 py-2.5">
        <div>
          <p className="text-xs font-medium text-foreground">Zen Focus Mode (Study Sessions)</p>
          <p className="sidra-text-2xs text-muted-foreground font-mono">
            Hierarchy: {academy.hierarchy.join(" -> ")} · max {academy.max_files_per_submission} files
          </p>
        </div>
        <Switch
          checked={academy.zen_focus_mode}
          onCheckedChange={(zen_focus_mode) => patchAcademy({ zen_focus_mode })}
        />
      </div>

      <div className="flex items-center justify-between rounded-lg border border-border/70 px-3.5 py-2.5">
        <div>
          <p className="text-xs font-medium text-foreground">Auto-Collapse Locked Branches</p>
          <p className="sidra-text-2xs text-muted-foreground">
            Keeps locked study branches folded for calm canvas readability.
          </p>
        </div>
        <Switch
          checked={academy.auto_collapse_locked_branches ?? true}
          onCheckedChange={(auto_collapse_locked_branches) =>
            patchAcademy({ auto_collapse_locked_branches })
          }
        />
      </div>

      <div className="space-y-2 rounded-lg border border-border/70 p-3.5">
        <div className="flex items-center gap-1.5">
          <p className="text-xs font-medium text-foreground">LMS Sequential Conditioning Mode</p>
          <HelpHint topic="study-conditioning" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(Object.keys(CONDITIONING_MODE_LABELS) as AcademyConditioningMode[]).map((modeKey) => {
            const info = CONDITIONING_MODE_LABELS[modeKey];
            const isSelected = (academy.conditioning_mode ?? "full_guided_gate") === modeKey;
            return (
              <button
                key={modeKey}
                type="button"
                data-settings-conditioning-mode={modeKey}
                onClick={() => patchAcademy({ conditioning_mode: modeKey })}
                className={`text-left rounded-lg border p-2.5 transition-colors ${
                  isSelected
                    ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                    : "border-border bg-background hover:bg-muted/40"
                }`}
              >
                <p className="text-xs font-semibold text-foreground">{info.short}</p>
                <p className="sidra-text-2xs text-muted-foreground mt-0.5">{info.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      <SettingsNoteTemplatesPanel />
      <SchemaSettings />
      <AcademyCompetenceTreePanel compact />
    </SettingsSectionCard>
  );
}
