/**
 * 6 First-Party Core Plugins dogfooding `@sidra/sdk` v1 + `ExtensionHost` (`ADR-0022` AC-10).
 * Pure `@sidra/sdk` implementation: zero internal store imports, exclusively via `app.*` facade.
 */

import { extensionHost } from './ExtensionHost';
import { SidraPlugin } from './lifecycle';
import type { ExtensionManifest } from './manifest.schema';

export const CORE_PLUGIN_MANIFESTS: ExtensionManifest[] = [
  {
    id: 'core.backlinks',
    name: 'Backlinks & Mentions',
    version: '1.0.0',
    kind: 'plugin',
    sdkVersion: '^1.0.0',
    trustTier: 'core',
    license: 'MIT',
    author: 'Sidra Core Team',
    description: 'Links inbound wikilinks and unlinked mentions inside dock panels.',
    permissions: ['ui:only', 'metadata:read', 'vault:read'],
    contributes: {
      commands: [{ id: 'core.backlinks.open', title: 'Open Backlinks Panel' }],
      sidebarDocks: [{ id: 'backlinks', title: 'Backlinks', defaultSide: 'right' }],
    },
    attribution: { repository: null, adoptedFrom: null },
  },
  {
    id: 'core.outline',
    name: 'Document Outline',
    version: '1.0.0',
    kind: 'plugin',
    sdkVersion: '^1.0.0',
    trustTier: 'core',
    license: 'MIT',
    author: 'Sidra Core Team',
    description: 'Markdown heading navigator dock panel.',
    permissions: ['ui:only', 'metadata:read'],
    contributes: {
      commands: [{ id: 'core.outline.open', title: 'Open Document Outline' }],
      sidebarDocks: [{ id: 'outline', title: 'Document Outline', defaultSide: 'right' }],
    },
    attribution: { repository: null, adoptedFrom: null },
  },
  {
    id: 'core.vcs',
    name: 'Version Control & Snapshots',
    version: '1.0.0',
    kind: 'plugin',
    sdkVersion: '^1.0.0',
    trustTier: 'core',
    license: 'MIT',
    author: 'Sidra Core Team',
    description: 'Local history snapshots and branch merge request workflows.',
    permissions: ['ui:only', 'vault:read', 'vault:write'],
    contributes: {
      commands: [{ id: 'core.vcs.snapshot', title: 'Create Vault Snapshot' }],
      sidebarDocks: [{ id: 'vcs', title: 'Version Control', defaultSide: 'left' }],
    },
    attribution: { repository: null, adoptedFrom: null },
  },
  {
    id: 'core.deep-explorer',
    name: 'Explorer Views',
    version: '1.0.0',
    kind: 'plugin',
    sdkVersion: '^1.0.0',
    trustTier: 'core',
    license: 'MIT',
    author: 'Sidra Core Team',
    description: 'Structured Table, Cards, Tree, and Diagram explorer views.',
    permissions: ['ui:only', 'vault:read', 'metadata:read'],
    contributes: {
      commands: [{ id: 'core.deep-explorer.open', title: 'Open Explorer Views' }],
      views: [{ type: 'deep-explorer', displayText: 'Explorer Views' }],
    },
    attribution: { repository: null, adoptedFrom: null },
  },
  {
    id: 'core.mindmap-solver',
    name: 'Mindmap & Deterministic Canvas Launchers',
    version: '1.0.0',
    kind: 'plugin',
    sdkVersion: '^1.0.0',
    trustTier: 'core',
    license: 'MIT',
    author: 'Sidra Core Team',
    description: 'Canvas launchers backed by the pure graph-domain deterministic layout solvers.',
    permissions: ['ui:only', 'graph:read'],
    contributes: {
      commands: [{ id: 'core.mindmap.open', title: 'Open Mindmap Canvas' }],
    },
    attribution: { repository: null, adoptedFrom: null },
  },
  {
    id: 'core.theme-studio',
    name: 'Theme Studio & Accessibility Engine',
    version: '1.0.0',
    kind: 'plugin',
    sdkVersion: '^1.0.0',
    trustTier: 'core',
    license: 'MIT',
    author: 'Sidra Core Team',
    description: '3-tier --sidra-* design token manager & theme preset commands.',
    permissions: ['ui:only'],
    contributes: {
      commands: [
        { id: 'core.theme.midnight', title: 'Switch to Sidra Midnight Theme' },
        { id: 'core.theme.daylight', title: 'Switch to Daylight Paper Theme' },
      ],
    },
    attribution: { repository: null, adoptedFrom: null },
  },
];

class CoreDomainPlugin extends SidraPlugin {
  onload(): void {
    switch (this.manifest.id) {
      case 'core.backlinks':
        this.addCommand({
          id: 'core.backlinks.open',
          title: 'Open Backlinks Panel',
          callback: () => this.app.workspace.openSidebarDock('backlinks', 'right'),
        });
        break;
      case 'core.outline':
        this.addCommand({
          id: 'core.outline.open',
          title: 'Open Document Outline',
          callback: () => this.app.workspace.openSidebarDock('outline', 'right'),
        });
        break;
      case 'core.vcs':
        this.addCommand({
          id: 'core.vcs.snapshot',
          title: 'Create Vault Snapshot',
          callback: async () => {
            await this.app.vcs.createSnapshot();
          },
        });
        break;
      case 'core.deep-explorer':
        this.addCommand({
          id: 'core.deep-explorer.open',
          title: 'Open Explorer Views',
          callback: () => this.openLeaf({ type: 'deep-explorer', title: 'Explorer Views' }),
        });
        break;
      case 'core.mindmap-solver':
        this.addCommand({
          id: 'core.mindmap.open',
          title: 'Open Mindmap Canvas',
          callback: () =>
            this.openLeaf({ type: 'graph', title: 'Mindmap View', canvasMode: 'mindmap' }),
        });
        break;
      case 'core.theme-studio':
        this.addCommand({
          id: 'core.theme.midnight',
          title: 'Switch to Sidra Midnight Theme',
          callback: () => this.app.appearance.applyThemePreset('sidra-midnight'),
        });
        this.addCommand({
          id: 'core.theme.daylight',
          title: 'Switch to Daylight Paper Theme',
          callback: () => this.app.appearance.applyThemePreset('daylight-paper'),
        });
        break;
    }
  }
}

let bootPromise: Promise<void> | null = null;

export async function ensureCorePluginsBooted(): Promise<void> {
  const missing = CORE_PLUGIN_MANIFESTS.filter((m) => !extensionHost.getRecord(m.id));
  if (missing.length === 0) return;

  if (!bootPromise) {
    bootPromise = (async () => {
      for (const manifest of CORE_PLUGIN_MANIFESTS) {
        if (!extensionHost.getRecord(manifest.id)) {
          await extensionHost.registerPlugin(
            manifest,
            (app, m) => new CoreDomainPlugin(app, m),
            { autoActivate: true },
          );
        }
      }
    })().finally(() => {
      bootPromise = null;
    });
  }

  await bootPromise;
}
