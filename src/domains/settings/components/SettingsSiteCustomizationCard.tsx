import { useEffect, useState } from "react";
import { Palette, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/global/ui/button";
import { Input } from "@/global/ui/input";
import { Label } from "@/global/ui/label";
import { Switch } from "@/global/ui/switch";
import { SettingsSectionCard } from "@/domains/settings/components/SettingsSectionCard";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { supabase } from "@/global/api/supabaseClient";
import { useVaultStore } from "@/global/stores";

export interface PublicSiteConfig {
  topicSlug: string;
  curriculumSourceWorkId: string;
  publicTheme: "system" | "light" | "dark";
  showHeaderNav: boolean;
  allowSearchIndexing: boolean;
}

const DEFAULT_SITE_CONFIG: PublicSiteConfig = {
  topicSlug: "",
  curriculumSourceWorkId: "",
  publicTheme: "system",
  showHeaderNav: true,
  allowSearchIndexing: true,
};

function storageKey(vaultId: string): string {
  return `sidra-site-config:${vaultId}`;
}

function readLocalSiteConfig(vaultId: string): PublicSiteConfig {
  if (typeof window === "undefined") return DEFAULT_SITE_CONFIG;
  try {
    const raw = window.localStorage.getItem(storageKey(vaultId));
    if (!raw) return DEFAULT_SITE_CONFIG;
    return { ...DEFAULT_SITE_CONFIG, ...(JSON.parse(raw) as Partial<PublicSiteConfig>) };
  } catch {
    return DEFAULT_SITE_CONFIG;
  }
}

/**
 * Academic Metadata & Public Site Customization (`published_works.site_config`).
 * Houses technical publishing fields removed from the lightweight editor Share Popover.
 */
export function SettingsSiteCustomizationCard() {
  const { user } = useAuth();
  const currentVaultId = useVaultStore((s) => s.currentVaultId);
  const configVaultId = useSidraConfigStore((s) => s.vaultId);
  const effectiveVaultId = currentVaultId || configVaultId || "local-default";

  const [siteConfig, setSiteConfig] = useState<PublicSiteConfig>(() =>
    readLocalSiteConfig(effectiveVaultId),
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSiteConfig(readLocalSiteConfig(effectiveVaultId));
  }, [effectiveVaultId]);

  const handleSave = async () => {
    setSaving(true);
    try {
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(storageKey(effectiveVaultId), JSON.stringify(siteConfig));
        } catch {
          // Ignore storage quota errors
        }
      }

      const cloudVaultId =
        getVaultManager().getVault(effectiveVaultId)?.cloudId ||
        (/^[0-9a-f-]{36}$/i.test(effectiveVaultId) ? effectiveVaultId : null);

      if (user?.id && cloudVaultId) {
        const { data: latestRow } = await supabase
          .from("published_works")
          .select("id")
          .eq("vault_id", cloudVaultId)
          .order("version_number", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (latestRow?.id) {
          await supabase
            .from("published_works")
            .update({
              topic: siteConfig.topicSlug.trim() || null,
              site_config: {
                publicTheme: siteConfig.publicTheme,
                showHeaderNav: siteConfig.showHeaderNav,
                allowSearchIndexing: siteConfig.allowSearchIndexing,
                curriculumSourceWorkId: siteConfig.curriculumSourceWorkId.trim() || null,
              },
            } as never)
            .eq("id", latestRow.id);
        }
      }

      toast.success("Academic metadata & public site preferences saved.");
    } catch {
      toast.success("Site preferences saved locally.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsSectionCard
      id="site-customization"
      icon={Palette}
      title="Academic Metadata & Public Site Customization"
      description="Configure Topic Hub indexing, Curriculum Lineage UUID, and reader site appearance."
      actions={
        <Button
          type="button"
          size="sm"
          disabled={saving}
          data-testid="save-site-config-btn"
          onClick={() => void handleSave()}
          className="h-7 px-2.5 sidra-text-2xs gap-1"
        >
          <Save className="h-3 w-3" />
          {saving ? "Saving..." : "Save Site Settings"}
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="settings-topic-slug" className="sidra-text-2xs text-muted-foreground">
              Topic Slug (Explore Hub)
            </Label>
            <Input
              id="settings-topic-slug"
              data-testid="settings-topic-slug-input"
              value={siteConfig.topicSlug}
              onChange={(e) =>
                setSiteConfig((prev) => ({ ...prev, topicSlug: e.target.value }))
              }
              placeholder="e.g. epistemology, distributed-systems"
              className="h-8 text-xs font-mono"
            />
          </div>
          <div className="space-y-1">
            <Label
              htmlFor="settings-curriculum-work-id"
              className="sidra-text-2xs text-muted-foreground"
            >
              Origin Curriculum Work ID (Optional)
            </Label>
            <Input
              id="settings-curriculum-work-id"
              data-testid="settings-curriculum-input"
              value={siteConfig.curriculumSourceWorkId}
              onChange={(e) =>
                setSiteConfig((prev) => ({
                  ...prev,
                  curriculumSourceWorkId: e.target.value,
                }))
              }
              placeholder="UUID of source course work snapshot"
              className="h-8 text-xs font-mono"
            />
          </div>
        </div>

        <div className="divide-y divide-border/60 rounded-lg border border-border/70">
          <div className="p-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-foreground">Public Reader Theme</p>
              <p className="sidra-text-2xs text-muted-foreground">
                Default appearance for visitors viewing your published site.
              </p>
            </div>
            <select
              aria-label="Public reader theme"
              value={siteConfig.publicTheme}
              onChange={(e) =>
                setSiteConfig((prev) => ({
                  ...prev,
                  publicTheme: e.target.value as PublicSiteConfig["publicTheme"],
                }))
              }
              className="h-7 rounded-md border border-border bg-background px-2 text-xs text-foreground"
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </div>

          <label className="p-3 flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-xs font-medium text-foreground">Show Header Navigation</p>
              <p className="sidra-text-2xs text-muted-foreground">
                Display breadcrumbs and vault navigation bar on published pages.
              </p>
            </div>
            <Switch
              checked={siteConfig.showHeaderNav}
              onCheckedChange={(showHeaderNav) =>
                setSiteConfig((prev) => ({ ...prev, showHeaderNav }))
              }
            />
          </label>

          <label className="p-3 flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-xs font-medium text-foreground">Search Engine Indexing</p>
              <p className="sidra-text-2xs text-muted-foreground">
                Allow public search engines to index publicly listed pages.
              </p>
            </div>
            <Switch
              checked={siteConfig.allowSearchIndexing}
              onCheckedChange={(allowSearchIndexing) =>
                setSiteConfig((prev) => ({ ...prev, allowSearchIndexing }))
              }
            />
          </label>
        </div>
      </div>
    </SettingsSectionCard>
  );
}
