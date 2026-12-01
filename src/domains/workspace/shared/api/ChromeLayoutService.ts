/**
 * ChromeLayoutService — Pure Scope A mutators for `appearance.chrome.{desktop,mobile}`
 * in `UserPreferencesStore` (`ADR-0021`, `ADR-0026`). Never writes to `.sidra/config.json`.
 */

import { useUserPreferencesStore } from '@/domains/settings/shared/stores/useUserPreferencesStore';
import type { AppearanceConfigBlock } from '@/domains/settings/shared/utils/sidraConfigV4.schema';

export type TopBarMode = AppearanceConfigBlock['chrome']['desktop']['topbar_mode'];
export type RibbonPosition = AppearanceConfigBlock['chrome']['desktop']['ribbon_position'];
export type TabBarPosition = AppearanceConfigBlock['chrome']['desktop']['tab_bar_position'];
export type TabStyle = AppearanceConfigBlock['chrome']['desktop']['tab_style'];
export type StatusBarPosition = AppearanceConfigBlock['chrome']['desktop']['status_bar_position'];
export type ChromeTargetDevice = 'desktop' | 'mobile';

function swapItemInList(list: string[], id: string, direction: 'up' | 'down'): string[] {
  const next = [...list];
  const idx = next.indexOf(id);
  if (idx === -1) return next;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= next.length) return next;
  [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
  return next;
}

export class ChromeLayoutService {
  private updateChrome(
    mutator: (chrome: AppearanceConfigBlock['chrome']) => void,
    _vaultId?: string,
  ): boolean {
    useUserPreferencesStore.getState().updateChromeAndMarkCustom(mutator);
    return true;
  }

  setTopBarMode(mode: TopBarMode, target: ChromeTargetDevice = 'desktop', vaultId?: string): boolean {
    return this.updateChrome((chrome) => {
      chrome[target].topbar_mode = mode;
    }, vaultId);
  }

  setRibbonPosition(position: RibbonPosition, vaultId?: string): boolean {
    return this.updateChrome((chrome) => {
      chrome.desktop.ribbon_position = position;
    }, vaultId);
  }

  toggleRibbonItem(itemId: string, visible: boolean, vaultId?: string): boolean {
    return this.updateChrome((chrome) => {
      const hidden = new Set(chrome.desktop.ribbon_hidden);
      if (visible) hidden.delete(itemId);
      else hidden.add(itemId);
      chrome.desktop.ribbon_hidden = Array.from(hidden);
    }, vaultId);
  }

  reorderRibbonItem(itemId: string, direction: 'up' | 'down', vaultId?: string): boolean {
    return this.updateChrome((chrome) => {
      if (!chrome.desktop.ribbon_order.includes(itemId)) {
        chrome.desktop.ribbon_order = [...chrome.desktop.ribbon_order, itemId];
      }
      chrome.desktop.ribbon_order = swapItemInList(chrome.desktop.ribbon_order, itemId, direction);
    }, vaultId);
  }

  moveDockPanel(panelId: string, targetSide: 'left' | 'right', vaultId?: string): boolean {
    return this.updateChrome((chrome) => {
      const left = chrome.desktop.left_dock_panels.filter((id) => id !== panelId);
      const right = chrome.desktop.right_dock_panels.filter((id) => id !== panelId);
      if (targetSide === 'left') left.push(panelId);
      else right.push(panelId);
      chrome.desktop.left_dock_panels = left;
      chrome.desktop.right_dock_panels = right;
    }, vaultId);
  }

  reorderDockPanel(
    side: 'left' | 'right',
    panelId: string,
    direction: 'up' | 'down',
    vaultId?: string,
  ): boolean {
    return this.updateChrome((chrome) => {
      if (side === 'left') {
        chrome.desktop.left_dock_panels = swapItemInList(chrome.desktop.left_dock_panels, panelId, direction);
      } else {
        chrome.desktop.right_dock_panels = swapItemInList(chrome.desktop.right_dock_panels, panelId, direction);
      }
    }, vaultId);
  }

  setTabBarPosition(
    position: TabBarPosition,
    target: ChromeTargetDevice = 'desktop',
    vaultId?: string,
  ): boolean {
    return this.updateChrome((chrome) => {
      chrome[target].tab_bar_position = position;
    }, vaultId);
  }

  setTabStyle(style: TabStyle, vaultId?: string): boolean {
    return this.updateChrome((chrome) => {
      chrome.desktop.tab_style = style;
    }, vaultId);
  }

  setStatusBarPosition(
    position: StatusBarPosition,
    target: ChromeTargetDevice = 'desktop',
    vaultId?: string,
  ): boolean {
    return this.updateChrome((chrome) => {
      chrome[target].status_bar_position = position;
    }, vaultId);
  }

  toggleStatusBarWidget(widgetId: string, visible: boolean, vaultId?: string): boolean {
    return this.updateChrome((chrome) => {
      const hidden = new Set(chrome.desktop.status_bar_hidden);
      if (visible) hidden.delete(widgetId);
      else hidden.add(widgetId);
      chrome.desktop.status_bar_hidden = Array.from(hidden);
    }, vaultId);
  }

  reorderStatusBarWidget(widgetId: string, direction: 'up' | 'down', vaultId?: string): boolean {
    return this.updateChrome((chrome) => {
      if (!chrome.desktop.status_bar_order.includes(widgetId)) {
        chrome.desktop.status_bar_order = [...chrome.desktop.status_bar_order, widgetId];
      }
      chrome.desktop.status_bar_order = swapItemInList(chrome.desktop.status_bar_order, widgetId, direction);
    }, vaultId);
  }
}

export const chromeLayoutService = new ChromeLayoutService();
