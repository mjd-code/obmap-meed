import { useEffect } from "react";
import { Search, Sliders, X } from "lucide-react";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import {
  SETTINGS_CATEGORIES,
  getSubSettingsByCategory,
  isAdvancedSettingsHit,
  searchSettingsCatalog,
  type SettingsConfigScope,
  type SettingsSelection,
} from "@/domains/settings/shared/utils/settingsCatalog";
import { useTranslation } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Input } from "@/global/ui/input";
import { ScrollArea } from "@/global/ui/scroll-area";
import { cn } from "@/global/utils";
import { extensionSettingsRegistry, useExtensionSettingsVersion } from "@sidra/sdk";

interface WorkspaceSettingsNavProps {
  settingsSearch: string;
  onSettingsSearchChange: (value: string) => void;
  catalogSelection?: SettingsSelection;
  onSelectCatalogItem: (selection: SettingsSelection) => void;
}

export function SettingsScopeBadge({ scope }: { scope: SettingsConfigScope }) {
  const { t } = useTranslation();
  const isPersonal = scope === "personal";
  const label = isPersonal
    ? t("settings.scopePersonal")
    : scope === "vault"
      ? t("settings.scopeVault")
      : t("settings.scopeMixed");

  return (
    <Badge
      variant="outline"
      data-scope-badge={scope}
      className={cn(
        "sidra-text-2xs px-1.5 py-0 h-4 shrink-0 font-normal",
        isPersonal
          ? "border-primary/40 text-primary bg-primary/5"
          : "border-border text-muted-foreground bg-muted/40",
      )}
    >
      {label}
    </Badge>
  );
}

/** Unified Single-List Navigation (`Setup 1 · Personal 8 · Vault 8`) for Right Settings Sidebar. */
export function WorkspaceSettingsNav({
  settingsSearch,
  onSettingsSearchChange,
  catalogSelection,
  onSelectCatalogItem,
}: WorkspaceSettingsNavProps) {
  useExtensionSettingsVersion();
  const { t } = useTranslation();
  const settingsTier = useUserPreferencesStore((s) => s.preferences.settingsTier);
  const setSettingsTier = useUserPreferencesStore((s) => s.setSettingsTier);
  const vaultName = useSidraConfigStore((s) => s.vaultName);
  const isAdvanced = settingsTier === "advanced";

  const trimmedQuery = settingsSearch.trim();
  const catalogHits = trimmedQuery ? searchSettingsCatalog(trimmedQuery) : null;
  const hasAdvancedSearchHit = Boolean(catalogHits?.some(isAdvancedSettingsHit));

  useEffect(() => {
    if (hasAdvancedSearchHit && settingsTier === "essentials") {
      useUserPreferencesStore.getState().setSettingsTier("advanced");
    }
  }, [hasAdvancedSearchHit, settingsTier]);

  return (
    <div className="h-full flex flex-col" data-settings-tier-view={settingsTier}>
      <div className="p-2 border-b border-sidebar-border shrink-0">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            value={settingsSearch}
            onChange={(e) => onSettingsSearchChange(e.target.value)}
            placeholder={t("settings.searchPlaceholder")}
            className="h-8 pl-8 pr-7 text-xs bg-sidebar-accent/40 border-sidebar-border focus-visible:ring-1"
          />
          {settingsSearch && (
            <button
              type="button"
              onClick={() => onSettingsSearchChange("")}
              aria-label="Clear settings search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded-sm"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      <ScrollArea className="flex-1">
        <nav className="p-2 space-y-3" aria-label="Settings navigation">
          {catalogHits ? (
            <div className="space-y-1.5">
              <p className="px-2 sidra-text-2xs font-semibold uppercase tracking-wider text-muted-foreground/70">
                Search Results ({catalogHits.length})
              </p>
              {hasAdvancedSearchHit && (
                <p
                  data-testid="settings-search-advanced-revealed"
                  className="mx-2 rounded-md border border-primary/30 bg-primary/10 px-2 py-1 sidra-text-2xs text-primary font-medium"
                >
                  {t("settings.advancedAutoRevealed")}
                </p>
              )}
              {catalogHits.length === 0 ? (
                <p className="px-2 py-4 text-xs text-muted-foreground text-center">No matching settings.</p>
              ) : (
                catalogHits.map((hit) => {
                  const { sub, matchedSection } = hit;
                  const isActive = catalogSelection?.subSettingId === sub.id;
                  const Icon = sub.icon;
                  const advHit = isAdvancedSettingsHit(hit);
                  return (
                    <Button
                      key={sub.id}
                      type="button"
                      variant="ghost"
                      data-nav-sub-id={sub.id}
                      data-nav-scope={sub.scope}
                      onClick={() =>
                        onSelectCatalogItem({
                          categoryId: sub.categoryId,
                          subSettingId: sub.id,
                          sectionId: matchedSection?.id ?? sub.sections[0]?.id,
                        })
                      }
                      className={cn(
                        "h-auto min-h-8 w-full justify-start gap-2 px-2 py-1.5 text-xs font-normal transition-colors rounded-md",
                        isActive
                          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                          : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
                      )}
                    >
                      <Icon className={cn("h-3.5 w-3.5 shrink-0", isActive ? "text-primary" : "text-muted-foreground")} />
                      <div className="min-w-0 flex-1 text-left">
                        <div className="flex items-center justify-between gap-1">
                          <p className="truncate leading-tight">{sub.label}</p>
                          <SettingsScopeBadge scope={sub.scope} />
                        </div>
                        {(matchedSection || advHit) && (
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {matchedSection && (
                              <p className="sidra-text-2xs font-mono text-primary/80 truncate">{matchedSection.symbol}</p>
                            )}
                            {advHit && (
                              <Badge variant="secondary" className="sidra-text-2xs px-1 py-0 h-3.5">
                                {t("settings.tierAdvanced")}
                              </Badge>
                            )}
                          </div>
                        )}
                      </div>
                    </Button>
                  );
                })
              )}
            </div>
          ) : (
            <>
              {SETTINGS_CATEGORIES.map((category) => {
                const items = getSubSettingsByCategory(category.id).filter(
                  (item) => isAdvanced || item.tier !== "advanced" || catalogSelection?.subSettingId === item.id,
                );
                const categoryTitle =
                  category.id === "vault" && vaultName
                    ? `${category.order}. ${category.label} · ${vaultName}`
                    : `${category.order}. ${category.label}`;

                return (
                  <div key={category.id} className="space-y-1">
                    <div className="px-2 flex items-center justify-between gap-1 select-none">
                      <h4 className="sidra-text-2xs font-semibold uppercase tracking-wider text-muted-foreground/75 truncate">
                        {categoryTitle}
                      </h4>
                      <Badge variant="outline" className="sidra-text-2xs px-1 py-0 h-4 shrink-0">
                        {items.length}
                      </Badge>
                    </div>
                    <div className="space-y-0.5">
                      {items.map((item) => {
                        const isActive = catalogSelection?.subSettingId === item.id;
                        const Icon = item.icon;
                        const extSections = extensionSettingsRegistry.getSectionsForSubSetting(item.id);
                        return (
                          <div key={item.id} className="space-y-0.5">
                            <Button
                              type="button"
                              variant="ghost"
                              data-nav-sub-id={item.id}
                              data-nav-scope={item.scope}
                              onClick={() =>
                                onSelectCatalogItem({
                                  categoryId: item.categoryId,
                                  subSettingId: item.id,
                                  sectionId: item.sections[0]?.id,
                                })
                              }
                              className={cn(
                                "h-8 w-full justify-start gap-2 px-2 text-xs font-normal transition-colors rounded-md",
                                isActive
                                  ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                                  : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
                              )}
                            >
                              <Icon className={cn("h-3.5 w-3.5 shrink-0", isActive ? "text-primary" : "text-muted-foreground")} />
                              <span className="min-w-0 flex-1 truncate text-left">{item.label}</span>
                              <SettingsScopeBadge scope={item.scope} />
                            </Button>
                            {extSections.map((sec) => (
                              <Button
                                key={sec.id}
                                type="button"
                                variant="ghost"
                                data-ext-setting-nav={sec.id}
                                onClick={() =>
                                  onSelectCatalogItem({
                                    categoryId: item.categoryId,
                                    subSettingId: item.id,
                                    sectionId: sec.id,
                                  })
                                }
                                className="h-7 w-full justify-start gap-1.5 pl-7 pr-2 sidra-text-2xs text-muted-foreground hover:text-foreground rounded-md"
                              >
                                <span className="font-mono text-primary">#</span>
                                <span className="truncate">{sec.title}</span>
                              </Button>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              <div className="pt-2 border-t border-sidebar-border/70">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid="settings-tier-toggle"
                  aria-expanded={isAdvanced}
                  onClick={() => setSettingsTier(isAdvanced ? "essentials" : "advanced")}
                  className="w-full h-8 justify-between px-2.5 text-xs font-medium border-sidebar-border bg-sidebar-accent/30 hover:bg-sidebar-accent/60"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Sliders className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span className="truncate">{isAdvanced ? t("settings.hideAdvanced") : t("settings.showAdvanced")}</span>
                  </span>
                </Button>
              </div>
            </>
          )}
        </nav>
      </ScrollArea>
    </div>
  );
}
