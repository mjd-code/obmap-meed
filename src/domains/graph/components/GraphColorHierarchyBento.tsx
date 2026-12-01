import { Label } from "@/global/ui/label";
import { Button } from "@/global/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/global/ui/select";
import {
  Layers,
  Plus,
  Trash2,
  Wand2,
  SunMedium,
  Zap,
  Sliders,
  PaintBucket,
} from "lucide-react";
import { cn } from "@/global/utils/cn";
import { ColorPicker } from "@/domains/graph/components/GraphColorPicker";
import { ControlSliderRow } from "@/global/ui/ControlSliderRow";
import { SectionHeaderWithReset } from "@/global/ui/SectionHeaderWithReset";
import type { HierarchyColorConfig } from "@/domains/graph/shared/utils/hierarchyColors";
import {
  HIERARCHY_PRESETS,
  type HierarchyPresetId,
  type HierarchyOverflow,
} from "@/domains/graph/shared/hooks/useGraphColorEngineController";

interface GraphColorHierarchyBentoProps {
  hierarchy: HierarchyColorConfig;
  compact: boolean;
  colorSpread: number;
  saturationShift: number;
  onHierarchyUpdate: (updates: Partial<HierarchyColorConfig>) => void;
  onGenerateHarmony: () => void;
  onApplyPreset: (presetId: HierarchyPresetId) => void;
  onApplySpreadAndSat: (spread: number, sat: number) => void;
  onSetLevelColor: (index: number, color: string) => void;
  onAddLevel: () => void;
  onRemoveLevel: (index: number) => void;
}

export function GraphColorHierarchyBento({
  hierarchy,
  compact,
  colorSpread,
  saturationShift,
  onHierarchyUpdate,
  onGenerateHarmony,
  onApplyPreset,
  onApplySpreadAndSat,
  onSetLevelColor,
  onAddLevel,
  onRemoveLevel,
}: GraphColorHierarchyBentoProps) {
  return (
    <div
      className={cn(
        "grid gap-3.5",
        compact ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
      )}
    >
      {/* Card 1: Spektrum Kedalaman & Preset */}
      <div className="flex flex-col justify-between rounded-xl border border-border/60 bg-card/60 p-3.5 shadow-xs backdrop-blur-xs space-y-3">
        <div className="space-y-3">
          <SectionHeaderWithReset
            icon={Layers}
            title="Spektrum Kedalaman"
            description="Gradien warna dari node akar hingga cabang terdalam"
          />

          <div className="space-y-1 rounded-lg border border-border/60 bg-muted/20 p-2">
            <div className="flex justify-between sidra-text-2xs text-muted-foreground font-medium">
              <span>Akar (L0)</span>
              <span>Cabang Terdalam</span>
            </div>
            <div className="relative flex h-6 w-full overflow-hidden rounded border border-border shadow-inner">
              {hierarchy.levelColors.map((col, idx) => (
                <div
                  key={idx}
                  className="group relative flex-1 transition-all hover:flex-[1.4]"
                  style={{ backgroundColor: col }}
                  title={`Level ${idx}: ${col}`}
                >
                  <span className="absolute inset-0 flex items-center justify-center sidra-text-2xs font-bold text-black/80 drop-shadow-xs opacity-80 group-hover:opacity-100">
                    {idx === 0 ? "R" : `L${idx}`}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-foreground">1-Click Presets</Label>
            <div className="grid grid-cols-3 gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 sidra-text-xs gap-1 px-1.5 border-border/80 hover:border-primary/50"
                onClick={onGenerateHarmony}
              >
                <Wand2 className="h-3 w-3 text-warning" />
                Harmony
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 sidra-text-xs gap-1 px-1.5 border-border/80 hover:border-primary/50"
                onClick={() => onApplyPreset("pastel")}
              >
                <SunMedium className="h-3 w-3 text-pink-400" />
                Pastel
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 sidra-text-xs gap-1 px-1.5 border-border/80 hover:border-primary/50"
                onClick={() => onApplyPreset("neon")}
              >
                <Zap className="h-3 w-3 text-info" />
                Neon
              </Button>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Pustaka Palet</Label>
            <Select
              value={hierarchy.preset}
              onValueChange={(val) => onApplyPreset(val as HierarchyPresetId)}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {HIERARCHY_PRESETS.map((p) => (
                  <SelectItem key={p.id} value={p.id} className="text-xs">
                    <div className="flex items-center gap-2">
                      <span className="flex">
                        {p.colors.slice(0, 4).map((c) => (
                          <span
                            key={c}
                            className="h-2.5 w-2 first:rounded-l-xs last:rounded-r-xs"
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </span>
                      {p.label}
                    </div>
                  </SelectItem>
                ))}
                <SelectItem value="custom" className="text-xs">
                  Custom Tuned
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Card 2: Modulasi Spektral & Aturan Overflow */}
      <div className="flex flex-col justify-between rounded-xl border border-border/60 bg-card/60 p-3.5 shadow-xs backdrop-blur-xs space-y-3">
        <div className="space-y-3">
          <SectionHeaderWithReset
            icon={Sliders}
            title="Modulasi Spektral"
            description="Rentang spektrum warna dan penanganan kedalaman ekstra"
          />

          <ControlSliderRow
            label="Color Spread (Hue Spread)"
            value={colorSpread}
            min={0.4}
            max={2.0}
            step={0.1}
            unit="x"
            defaultValue={1.0}
            onChange={(v) => onApplySpreadAndSat(v, saturationShift)}
          />

          <ControlSliderRow
            label="Pergeseran Saturasi"
            value={saturationShift}
            min={-40}
            max={40}
            step={5}
            formatValue={(v) => (v > 0 ? `+${v}%` : `${v}%`)}
            defaultValue={0}
            onChange={(v) => onApplySpreadAndSat(colorSpread, v)}
          />

          <div className="space-y-1 pt-1">
            <Label className="text-xs font-medium text-foreground">
              Aturan Level Di Luar Palet
            </Label>
            <Select
              value={hierarchy.overflow}
              onValueChange={(val) => onHierarchyUpdate({ overflow: val as HierarchyOverflow })}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="loop" className="text-xs">
                  Loop — Ulangi urutan palet
                </SelectItem>
                <SelectItem value="gradient" className="text-xs">
                  Gradient — Gelapkan warna secara bertahap
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Card 3: Warna Per Level Kedalaman */}
      <div className="flex flex-col justify-between rounded-xl border border-border/60 bg-card/60 p-3.5 shadow-xs backdrop-blur-xs space-y-3">
        <div className="space-y-3">
          <SectionHeaderWithReset
            icon={PaintBucket}
            title="Warna Per Kedalaman"
            badge={hierarchy.levelColors.length}
            description="Fine-tune warna untuk setiap tingkatan kedalaman"
          >
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 gap-1 px-1.5 sidra-text-2xs text-primary"
              onClick={onAddLevel}
            >
              <Plus className="h-3 w-3" /> Tambah Level
            </Button>
          </SectionHeaderWithReset>

          <div className="max-h-[190px] space-y-1.5 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-muted-foreground/20 scrollbar-track-transparent">
            {hierarchy.levelColors.map((color, index) => (
              <div key={`lvl-${index}`} className="flex items-center gap-1.5">
                <div className="flex-1">
                  <ColorPicker
                    label={index === 0 ? "Root (L0)" : `Level ${index}`}
                    value={color}
                    onChange={(c) => onSetLevelColor(index, c)}
                    className="py-0.5"
                  />
                </div>
                {hierarchy.levelColors.length > 3 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-muted-foreground hover:text-destructive shrink-0"
                    onClick={() => onRemoveLevel(index)}
                    title="Hapus level ini"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
