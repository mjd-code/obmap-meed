import { Label } from "@/global/ui/label";
import { Switch } from "@/global/ui/switch";
import { Slider } from "@/global/ui/slider";
import type { SettingToggleDescriptor } from "@/domains/settings/shared/hooks/useEditorSettingsController";

/** Switch row used across editor settings tabs. */
export function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5">
      <div className="min-w-0">
        <Label className="text-sm">{label}</Label>
        {description && (
          <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
        )}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

/** Range slider row with current tabular value readout. */
export function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-2 py-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-sm">{label}</Label>
        <span className="text-xs text-muted-foreground tabular-nums">
          {value}
          {unit}
        </span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([v]) => onChange(v)}
      />
    </div>
  );
}

/** Renders a typed list of toggle descriptors uniformly. */
export function SettingToggleList({ items }: { items: SettingToggleDescriptor[] }) {
  return (
    <>
      {items.map((item) => (
        <ToggleRow
          key={item.key}
          label={item.label}
          description={item.description}
          checked={item.checked}
          onChange={item.onChange}
        />
      ))}
    </>
  );
}
