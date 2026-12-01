import { Button } from "@/global/ui/button";
import type {
  PresetImpactDiffItem,
  WorkspacePresetEntry,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";

interface SettingsPresetImpactPreviewProps {
  pendingPreset: WorkspacePresetEntry | null;
  diffs: PresetImpactDiffItem[];
  onCancel: () => void;
  onConfirm: () => void;
}

/** Displays staged `.sidra/config.json` field-by-field impact diff prior to confirmation. */
export function SettingsPresetImpactPreview({
  pendingPreset,
  diffs,
  onCancel,
  onConfirm,
}: SettingsPresetImpactPreviewProps) {
  return (
    <section
      id="impact-preview"
      className="rounded-xl border border-primary/30 bg-card p-5 space-y-3 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Impact Diff Preview</h2>
          <p className="text-xs text-muted-foreground">
            {pendingPreset
              ? `Meninjau dampak penerapan "${pendingPreset.name}" ke .sidra/config.json`
              : "Pilih salah satu preset di atas untuk melihat perubahan sebelum diterapkan."}
          </p>
        </div>
        {pendingPreset && (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onCancel}
              className="h-7 text-xs"
            >
              Batal
            </Button>
            <Button type="button" size="sm" onClick={onConfirm} className="h-7 text-xs">
              Konfirmasi Terapkan
            </Button>
          </div>
        )}
      </div>

      {pendingPreset && (
        <div className="rounded-lg border border-border/70 overflow-hidden">
          {diffs.length === 0 ? (
            <p className="p-3 text-xs text-muted-foreground">
              Konfigurasi aktif sudah identik dengan preset ini (`mode.starter_id` saja yang diperbarui).
            </p>
          ) : (
            <div className="divide-y divide-border/60">
              {diffs.map((item) => (
                <div
                  key={item.path}
                  className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 sidra-text-xs bg-background/50"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">{item.label}</p>
                    <p className="sidra-text-2xs font-mono text-muted-foreground">{item.path}</p>
                  </div>
                  <div className="flex items-center gap-2 font-mono sidra-text-2xs shrink-0">
                    <span className="px-1.5 py-0.5 rounded bg-muted text-muted-foreground line-through">
                      {item.before}
                    </span>
                    <span>→</span>
                    <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary font-semibold">
                      {item.after}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
