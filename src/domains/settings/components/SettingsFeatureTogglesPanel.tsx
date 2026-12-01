/** User-facing on/off switches for optional features. */

import { useEffect, useState } from "react";
import { Switch } from "@/global/ui/switch";
import { Label } from "@/global/ui/label";
import {
  TOGGLEABLE_FEATURES,
  getFeatureToggles,
  onFeatureTogglesChange,
  setFeatureEnabled,
} from "@/domains/settings/shared/utils/featureToggles";

export function FeatureTogglesPanel() {
  const [toggles, setToggles] = useState<Record<string, boolean>>(() => getFeatureToggles());

  useEffect(() => onFeatureTogglesChange(setToggles), []);

  return (
    <section aria-labelledby="feature-toggles-heading" className="space-y-6">
      <div>
        <h2 id="feature-toggles-heading" className="text-sm font-semibold">
          Features
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Turn parts of the app on or off and customize layout behaviors.
        </p>
      </div>

      {/* --- DAFTAR SWITCH FITUR DEFAULT --- */}
      <div className="space-y-3 pt-2">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Core Feature Toggles
        </h3>
        <ul className="space-y-3">
          {TOGGLEABLE_FEATURES.map((feature) => (
            <li
              key={feature.id}
              className="flex items-start justify-between gap-4 border-b border-border/30 pb-3 last:border-b-0"
            >
              <div className="min-w-0">
                <Label htmlFor={`toggle-${feature.id}`} className="text-sm font-medium">
                  {feature.name}
                </Label>
                <p className="text-xs text-muted-foreground mt-0.5">{feature.description}</p>
              </div>
              <Switch
                id={`toggle-${feature.id}`}
                checked={toggles[feature.id] ?? true}
                onCheckedChange={(checked) => void setFeatureEnabled(feature.id, checked)}
                aria-label={`Turn ${feature.name} ${toggles[feature.id] ? "off" : "on"}`}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
