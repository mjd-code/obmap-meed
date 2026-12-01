/**
 * Extension Host Manager & Safe Mode Panel (`#extension-host-manager`, <= 270 lines).
 * Manages `@sidra/sdk` Core Plugins, Community/Sideload Plugins, Crash Quarantine,
 * 1-Click Safe Mode, and Dynamic Extension Settings Sections (ADR-0022, `settings-hub.md` AC-6).
 */

import { useEffect } from 'react';
import { Blocks, CheckCircle2, FlaskConical, Power, RotateCcw, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  ensureCorePluginsBooted,
  extensionHost,
  extensionSettingsRegistry,
  loadCommunityWordStatsTemplatePlugin,
  SidraPlugin,
  useExtensionHostSnapshot,
  useExtensionSettingsVersion,
  type ExtensionManifest,
} from '@sidra/sdk';
import { unifiedConfigEngine } from '@/domains/settings/shared/api/UnifiedConfigEngine';
import { ChromeSurfaceSlot } from '@/domains/workspace/components/ChromeSurfaceErrorBoundary';
import { Badge } from '@/global/ui/badge';
import { HelpHint } from '@/global/components/HelpHint';
import { Button } from '@/global/ui/button';

const DEMO_SIDELOAD_MANIFEST: ExtensionManifest = {
  id: 'org.example.citation-helper',
  name: 'Citation Helper (Dev Sideload)',
  version: '1.0.0',
  kind: 'plugin',
  sdkVersion: '^1.0.0',
  trustTier: 'sandboxed',
  license: 'MIT',
  author: 'Example Lab',
  description: 'Sample `@sidra/sdk` extension demonstrating commands, statusbar, and settings.',
  permissions: ['ui:only', 'metadata:read', 'vault:read'],
  contributes: {
    commands: [{ id: 'cite.export-bibtex', title: 'Export BibTeX', defaultHotkey: 'Mod-Shift-B' }],
    ribbon: [{ id: 'cite-ribbon', icon: 'quote', tooltip: 'Citation Helper', defaultSide: 'left' }],
    settings: [{ id: 'ext-citation-format', title: 'Citation Format', subSettingId: 'vault_advanced' }],
  },
  attribution: { repository: 'https://example.org/sidra-citation-helper', adoptedFrom: null },
};

class DemoCitationPlugin extends SidraPlugin {
  onload(): void {
    this.addCommand({
      id: 'cite.export-bibtex',
      title: 'Export BibTeX',
      defaultHotkey: 'Mod-Shift-B',
      callback: () => {
        this.saveData({ style: 'apa', lastExportedAt: Date.now() });
      },
    });
    this.addStatusBarItem({
      id: 'cite-status',
      zone: 'right',
      label: 'Citations Ready',
      order: 80,
      render: () => <span>BibTeX Ready</span>,
    });
    this.registerSettingSection({
      id: 'ext-citation-format',
      subSettingId: 'vault_advanced',
      title: 'Citation Format',
      description: 'Pengaturan format sitasi terdaftar dinamis dari org.example.citation-helper.',
      render: ({ vaultId }) => (
        <div className="flex flex-wrap items-center justify-between gap-2 sidra-text-xs text-muted-foreground">
          <span>Active Style: APA 7th Edition (Vault: {vaultId})</span>
          <Badge variant="outline" className="font-mono sidra-text-2xs">
            SidraAssetsDB.plugin_kv
          </Badge>
        </div>
      ),
    });
  }
}

export function DynamicExtensionSettingsList({ subSettingId }: { subSettingId: string }) {
  useExtensionSettingsVersion();
  const vaultId = unifiedConfigEngine.getActiveVaultId();
  const sections = extensionSettingsRegistry.getSectionsForSubSetting(subSettingId);
  if (sections.length === 0) return null;

  return (
    <div className="space-y-3" data-testid={`ext-settings-list-${subSettingId}`}>
      {sections.map((sec) => (
        <section
          key={sec.id}
          id={sec.id}
          data-extension-settings-section={sec.id}
          className="rounded-lg border border-primary/30 bg-card/60 p-4 space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="sidra-text-sm font-semibold text-foreground">{sec.title}</h3>
              {sec.description && <p className="sidra-text-2xs text-muted-foreground">{sec.description}</p>}
            </div>
            <Badge variant="info" className="font-mono sidra-text-2xs">{sec.pluginId}</Badge>
          </div>
          <ChromeSurfaceSlot
            surface="extension-settings"
            itemId={sec.id}
            render={() => sec.render({ vaultId, pluginId: sec.pluginId })}
          />
        </section>
      ))}
    </div>
  );
}

export function SettingsExtensionHostPanel({ subSettingId = 'vault_advanced' }: { subSettingId?: string }) {
  const snapshot = useExtensionHostSnapshot();

  useEffect(() => {
    void ensureCorePluginsBooted();
  }, []);

  const corePlugins = snapshot.plugins.filter((p) => p.manifest.trustTier === 'core');
  const communityPlugins = snapshot.plugins.filter((p) => p.manifest.trustTier !== 'core');

  const handleSideloadDemo = async () => {
    await extensionHost.sideloadLocalPlugin(
      DEMO_SIDELOAD_MANIFEST,
      (app, manifest) => new DemoCitationPlugin(app, manifest),
    );
  };

  return (
    <section
      id="extension-host-manager"
      className="rounded-xl border border-border bg-card p-5 space-y-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-primary/10 text-primary">
            <Blocks className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-foreground">@sidra/sdk Extension Host & Extension Safe Mode</h2>
            <p className="text-xs text-muted-foreground">
              Manage First-Party Core Plugins, sideloaded community extensions, Crash Quarantine, &amp; Extension Safe Mode.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="load-tier1-template-plugin"
            onClick={() => void loadCommunityWordStatsTemplatePlugin()}
            className="h-7 gap-1 text-xs"
          >
            <Blocks className="h-3.5 w-3.5" />
            Load Tier 1 Template
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="sideload-demo-plugin"
            onClick={() => void handleSideloadDemo()}
            className="h-7 gap-1 text-xs"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Sideload Demo Plugin
          </Button>
          <HelpHint topic="safe-mode" />
          <Button
            type="button"
            size="sm"
            variant={snapshot.safeMode ? 'destructive' : 'outline'}
            data-testid="safe-mode-toggle"
            aria-pressed={snapshot.safeMode}
            onClick={() => void extensionHost.setSafeMode(!snapshot.safeMode)}
            className="h-7 gap-1 text-xs"
          >
            {snapshot.safeMode ? <ShieldAlert className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
            {snapshot.safeMode ? 'Safe Mode Active (Restore)' : 'Enable Safe Mode'}
          </Button>
        </div>
      </div>

      {/* First-Party Core Plugins (Dogfooding) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="sidra-text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            First-Party Core Plugins ({corePlugins.length})
          </h3>
          <Badge variant="outline" className="sidra-text-2xs">@sidra/sdk v1</Badge>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {corePlugins.map((plugin) => (
            <div key={plugin.manifest.id} data-core-plugin-id={plugin.manifest.id} className="rounded-lg border border-border/80 bg-background/60 p-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="sidra-text-xs font-semibold truncate">{plugin.manifest.name}</p>
                <p className="sidra-text-2xs font-mono text-muted-foreground truncate">{plugin.manifest.id} · v{plugin.manifest.version}</p>
              </div>
              <Badge variant="success" className="sidra-text-2xs shrink-0 gap-1">
                <CheckCircle2 className="h-3 w-3" />{plugin.status}
              </Badge>
            </div>
          ))}
        </div>
      </div>

      {/* Community & Local Sideload Plugins */}
      <div className="space-y-2">
        <h3 className="sidra-text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Community & Local Sideload Extensions ({communityPlugins.length})
        </h3>
        {communityPlugins.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-3 sidra-text-xs text-muted-foreground">
            Belum ada plugin komunitas dimuat. Klik "Sideload Demo Plugin" untuk menguji kontrak @sidra/sdk.
          </p>
        ) : (
          <div className="space-y-2">
            {communityPlugins.map((plugin) => (
              <div
                key={plugin.manifest.id}
                data-extension-card={plugin.manifest.id}
                className="rounded-lg border border-border bg-background/70 p-3 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="sidra-text-xs font-semibold">{plugin.manifest.name}</span>
                    <Badge variant={plugin.status === 'active' ? 'success' : plugin.status === 'quarantined' ? 'destructive' : 'outline'} className="sidra-text-2xs">
                      {plugin.status}
                    </Badge>
                    {plugin.isSideloaded && <Badge variant="warning" className="sidra-text-2xs">Dev Mode</Badge>}
                  </div>
                  <p className="sidra-text-2xs font-mono text-muted-foreground truncate">
                    {plugin.manifest.id} · {plugin.manifest.license} · {plugin.manifest.permissions.join(', ')}
                  </p>
                  {plugin.lastError && (
                    <p className="sidra-text-2xs text-danger truncate">Quarantine Error: {plugin.lastError}</p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {plugin.status === 'quarantined' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      data-clear-quarantine={plugin.manifest.id}
                      onClick={() => void extensionHost.clearQuarantine(plugin.manifest.id)}
                      className="h-7 gap-1 sidra-text-2xs"
                    >
                      <RotateCcw className="h-3 w-3" /> Clear Quarantine
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    data-toggle-extension={plugin.manifest.id}
                    onClick={() =>
                      plugin.status === 'active'
                        ? extensionHost.disablePlugin(plugin.manifest.id)
                        : void extensionHost.enablePlugin(plugin.manifest.id)
                    }
                    className="h-7 gap-1 sidra-text-2xs"
                  >
                    <Power className="h-3 w-3" />
                    {plugin.status === 'active' ? 'Disable' : 'Enable'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Dynamic Extension Settings contributed via app.settings.registerSection */}
      <DynamicExtensionSettingsList subSettingId={subSettingId} />
    </section>
  );
}
