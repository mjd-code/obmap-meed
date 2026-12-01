import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { SettingsHub } from '@/domains/settings/components/SettingsHub';
import { WorkspaceSettingsNav } from '@/domains/workspace/components/WorkspaceSettingsNav';
import {
  SETTINGS_CATALOG,
  SETTINGS_CATEGORIES,
  isSettingsSubId,
} from '@/domains/settings/shared/utils/settingsCatalog';
import { useThemeStore } from '@/domains/settings/shared/stores/useThemeStore';

describe('UI-STEP-02: Single-Sidebar SettingsHub + Right Sidebar Navigation & Appearance Section', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  beforeEach(() => {
    useThemeStore.getState().resetTheme();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('registers personal_appearance and vault_canvas_views in SETTINGS_CATALOG across Setup/Personal/Vault', () => {
    expect(SETTINGS_CATEGORIES.map((c) => [c.id, c.count])).toEqual([
      ['setup', 1],
      ['personal', 8],
      ['vault', 7],
    ]);
    const ids = SETTINGS_CATALOG.map((s) => s.id);
    expect(ids).toContain('personal_appearance');
    expect(ids).toContain('vault_canvas_views');
    expect(isSettingsSubId('personal_appearance')).toBe(true);
    expect(isSettingsSubId('vault_canvas_views')).toBe(true);
  });

  it('renders SettingsHub without an internal duplicate sidebar, 6 preset cards, WCAG preview, and wires WorkspaceSettingsNav clicks cleanly', async () => {
    const onSelectCatalogItem = vi.fn();

    await act(async () => {
      root.render(
        <div className="flex h-[600px]">
          <div className="flex-1">
            <SettingsHub active="personal_appearance" />
          </div>
          <WorkspaceSettingsNav
            settingsSearch=""
            onSettingsSearchChange={vi.fn()}
            catalogSelection={{
              categoryId: 'personal',
              subSettingId: 'personal_appearance',
              sectionId: 'global-theme-app',
            }}
            onSelectCatalogItem={onSelectCatalogItem}
          />
        </div>,
      );
    });

    const innerAside = container.querySelector('aside[aria-label="Settings categories"]');
    expect(innerAside).toBeNull();

    const nav = container.querySelector('nav[aria-label="Settings navigation"]');
    expect(nav).not.toBeNull();
    expect(nav?.textContent).toContain('Appearance & Language');
    expect(nav?.textContent).toContain('Canvas & Explorer Views');

    const presetButtons = container.querySelectorAll('button[data-preset-id]');
    expect(presetButtons.length).toBe(6);

    const previewAside = container.querySelector('aside[aria-label="Live appearance preview"]');
    expect(previewAside).not.toBeNull();
    expect(previewAside?.textContent).toMatch(/WCAG (AA|AAA)/);

    const daylightBtn = container.querySelector<HTMLButtonElement>(
      'button[data-preset-id="daylight-paper"]',
    );
    expect(daylightBtn).not.toBeNull();
    await act(async () => {
      daylightBtn!.click();
    });

    expect(useThemeStore.getState().appearance.presetId).toBe('daylight-paper');
    expect(document.documentElement.getAttribute('data-theme')).toBe('daylight-paper');

    const canvasNavBtn = nav?.querySelector<HTMLButtonElement>('button[data-nav-sub-id="vault_canvas_views"]');
    expect(canvasNavBtn).not.toBeNull();
    await act(async () => {
      canvasNavBtn!.click();
    });
    expect(onSelectCatalogItem).toHaveBeenCalledWith(
      expect.objectContaining({
        categoryId: 'vault',
        subSettingId: 'vault_canvas_views',
      }),
    );
  });
});
