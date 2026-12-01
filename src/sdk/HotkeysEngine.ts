/**
 * Custom Hotkeys Engine — Global Keybinding Resolver, Conflict Detector & Scope A
 * Persistence (`UserPreferencesStore.hotkeys`, `@sidra/sdk`, `ADR-0026`).
 */

import { useSyncExternalStore } from 'react';
import { useUserPreferencesStore } from '@/domains/settings/shared/stores/useUserPreferencesStore';
import { commandRegistry } from './registries';

const MODIFIER_ORDER = ['Mod', 'Ctrl', 'Meta', 'Alt', 'Shift'] as const;

function canonicalModifier(part: string): string | null {
  switch (part.trim().toLowerCase()) {
    case 'mod':
      return 'Mod';
    case 'ctrl':
    case 'control':
      return 'Ctrl';
    case 'meta':
    case 'cmd':
    case 'command':
      return 'Meta';
    case 'alt':
    case 'option':
      return 'Alt';
    case 'shift':
      return 'Shift';
    default:
      return null;
  }
}

export function normalizeHotkeyCombo(combo: string): string {
  const parts = combo
    .split(/[-+]/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return '';

  const mods = new Set<string>();
  let keyPart = '';

  for (const raw of parts) {
    const mod = canonicalModifier(raw);
    if (mod) mods.add(mod);
    else keyPart = raw.length === 1 ? raw.toUpperCase() : raw[0].toUpperCase() + raw.slice(1);
  }

  if (!keyPart) return '';
  const orderedMods = MODIFIER_ORDER.filter((m) => mods.has(m));
  return [...orderedMods, keyPart].join('-');
}

export function keyboardEventToHotkey(event: KeyboardEvent): string {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(event.key)) return '';
  const parts: string[] = [];
  if (event.ctrlKey || event.metaKey) parts.push('Mod');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');
  const rawKey = event.key === ' ' ? 'Space' : event.key;
  parts.push(rawKey.length === 1 ? rawKey.toUpperCase() : rawKey);
  return normalizeHotkeyCombo(parts.join('-'));
}

function eventMatchesHotkey(event: KeyboardEvent, normalizedCombo: string): boolean {
  if (!normalizedCombo) return false;
  const parts = normalizedCombo.split('-');
  const key = parts[parts.length - 1];
  const mods = new Set(parts.slice(0, -1));

  const wantsMod = mods.has('Mod');
  const wantsCtrl = mods.has('Ctrl');
  const wantsMeta = mods.has('Meta');
  if (wantsMod) {
    if (!event.ctrlKey && !event.metaKey) return false;
  } else if (wantsCtrl !== event.ctrlKey || wantsMeta !== event.metaKey) {
    return false;
  }

  if (mods.has('Alt') !== event.altKey) return false;
  if (mods.has('Shift') !== event.shiftKey) return false;

  const eventKey = event.key === ' ' ? 'Space' : event.key;
  return eventKey.toLowerCase() === key.toLowerCase();
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export interface HotkeyBindingEntry {
  id: string;
  title: string;
  defaultHotkey: string;
  effectiveHotkey: string;
  isCustomized: boolean;
}

export class HotkeysEngine {
  private version = 0;
  private listeners = new Set<() => void>();

  private notify(): void {
    this.version += 1;
    for (const listener of this.listeners) listener();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): number => this.version;

  getEffectiveHotkey(commandId: string): string {
    const customMap = useUserPreferencesStore.getState().preferences.hotkeys;
    if (Object.prototype.hasOwnProperty.call(customMap, commandId)) {
      return normalizeHotkeyCombo(customMap[commandId] ?? '');
    }
    const cmd = commandRegistry.list().find((c) => c.id === commandId);
    return cmd?.defaultHotkey ? normalizeHotkeyCombo(cmd.defaultHotkey) : '';
  }

  listBindings(): HotkeyBindingEntry[] {
    const customMap = useUserPreferencesStore.getState().preferences.hotkeys;
    return commandRegistry.list().map((cmd) => {
      const def = cmd.defaultHotkey ? normalizeHotkeyCombo(cmd.defaultHotkey) : '';
      const hasOverride = Object.prototype.hasOwnProperty.call(customMap, cmd.id);
      const effectiveHotkey = hasOverride ? normalizeHotkeyCombo(customMap[cmd.id] ?? '') : def;
      return {
        id: cmd.id,
        title: cmd.title,
        defaultHotkey: def,
        effectiveHotkey,
        isCustomized: hasOverride && effectiveHotkey !== def,
      };
    });
  }

  detectConflicts(): Record<string, string[]> {
    const buckets = new Map<string, string[]>();
    for (const entry of this.listBindings()) {
      if (!entry.effectiveHotkey) continue;
      const list = buckets.get(entry.effectiveHotkey) ?? [];
      list.push(entry.id);
      buckets.set(entry.effectiveHotkey, list);
    }
    const conflicts: Record<string, string[]> = {};
    for (const [combo, ids] of buckets.entries()) {
      if (ids.length > 1) conflicts[combo] = ids;
    }
    return conflicts;
  }

  setHotkey(commandId: string, combo: string): boolean {
    const normalized = combo.trim() ? normalizeHotkeyCombo(combo) : '';
    useUserPreferencesStore.getState().setHotkey(commandId, normalized);
    this.notify();
    return true;
  }

  resetHotkey(commandId: string): boolean {
    useUserPreferencesStore.getState().resetHotkey(commandId);
    this.notify();
    return true;
  }

  resetAllHotkeys(): boolean {
    useUserPreferencesStore.getState().resetAllHotkeys();
    this.notify();
    return true;
  }

  handleKeyDown = (event: KeyboardEvent): boolean => {
    if (isEditableTarget(event.target) && !event.ctrlKey && !event.metaKey && !event.altKey) {
      return false;
    }
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(event.key)) return false;

    for (const entry of this.listBindings()) {
      if (entry.effectiveHotkey && eventMatchesHotkey(event, entry.effectiveHotkey)) {
        event.preventDefault();
        void commandRegistry.execute(entry.id);
        return true;
      }
    }
    return false;
  };

  attachWindowListener(): () => void {
    if (typeof window === 'undefined') return () => {};
    window.addEventListener('keydown', this.handleKeyDown);
    return () => window.removeEventListener('keydown', this.handleKeyDown);
  }
}

export const hotkeysEngine = new HotkeysEngine();

export function useHotkeysVersion(): number {
  return useSyncExternalStore(hotkeysEngine.subscribe, hotkeysEngine.getSnapshot, hotkeysEngine.getSnapshot);
}
