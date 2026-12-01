import { useEffect, useState } from "react";
import { Globe, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/global/ui/badge";
import { Switch } from "@/global/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/global/ui/tabs";
import { PUBLIC_FORMAT_OPTIONS } from "@/domains/collaboration/shared/utils/shareRoleLabels";
import { RolesSettings } from "@/domains/settings/components/SettingsRolesSection";
import { SettingsPublishNoteMatrix } from "@/domains/settings/components/SettingsPublishNoteMatrix";
import { SettingsSectionCard } from "@/domains/settings/components/SettingsSectionCard";
import { SettingsShareLinksCard } from "@/domains/settings/components/SettingsShareLinksCard";
import { SettingsSiteCustomizationCard } from "@/domains/settings/components/SettingsSiteCustomizationCard";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import type { PublishVisibility } from "@/domains/settings/shared/utils/sidraConfigV4.schema";

const VISIBILITY_OPTIONS: readonly { id: PublishVisibility; label: string; desc: string }[] = [
  { id: "public_listed", label: "Public Listed", desc: "Visible on Sidra Explore & your @handle profile." },
  { id: "public_unlisted", label: "Unlisted", desc: "Accessible only via direct URL." },
  { id: "shared", label: "Shared Only", desc: "Visible to invited vault collaborators." },
  { id: "private", label: "Private Vault", desc: "Locked to the vault owner only." },
];

export interface SettingsVaultPublishSectionProps {
  activeSectionId?: string;
}

/**
 * Unified Share & Publish Center (`vault_sharing`):
 * - Tab 1 (`Share & Access`): Collaborators, 6-role RBAC matrix, General Access & Revocable Share Links.
 * - Tab 2 (`Publish & Site`): Public Format, Visibility, Citation/Fork, Academic Metadata & Site Customization, Publish Matrix.
 */
export function SettingsVaultPublishSection({
  activeSectionId,
}: SettingsVaultPublishSectionProps) {
  const publishing = useSidraConfigStore((s) => s.config.publishing);
  const vaultName = useSidraConfigStore((s) => s.vaultName);
  const patchPublishing = useSidraConfigStore((s) => s.patchPublishing);

  const resolveInitialTab = (secId?: string): "share-access" | "publish-site" => {
    if (secId === "give-access-form" || secId === "active-collaborators" || secId === "active-share-links") {
      return "share-access";
    }
    return "publish-site";
  };

  const [tab, setTab] = useState<"share-access" | "publish-site">(() =>
    resolveInitialTab(activeSectionId),
  );

  useEffect(() => {
    if (!activeSectionId) return;
    setTab(resolveInitialTab(activeSectionId));
  }, [activeSectionId]);

  return (
    <Tabs
      value={tab}
      onValueChange={(v) => setTab(v as "share-access" | "publish-site")}
      className="space-y-6"
      data-testid="settings-share-publish-center"
    >
      <TabsList className="grid grid-cols-2 w-full max-w-md">
        <TabsTrigger value="share-access" data-testid="settings-tab-share-access" className="gap-1.5 text-xs">
          <Users className="h-3.5 w-3.5" />
          Share &amp; Access
        </TabsTrigger>
        <TabsTrigger value="publish-site" data-testid="settings-tab-publish-site" className="gap-1.5 text-xs">
          <Globe className="h-3.5 w-3.5" />
          Publish &amp; Site
        </TabsTrigger>
      </TabsList>

      {/* TAB 1: SHARE & ACCESS */}
      <TabsContent value="share-access" className="space-y-6 mt-0">
        <div id="give-access-form">
          <RolesSettings />
        </div>
        <SettingsShareLinksCard />
      </TabsContent>

      {/* TAB 2: PUBLISH & SITE */}
      <TabsContent value="publish-site" className="space-y-6 mt-0">
        <SettingsSectionCard
          id="publish-as-with"
          icon={Globe}
          title={`Publishing Defaults & License (${vaultName})`}
          description="Set the default Public Format, reach visibility, and Creative Commons license for this vault."
          badge={
            <Badge variant="outline" className="sidra-text-2xs font-mono">
              {publishing.license}
            </Badge>
          }
        >
          <div className="space-y-4">
            <div>
              <p className="sidra-text-2xs font-medium text-muted-foreground mb-1.5">
                Default Public Format
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PUBLIC_FORMAT_OPTIONS.map((opt) => {
                  const active = publishing.default_lens === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-settings-public-format={opt.id}
                      onClick={() => {
                        patchPublishing({ default_lens: opt.id });
                        toast.success(`Default Public Format updated to "${opt.label}".`);
                      }}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "border-primary bg-primary/12 text-primary"
                          : "border-border bg-background hover:bg-muted text-foreground"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="sidra-text-2xs font-medium text-muted-foreground mb-1.5">
                Vault Visibility
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {VISIBILITY_OPTIONS.map((opt) => {
                  const active = publishing.visibility === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        patchPublishing({ visibility: opt.id });
                        toast.success(`Visibility set to "${opt.label}".`);
                      }}
                      className={`text-left rounded-lg border p-3 transition-colors ${
                        active
                          ? "border-primary bg-primary/10"
                          : "border-border bg-background hover:bg-muted/40"
                      }`}
                    >
                      <p className="text-xs font-semibold text-foreground">{opt.label}</p>
                      <p className="sidra-text-2xs text-muted-foreground mt-0.5">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </SettingsSectionCard>

        <SettingsSectionCard
          id="vault-publish-cards"
          icon={ShieldCheck}
          title="Citation & Fork Controls"
          description="Control academic citation metadata and permission to fork this vault with its preset."
        >
          <div className="divide-y divide-border/60 rounded-lg border border-border/70">
            <div className="p-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-foreground">Allow Academic Citation</p>
                <p className="sidra-text-2xs text-muted-foreground">
                  Show 1-click BibTeX/APA citation metadata and canonical version links on published pages.
                </p>
              </div>
              <Switch
                checked={publishing.allow_citation}
                onCheckedChange={(allow_citation) => patchPublishing({ allow_citation })}
              />
            </div>

            <div className="p-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-foreground">Allow Fork with Default Preset</p>
                <p className="sidra-text-2xs text-muted-foreground">
                  Let visitors fork this vault along with its portable{" "}
                  <code className="font-mono">.sidra/config.json</code>.
                </p>
              </div>
              <Switch
                checked={publishing.allow_fork}
                onCheckedChange={(allow_fork) => patchPublishing({ allow_fork })}
              />
            </div>
          </div>
        </SettingsSectionCard>

        <SettingsSiteCustomizationCard />

        <SettingsPublishNoteMatrix />
      </TabsContent>
    </Tabs>
  );
}
