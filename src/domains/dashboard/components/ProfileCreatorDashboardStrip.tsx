import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Compass,
  FileCheck2,
  GitPullRequest,
  GraduationCap,
  HardDrive,
  Network,
  PenTool,
  Plus,
  Sparkles,
  Wifi,
  WifiOff,
} from "lucide-react";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Progress } from "@/global/ui/progress";
import { cn } from "@/global/utils";
import type { DashboardTelemetryResult } from "@/domains/dashboard/shared/hooks/useDashboardTelemetry";
import { CORE_DASHBOARD_PRESETS } from "@/domains/dashboard/shared/utils/presetVaultStarterMeta";
import { SettingsIdealReferencePackCard } from "@/domains/settings/components/SettingsIdealReferencePackCard";

const PRESET_ICONS: Record<string, typeof Compass> = {
  "core-atlas": Compass,
  "core-studio": PenTool,
  "core-academy": GraduationCap,
  "core-freeform": Sparkles,
};

interface ProfileCreatorDashboardStripProps {
  telemetry: DashboardTelemetryResult;
  existingVaultNames: readonly string[];
  onStartPreset: (presetId: string) => void;
  onRefreshVaults: () => void;
}

/**
 * Zone 2 (Owner-Only): Instagram Professional Dashboard Strip surfacing cross-vault
 * knowledge health telemetry and `< 90s` Core Preset vault starters.
 */
export function ProfileCreatorDashboardStrip({
  telemetry,
  existingVaultNames,
  onStartPreset,
  onRefreshVaults,
}: ProfileCreatorDashboardStripProps) {
  const [expanded, setExpanded] = useState(true);
  const [showRefPack, setShowRefPack] = useState(false);

  return (
    <section
      data-testid="creator-dashboard-strip"
      aria-labelledby="creator-dashboard-heading"
      className="rounded-2xl border border-border/80 bg-card/85 p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="h-4 w-4 text-primary shrink-0" />
          <h2 id="creator-dashboard-heading" className="text-sm font-semibold text-foreground truncate">
            Dasbor Kreator · Kesehatan Pengetahuan &amp; Preset
          </h2>
          <Badge variant={telemetry.isOnline ? "success" : "warning"} className="sidra-text-2xs gap-1 shrink-0">
            {telemetry.isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
            {telemetry.isOnline ? "Daring" : "Luring"}
          </Badge>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="h-7 px-2.5 text-xs text-muted-foreground hover:text-foreground gap-1"
        >
          <span>{expanded ? "Ringkas" : "Tampilkan Detail"}</span>
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </Button>
      </div>

      {expanded && (
        <div className="space-y-4">
          {/* 4 Symmetric KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-border/70 bg-background/60 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-muted-foreground sidra-text-2xs">
                <span>Jaringan Pengetahuan</span>
                <Network className="h-3.5 w-3.5 text-primary" />
              </div>
              <p className="text-lg sm:text-xl font-bold tabular-nums text-foreground">
                {telemetry.totalNotes}{" "}
                <span className="sidra-text-xs font-normal text-muted-foreground">
                  catatan · {telemetry.totalLinks} tautan
                </span>
              </p>
              <p className="sidra-text-2xs text-info">
                {telemetry.connectedRatio}% terhubung ({telemetry.orphanedNotes} tanpa tautan)
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-background/60 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-muted-foreground sidra-text-2xs">
                <span>Kesehatan YAML</span>
                <FileCheck2 className="h-3.5 w-3.5 text-success" />
              </div>
              <p className="text-lg sm:text-xl font-bold tabular-nums text-foreground">
                {telemetry.yamlHealthPercent}%
              </p>
              <Progress value={telemetry.yamlHealthPercent} className="h-1.5" />
            </div>

            <div className="rounded-xl border border-border/70 bg-background/60 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-muted-foreground sidra-text-2xs">
                <span>Penyimpanan Vault</span>
                <HardDrive className="h-3.5 w-3.5 text-warning" />
              </div>
              <p className="text-lg sm:text-xl font-bold tabular-nums text-foreground">
                {telemetry.totalVaults}{" "}
                <span className="sidra-text-xs font-normal text-muted-foreground">vault aktif</span>
              </p>
              <p className="sidra-text-2xs text-muted-foreground">
                {telemetry.localCount} folder lokal · {telemetry.cloudCount} tersinkron cloud
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-background/60 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-muted-foreground sidra-text-2xs">
                <span>Kolaborasi &amp; Cadangan</span>
                <GitPullRequest className="h-3.5 w-3.5 text-primary" />
              </div>
              <p className="text-lg sm:text-xl font-bold tabular-nums text-foreground">
                {telemetry.openKmrCount}{" "}
                <span className="sidra-text-xs font-normal text-muted-foreground">
                  KMR · {telemetry.totalBackupCount} cadangan
                </span>
              </p>
              <p className="sidra-text-2xs text-muted-foreground">Snapshot otomatis &amp; riwayat revisi</p>
            </div>
          </div>

          {/* Core Presets < 90s Launchpad Strip */}
          <div className="space-y-2 pt-2 border-t border-border/50">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="sidra-text-2xs font-medium text-muted-foreground uppercase tracking-wider">
                Mulai Vault Baru (&lt; 90 Detik) · Core Presets
              </span>
              {telemetry.totalVaults < 5 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowRefPack((v) => !v)}
                  className="h-6 px-2 sidra-text-2xs text-primary"
                >
                  {showRefPack ? "Tutup Paket Referensi" : "Pasang 5 Vault Referensi Resmi"}
                </Button>
              )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {CORE_DASHBOARD_PRESETS.map(({ preset, tagline, lensLabel }) => {
                const Icon = PRESET_ICONS[preset.id] ?? Sparkles;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-core-preset={preset.id}
                    onClick={() => onStartPreset(preset.id)}
                    className={cn(
                      "text-left rounded-xl border border-border/70 bg-background/70 hover:border-primary/50 hover:bg-accent/30",
                      "p-3 flex flex-col justify-between gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    )}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                        <Icon className="h-3.5 w-3.5 text-primary shrink-0" />
                        {preset.name}
                      </span>
                      <Plus className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    </div>
                    <p className="sidra-text-2xs text-muted-foreground line-clamp-1">{tagline}</p>
                    <Badge variant="outline" className="w-fit sidra-text-2xs px-1.5 py-0">
                      {lensLabel}
                    </Badge>
                  </button>
                );
              })}
            </div>

            {showRefPack && (
              <div className="pt-2">
                <SettingsIdealReferencePackCard
                  compact
                  existingVaultNames={existingVaultNames}
                  onProvisioned={onRefreshVaults}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
