/**
 * Domain SDK Sub-Registries (`commands`, `settings`, `editor`, `graph`, `metadata`, `events`).
 */

import { useSyncExternalStore } from 'react';
import type {
  SdkCommandDescriptor,
  SdkEventMap,
  SdkGraphLayoutSolverDescriptor,
  SdkMarkdownPostProcessor,
  SdkSettingSectionDescriptor,
  SdkSlashCommandDescriptor,
} from './types';

class NotifierChannel {
  private version = 0;
  private listeners = new Set<() => void>();

  notify = (): void => {
    this.version += 1;
    for (const listener of this.listeners) listener();
  };

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): number => this.version;
}

class CommandRegistryImpl extends NotifierChannel {
  private commands = new Map<string, SdkCommandDescriptor>();

  register(desc: SdkCommandDescriptor): () => void {
    this.commands.set(desc.id, desc);
    this.notify();
    return () => {
      this.commands.delete(desc.id);
      this.notify();
    };
  }

  async execute(commandId: string): Promise<boolean> {
    const cmd = this.commands.get(commandId);
    if (!cmd) return false;
    await cmd.callback();
    return true;
  }

  list(): Array<Omit<SdkCommandDescriptor, 'callback'>> {
    return Array.from(this.commands.values()).map(({ id, title, defaultHotkey }) => ({
      id,
      title,
      defaultHotkey,
    }));
  }
}

class ExtensionSettingsRegistryImpl extends NotifierChannel {
  private sections = new Map<string, SdkSettingSectionDescriptor>();

  register(section: SdkSettingSectionDescriptor): () => void {
    this.sections.set(section.id, section);
    this.notify();
    return () => {
      this.sections.delete(section.id);
      this.notify();
    };
  }

  getSections(): SdkSettingSectionDescriptor[] {
    return Array.from(this.sections.values());
  }

  getSectionsForSubSetting(subSettingId: string): SdkSettingSectionDescriptor[] {
    const normalizedTarget = subSettingId === 'workspace_config_json' ? 'vault_advanced' : subSettingId;
    return this.getSections().filter((s) => {
      const sectionTarget =
        !s.subSettingId || s.subSettingId === 'workspace_config_json' ? 'vault_advanced' : s.subSettingId;
      return sectionTarget === normalizedTarget;
    });
  }
}

class EditorExtensionRegistryImpl extends NotifierChannel {
  private slashCommands = new Map<string, SdkSlashCommandDescriptor>();
  private postProcessors = new Set<SdkMarkdownPostProcessor>();

  registerSlashCommand(desc: SdkSlashCommandDescriptor): () => void {
    this.slashCommands.set(desc.id, desc);
    this.notify();
    return () => {
      this.slashCommands.delete(desc.id);
      this.notify();
    };
  }

  registerPostProcessor(fn: SdkMarkdownPostProcessor): () => void {
    this.postProcessors.add(fn);
    this.notify();
    return () => {
      this.postProcessors.delete(fn);
      this.notify();
    };
  }

  listSlashCommands(): SdkSlashCommandDescriptor[] {
    return Array.from(this.slashCommands.values());
  }

  runPostProcessors(content: string, nodeId: string | null): string {
    let next = content;
    for (const fn of this.postProcessors) next = fn(next, { nodeId });
    return next;
  }
}

class GraphExtensionRegistryImpl extends NotifierChannel {
  private solvers = new Map<string, SdkGraphLayoutSolverDescriptor>();

  registerSolver(solver: SdkGraphLayoutSolverDescriptor): () => void {
    if (solver.continuousSimulation || !solver.deterministic) {
      throw new Error(
        `[SDK:Invariant#2] Only Free-Force may run continuous physics simulation; solver "${solver.id}" must set deterministic: true.`,
      );
    }
    this.solvers.set(solver.id, solver);
    this.notify();
    return () => {
      this.solvers.delete(solver.id);
      this.notify();
    };
  }

  listSolvers(): SdkGraphLayoutSolverDescriptor[] {
    return Array.from(this.solvers.values());
  }
}

class MetadataExtensionRegistryImpl extends NotifierChannel {
  private schemas = new Map<string, string[]>();

  registerSchema(id: string, requiredKeys: string[]): () => void {
    this.schemas.set(id, requiredKeys);
    this.notify();
    return () => {
      this.schemas.delete(id);
      this.notify();
    };
  }

  listSchemas(): Array<{ id: string; requiredKeys: string[] }> {
    return Array.from(this.schemas.entries()).map(([id, requiredKeys]) => ({ id, requiredKeys }));
  }
}

class SdkEventBusImpl {
  private handlers = new Map<keyof SdkEventMap, Set<(payload: never) => void>>();

  on<K extends keyof SdkEventMap>(event: K, handler: (payload: SdkEventMap[K]) => void): () => void {
    const bucket = this.handlers.get(event) ?? new Set();
    bucket.add(handler as (payload: never) => void);
    this.handlers.set(event, bucket);
    return () => bucket.delete(handler as (payload: never) => void);
  }

  emit<K extends keyof SdkEventMap>(event: K, payload: SdkEventMap[K]): void {
    const bucket = this.handlers.get(event);
    if (!bucket) return;
    for (const handler of bucket) handler(payload as never);
  }
}

export const commandRegistry = new CommandRegistryImpl();
export const extensionSettingsRegistry = new ExtensionSettingsRegistryImpl();
export const editorExtensionRegistry = new EditorExtensionRegistryImpl();
export const graphExtensionRegistry = new GraphExtensionRegistryImpl();
export const metadataExtensionRegistry = new MetadataExtensionRegistryImpl();
export const sdkEventBus = new SdkEventBusImpl();

export function useExtensionSettingsVersion(): number {
  return useSyncExternalStore(
    extensionSettingsRegistry.subscribe,
    extensionSettingsRegistry.getSnapshot,
    extensionSettingsRegistry.getSnapshot,
  );
}
