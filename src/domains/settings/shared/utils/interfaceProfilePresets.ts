/**
 * Pure Interface Profile preset helpers (`ADR-0030` · Scope A).
 * Maps `minimal | balanced | pro` to non-destructive chrome & editor toolbar presets.
 */

import type {
  AppearanceConfigBlock,
  InterfaceProfileId,
} from '@/domains/settings/shared/utils/sidraConfigV4.schema';

export type PresetInterfaceProfileId = Exclude<InterfaceProfileId, 'custom'>;

export const INTERFACE_PROFILE_IDS: readonly PresetInterfaceProfileId[] = [
  'minimal',
  'balanced',
  'pro',
] as const;

export function applyInterfaceProfilePresetToAppearance(
  appearance: AppearanceConfigBlock,
  profile: PresetInterfaceProfileId,
): AppearanceConfigBlock {
  const next = structuredClone(appearance);

  if (profile === 'minimal') {
    next.layout.density = 'spacious';
    next.chrome.desktop.topbar_mode = 'compact';
    next.chrome.desktop.ribbon_position = 'hidden';
    next.chrome.desktop.status_bar_position = 'hidden';
    next.chrome.desktop.tab_style = 'minimal';
    next.chrome.mobile.topbar_mode = 'compact';
    next.chrome.mobile.status_bar_position = 'hidden';
    next.editor.toolbar.show_toolbar = false;
    next.editor.toolbar.show_properties = true;
    next.editor.toolbar.show_word_count = false;
    return next;
  }

  if (profile === 'pro') {
    next.layout.density = 'compact';
    next.chrome.desktop.topbar_mode = 'full';
    next.chrome.desktop.ribbon_position = 'left';
    next.chrome.desktop.ribbon_hidden = [];
    next.chrome.desktop.status_bar_position = 'bottom';
    next.chrome.desktop.status_bar_hidden = [];
    next.chrome.desktop.tab_style = 'classic';
    next.chrome.mobile.topbar_mode = 'full';
    next.chrome.mobile.status_bar_position = 'bottom';
    next.editor.toolbar.show_toolbar = true;
    next.editor.toolbar.show_properties = true;
    next.editor.toolbar.show_word_count = true;
    return next;
  }

  // 'balanced'
  next.layout.density = 'comfortable';
  next.chrome.desktop.topbar_mode = 'full';
  next.chrome.desktop.ribbon_position = 'left';
  next.chrome.desktop.status_bar_position = 'bottom';
  next.chrome.desktop.tab_style = 'classic';
  next.chrome.mobile.topbar_mode = 'full';
  next.chrome.mobile.status_bar_position = 'bottom';
  next.editor.toolbar.show_toolbar = true;
  next.editor.toolbar.show_properties = true;
  next.editor.toolbar.show_word_count = true;
  return next;
}
