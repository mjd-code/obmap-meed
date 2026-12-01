/**
 * ExtensionHost — Lifecycle Orchestrator, Safe Mode, Crash Quarantine, Auto-Disposal,
 * Tier 0 Declarative Loader, Local Dev Sideload, and Core Absorption (`@sidra/sdk` v1, ADR-0022).
 */

import { useSyncExternalStore } from 'react';
import { unifiedConfigEngine } from '@/domains/settings/shared/api/UnifiedConfigEngine';
import { useUserPreferencesStore } from '@/domains/settings/shared/stores/useUserPreferencesStore';
import { saveVaultCssSnippetFile } from '@/domains/settings/shared/utils/cssTokenizerSanitizer';
import { createScopedAppFacade, sdkEventBus } from './facades';
import { SidraPlugin } from './lifecycle';
import { checkCoreAbsorptionEligibility, validateExtensionManifest, type ExtensionManifest } from './manifest.schema';
import type { SidraAppFacade } from './types';

export type ExtensionRuntimeStatus = 'active' | 'disabled' | 'quarantined' | 'safe-mode-suspended' | 'error';
export type ExtensionPluginFactory = (
  app: SidraAppFacade,
  manifest: ExtensionManifest,
) => SidraPlugin | void | Promise<SidraPlugin | void>;

export interface ExtensionPluginRecord {
  manifest: ExtensionManifest;
  status: ExtensionRuntimeStatus;
  crashCount: number;
  lastError: string | null;
  isSideloaded: boolean;
  activeVaultId: string | null;
}

export interface ExtensionHostSnapshot {
  safeMode: boolean;
  plugins: ExtensionPluginRecord[];
}

interface InternalEntry {
  manifest: ExtensionManifest;
  factory: ExtensionPluginFactory;
  instance: SidraPlugin | null;
  status: ExtensionRuntimeStatus;
  crashCount: number;
  lastError: string | null;
  disposers: Array<() => void>;
  isSideloaded: boolean;
  activeVaultId: string | null;
}

const toRecord = (e: InternalEntry): ExtensionPluginRecord => ({
  manifest: e.manifest,
  status: e.status,
  crashCount: e.crashCount,
  lastError: e.lastError,
  isSideloaded: e.isSideloaded,
  activeVaultId: e.activeVaultId,
});

export class ExtensionHost {
  private entries = new Map<string, InternalEntry>();
  private listeners = new Set<() => void>();
  private snapshotCache: ExtensionHostSnapshot = { safeMode: false, plugins: [] };

  private notify(): void {
    this.snapshotCache = {
      safeMode: useUserPreferencesStore.getState().preferences.safe_mode,
      plugins: Array.from(this.entries.values(), toRecord),
    };
    for (const listener of this.listeners) listener();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): ExtensionHostSnapshot => this.snapshotCache;
  isSafeMode = (): boolean => useUserPreferencesStore.getState().preferences.safe_mode;

  getRecord(pluginId: string): ExtensionPluginRecord | null {
    const e = this.entries.get(pluginId);
    return e ? toRecord(e) : null;
  }

  isPluginActive(pluginId: string): boolean {
    return this.entries.get(pluginId)?.status === 'active';
  }

  private updateEnabledConfig(pluginId: string, enabled: boolean): void {
    const vaultId = unifiedConfigEngine.getActiveVaultId();
    const manifest = structuredClone(unifiedConfigEngine.getActiveManifest());
    const set = new Set(manifest.recommended_extensions);
    if (enabled) set.add(pluginId);
    else set.delete(pluginId);
    manifest.recommended_extensions = Array.from(set);
    unifiedConfigEngine.commitVaultManifestSync(vaultId, manifest);
  }

  private disposeEntry(entry: InternalEntry): void {
    try { entry.instance?.unload(); } catch (err) { console.warn(`[ExtensionHost] Unload error "${entry.manifest.id}":`, err); }
    entry.instance = null;
    while (entry.disposers.length > 0) {
      try { entry.disposers.pop()?.(); } catch (err) { console.warn(`[ExtensionHost] Cleanup error "${entry.manifest.id}":`, err); }
    }
    entry.activeVaultId = null;
  }

  async registerPlugin(
    manifestInput: unknown,
    factory: ExtensionPluginFactory,
    options?: { autoActivate?: boolean; isSideloaded?: boolean },
  ): Promise<ExtensionPluginRecord> {
    const validation = validateExtensionManifest(manifestInput);
    if (validation.valid === false) throw new Error(`[SDK:ManifestInvalid] ${validation.errors.join('; ')}`);
    const { manifest } = validation;
    const prev = this.entries.get(manifest.id);
    if (prev) this.disposeEntry(prev);

    const isCore = manifest.trustTier === 'core';
    this.entries.set(manifest.id, {
      manifest, factory, instance: null, status: 'disabled', crashCount: 0, lastError: null, disposers: [],
      isSideloaded: Boolean(options?.isSideloaded), activeVaultId: null,
    });

    const manifestCfg = unifiedConfigEngine.getActiveManifest();
    const shouldEnable =
      isCore ||
      options?.autoActivate !== false ||
      manifestCfg.recommended_extensions.includes(manifest.id);
    if (shouldEnable && !isCore && !manifestCfg.recommended_extensions.includes(manifest.id)) {
      this.updateEnabledConfig(manifest.id, true);
    }
    if (shouldEnable) await this.activatePlugin(manifest.id);
    else this.notify();
    return this.getRecord(manifest.id)!;
  }

  async sideloadLocalPlugin(manifestInput: unknown, factory: ExtensionPluginFactory): Promise<ExtensionPluginRecord> {
    return this.registerPlugin(manifestInput, factory, { autoActivate: true, isSideloaded: true });
  }

  async activatePlugin(pluginId: string): Promise<boolean> {
    const entry = this.entries.get(pluginId);
    if (!entry || entry.status === 'quarantined') return false;

    if (this.isSafeMode() && entry.manifest.trustTier !== 'core') {
      this.disposeEntry(entry);
      entry.status = 'safe-mode-suspended';
      this.notify();
      return false;
    }

    this.disposeEntry(entry);
    const facade = createScopedAppFacade(entry.manifest, (fn) => entry.disposers.push(fn));
    try {
      const instance = await entry.factory(facade, entry.manifest);
      if (instance instanceof SidraPlugin) {
        entry.instance = instance;
        instance.load();
      }
      entry.status = 'active';
      entry.lastError = null;
      entry.activeVaultId = unifiedConfigEngine.getActiveVaultId();
      this.notify();
      return true;
    } catch (err) {
      this.disposeEntry(entry);
      entry.crashCount += 1;
      entry.lastError = err instanceof Error ? err.message : String(err);
      entry.status = 'quarantined';
      this.notify();
      return false;
    }
  }

  deactivatePlugin(pluginId: string, nextStatus: ExtensionRuntimeStatus = 'disabled'): void {
    const entry = this.entries.get(pluginId);
    if (!entry) return;
    this.disposeEntry(entry);
    entry.status = nextStatus;
    this.notify();
  }

  async enablePlugin(pluginId: string): Promise<boolean> {
    const entry = this.entries.get(pluginId);
    if (!entry) return false;
    if (entry.manifest.trustTier !== 'core') this.updateEnabledConfig(pluginId, true);
    return entry.status === 'quarantined' ? false : this.activatePlugin(pluginId);
  }

  disablePlugin(pluginId: string): void {
    const entry = this.entries.get(pluginId);
    if (!entry || entry.manifest.trustTier === 'core') return;
    this.updateEnabledConfig(pluginId, false);
    this.deactivatePlugin(pluginId, 'disabled');
  }

  unregisterPlugin(pluginId: string): boolean {
    const entry = this.entries.get(pluginId);
    if (!entry) return false;
    this.disposeEntry(entry);
    this.entries.delete(pluginId);
    this.notify();
    return true;
  }

  async clearQuarantine(pluginId: string): Promise<boolean> {
    const entry = this.entries.get(pluginId);
    if (!entry) return false;
    entry.crashCount = 0;
    entry.lastError = null;
    entry.status = 'disabled';
    return this.activatePlugin(pluginId);
  }

  async setSafeMode(enabled: boolean): Promise<void> {
    useUserPreferencesStore.getState().setSafeMode(enabled);

    for (const entry of this.entries.values()) {
      if (entry.manifest.trustTier === 'core') continue;
      if (enabled && entry.status === 'active') {
        this.disposeEntry(entry);
        entry.status = 'safe-mode-suspended';
      } else if (!enabled && entry.status === 'safe-mode-suspended') {
        await this.activatePlugin(entry.manifest.id);
      }
    }
    this.notify();
  }

  async notifyVaultSwitched(vaultId: string): Promise<void> {
    const manifestCfg = unifiedConfigEngine.getActiveManifest();
    sdkEventBus.emit('vault:switch', { vaultId, name: manifestCfg.meta.name });
    const ids: string[] = [];
    for (const entry of this.entries.values()) {
      const active =
        entry.status === 'active' ||
        entry.status === 'safe-mode-suspended' ||
        entry.manifest.trustTier === 'core' ||
        manifestCfg.recommended_extensions.includes(entry.manifest.id);
      if (entry.status === 'active') {
        this.disposeEntry(entry);
        entry.status = 'disabled';
      }
      if (active && entry.status !== 'quarantined') ids.push(entry.manifest.id);
    }
    for (const id of ids) await this.activatePlugin(id);
    this.notify();
  }

  async loadDeclarativePackage(
    manifestInput: unknown,
    payload: { snippet?: { name: string; css: string } },
  ): Promise<ExtensionPluginRecord> {
    return this.registerPlugin(manifestInput, async (app) => {
      if (payload.snippet) {
        const vaultId = unifiedConfigEngine.getActiveVaultId();
        await saveVaultCssSnippetFile(vaultId, payload.snippet.name, payload.snippet.css);
        app.events.emit('layout:change', { reason: `declarative-snippet:${payload.snippet.name}` });
      }
    });
  }

  promoteToCoreAdopted(
    pluginId: string,
    attributionPatch?: Partial<NonNullable<ExtensionManifest['attribution']>>,
  ): { ok: boolean; reasons: string[] } {
    const entry = this.entries.get(pluginId);
    if (!entry) return { ok: false, reasons: [`Unknown plugin "${pluginId}".`] };
    const merged: ExtensionManifest = {
      ...entry.manifest,
      attribution: {
        ...(entry.manifest.attribution ?? {}),
        ...(attributionPatch ?? {}),
        adoptedFrom: attributionPatch?.adoptedFrom ?? entry.manifest.attribution?.adoptedFrom ?? pluginId,
        adoptedAt: attributionPatch?.adoptedAt ?? new Date().toISOString(),
      },
    };
    const check = checkCoreAbsorptionEligibility(merged);
    if (!check.eligible) return { ok: false, reasons: check.reasons };
    entry.manifest = { ...merged, trustTier: 'core' };
    this.notify();
    return { ok: true, reasons: [] };
  }

  resetForTesting(includeCore = false): void {
    for (const [id, entry] of Array.from(this.entries.entries())) {
      if (includeCore || entry.manifest.trustTier !== 'core') {
        this.disposeEntry(entry);
        this.entries.delete(id);
      }
    }
    this.notify();
  }
}

export const extensionHost = new ExtensionHost();

export function useExtensionHostSnapshot(): ExtensionHostSnapshot {
  return useSyncExternalStore(extensionHost.subscribe, extensionHost.getSnapshot, extensionHost.getSnapshot);
}
