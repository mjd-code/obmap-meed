import { HelpHint } from "@/global/components/HelpHint";
import { useTranslation } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";
import { cn } from "@/global/utils";
import type { SettingsSubDefinition } from "@/domains/settings/shared/utils/settingsCatalog";

interface SettingsPageHeaderProps {
  subDef: SettingsSubDefinition;
  vaultName?: string;
}

export function SettingsPageHeader({ subDef, vaultName }: SettingsPageHeaderProps) {
  const { t } = useTranslation();
  const Icon = subDef.icon;
  const isPersonal = subDef.scope === "personal";
  const isMixed = subDef.scope === "mixed";

  const scopeBadgeLabel = isPersonal
    ? t("settings.scopePersonal")
    : isMixed
      ? t("settings.scopeMixed")
      : vaultName
        ? `${t("settings.scopeVault")} · ${vaultName}`
        : t("settings.scopeVault");

  const scopeHintText = isPersonal
    ? t("settings.scopePersonalHint")
    : isMixed
      ? `${t("settings.scopePersonalHint")} ${t("settings.scopeVaultHint")}`
      : t("settings.scopeVaultHint");

  return (
    <div
      data-testid="settings-scope-banner"
      data-settings-scope={subDef.scope}
      className="rounded-xl border border-border/80 bg-card/60 px-4 py-3.5 space-y-2"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="mt-0.5 rounded-lg bg-primary/10 p-2 text-primary shrink-0">
            <Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-foreground">{subDef.label}</h2>
              <Badge
                variant="outline"
                className={cn(
                  "sidra-text-2xs shrink-0",
                  isPersonal
                    ? "border-primary/40 text-primary bg-primary/5"
                    : "border-border text-muted-foreground bg-muted/40",
                )}
              >
                {scopeBadgeLabel}
              </Badge>
            </div>
            <p className="sidra-text-xs text-muted-foreground leading-relaxed">{subDef.shortDescription}</p>
          </div>
        </div>
        <HelpHint topic="config-scope" />
      </div>
      <p className="sidra-text-2xs text-muted-foreground/90">{scopeHintText}</p>
    </div>
  );
}
