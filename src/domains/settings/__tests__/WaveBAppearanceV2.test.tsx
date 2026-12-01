import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from '@/global/api/supabaseClient';
import { SettingsHub } from '@/domains/settings/components/SettingsHub';
import {
  CORE_OFFLINE_FONTS,
  fontEngine,
  validateFontBinary,
} from '@/domains/settings/shared/api/FontEngine';
import {
  evaluateThemeContrastMatrix,
  themeStudioService,
} from '@/domains/settings/shared/api/ThemeStudioService';
import { unifiedConfigEngine } from '@/domains/settings/shared/api/UnifiedConfigEngine';
import { useThemeStore } from '@/domains/settings/shared/stores/useThemeStore';
import {
  reorderVaultCssSnippetPriority,
  saveVaultCssSnippetFile,
  toggleVaultCssSnippetFile,
  tokenizeAndSanitizeCss,
} from '@/domains/settings/shared/utils/cssTokenizerSanitizer';
import { searchSettingsCatalog } from '@/domains/settings/shared/utils/settingsCatalog';
import { THEME_PRESET_LIST } from '@/domains/settings/shared/utils/themePresets';
import { sidraAssetsDB } from '@/domains/vault/shared/api/SidraAssetsDB';
import { resolveSemanticCanvasTokens } from '@/domains/graph/shared/utils/theme';
import { SIDRA_STORAGE_KEYS } from '@/global/utils/storageKeyMigrator';

describe('Wave B (ADR-0020): Appearance Engine v2 — --sidra-* Tokens, FontEngine, Theme Studio & CSS Tokenizer', () => {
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
    Element.prototype.scrollIntoView = vi.fn();
  });

  beforeEach(async () => {
    localStorage.clear();
    await sidraAssetsDB.clearAll();
    unifiedConfigEngine.resetForTesting();
    useThemeStore.getState().resetTheme();
    document.getElementById(SIDRA_STORAGE_KEYS.SCOPED_CSS_STYLE_ID)?.remove();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('AC-1 & AC-3: projects 3-tier --sidra-* tokens, validates WCAG Contrast Matrix on all 6 presets & runs 1-Click Auto-Fix', async () => {
    const store = useThemeStore.getState();
    store.updateTypography({
      uiFont: 'Inter',
      proseFont: 'Newsreader',
      headingFont: 'Plus Jakarta Sans',
      monoFont: 'JetBrains Mono',
      graphFont: 'OpenDyslexic',
    });

    const docStyle = document.documentElement.style;
    expect(docStyle.getPropertyValue('--sidra-bg-canvas')).toBeTruthy();
    expect(docStyle.getPropertyValue('--sidra-chrome-topbar-bg')).toBeTruthy();
    expect(docStyle.getPropertyValue('--sidra-chrome-ribbon-bg')).toBeTruthy();
    expect(docStyle.getPropertyValue('--sidra-chrome-statusbar-bg')).toBeTruthy();
    expect(docStyle.getPropertyValue('--sidra-font-heading')).toContain('Plus Jakarta Sans');
    expect(docStyle.getPropertyValue('--sidra-font-graph')).toContain('OpenDyslexic');

    const canvasTokens = resolveSemanticCanvasTokens();
    expect(canvasTokens.bgCanvas).toBeTruthy();
    expect(canvasTokens.surface).toBeTruthy();
    expect(canvasTokens.edgeDefault).toBeTruthy();

    for (const preset of THEME_PRESET_LIST) {
      const matrix = evaluateThemeContrastMatrix(preset.colors, preset.isHighContrast ? 7.0 : 4.5);
      expect(matrix.passesAllAA).toBe(true);
      if (preset.isHighContrast) {
        expect(matrix.passesAllAAA).toBe(true);
      }
    }

    // Degrade foreground contrast intentionally, then verify 1-Click Auto-Fix repairs it
    store.updateColor('foreground', '240 15% 12%');
    const fixResult = await themeStudioService.autoFixContrast({ targetRatio: 4.5 });
    expect(fixResult.before.passesAllAA).toBe(false);
    expect(fixResult.after.passesAllAA).toBe(true);
    expect(fixResult.after.minRatio).toBeGreaterThanOrEqual(4.5);
  });

  it('AC-2: tokenizer supports @media/@container/@supports/@keyframes, scopes selectors & merges multi-snippets', async () => {
    const raw = `
      @import url("https://evil.invalid/bad.css");
      :root { --sidra-custom-gap: 10px; }
      .card { background-image: url(https://evil.invalid/bg.png); color: hsl(var(--foreground)); }
      @media (min-width: 768px) {
        .editor-pane { max-width: 70ch; }
      }
      @container (min-width: 400px) {
        .badge { padding-inline: 8px; }
      }
      @supports (display: grid) {
        .grid-host { display: grid; }
      }
      @keyframes pulseSoft {
        from { opacity: 0.7; }
        to { opacity: 1; }
      }
      .danger { width: expression(alert(1)); behavior: url(evil.htc); }
    `;

    const res = tokenizeAndSanitizeCss(raw);
    expect(res.rejectedRules.length).toBeGreaterThanOrEqual(3);
    expect(res.sanitizedCss).not.toContain('@import');
    expect(res.sanitizedCss).not.toContain('url(');
    expect(res.sanitizedCss).not.toContain('expression(');
    expect(res.sanitizedCss).toContain('.sidra-themed-root { --sidra-custom-gap: 10px; }');
    expect(res.sanitizedCss).toContain('.sidra-themed-root .card { color: hsl(var(--foreground)); }');
    expect(res.sanitizedCss).toContain('@media (min-width: 768px)');
    expect(res.sanitizedCss).toContain('.sidra-themed-root .editor-pane');
    expect(res.sanitizedCss).toContain('@container (min-width: 400px)');
    expect(res.sanitizedCss).toContain('@supports (display: grid)');
    expect(res.sanitizedCss).toContain('@keyframes pulseSoft');

    const vaultId = unifiedConfigEngine.getActiveVaultId();
    await saveVaultCssSnippetFile(vaultId, 'spacing-first', '.first-rule { padding: 4px; }', true, 0);
    await saveVaultCssSnippetFile(vaultId, 'typography-second', '.second-rule { letter-spacing: 0.03em; }', true, 1);

    let styleEl = document.getElementById(SIDRA_STORAGE_KEYS.SCOPED_CSS_STYLE_ID);
    expect(styleEl?.textContent).toContain('.first-rule');
    expect(styleEl?.textContent).toContain('.second-rule');

    await toggleVaultCssSnippetFile(vaultId, 'spacing-first', false);
    styleEl = document.getElementById(SIDRA_STORAGE_KEYS.SCOPED_CSS_STYLE_ID);
    expect(styleEl?.textContent).not.toContain('.first-rule');
    expect(styleEl?.textContent).toContain('.second-rule');

    await reorderVaultCssSnippetPriority(vaultId, 'typography-second', 'up');
    const orderedIds = unifiedConfigEngine.getActiveConfig().appearance.snippets.files.map((f) => f.id);
    expect(orderedIds[0]).toBe('typography-second');
  });

  it('AC-4 & AC-5: validates binary font magic bytes, imports SHA-256 font to .sidra/fonts/, fires invalidation & signed URL', async () => {
    expect(CORE_OFFLINE_FONTS).toHaveLength(7);
    expect(CORE_OFFLINE_FONTS.some((f) => f.family === 'OpenDyslexic' && f.assetUrl === '/fonts/opendyslexic-regular.woff2')).toBe(true);

    const woff2Bytes = new Uint8Array([0x77, 0x4f, 0x46, 0x32, 0x00, 0x01, 0x02, 0x03]);
    const ttfBytes = new Uint8Array([0x00, 0x01, 0x00, 0x00, 0x00, 0x0f]);
    const otfBytes = new Uint8Array([0x4f, 0x54, 0x54, 0x4f, 0x00, 0x0c]);
    const badBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]); // PE EXE header rejected
    const hugeBytes = new Uint8Array(5 * 1024 * 1024 + 10);
    hugeBytes.set([0x77, 0x4f, 0x46, 0x32], 0);

    expect(validateFontBinary(woff2Bytes)).toMatchObject({ valid: true, format: 'woff2' });
    expect(validateFontBinary(ttfBytes)).toMatchObject({ valid: true, format: 'ttf' });
    expect(validateFontBinary(otfBytes)).toMatchObject({ valid: true, format: 'otf' });
    expect(validateFontBinary(badBytes).valid).toBe(false);
    expect(validateFontBinary(hugeBytes).valid).toBe(false);

    const cm6MeasureSpy = vi.fn();
    const canvasRefreshSpy = vi.fn();
    const unsub = fontEngine.onTypographyInvalidated(() => {
      cm6MeasureSpy();
      canvasRefreshSpy();
    });

    const vaultId = unifiedConfigEngine.getActiveVaultId();
    const imported = await fontEngine.importLocalFont({
      vaultId,
      fileName: 'ScholarSans.woff2',
      family: 'Scholar Sans',
      data: woff2Bytes,
    });

    expect(imported.ok).toBe(true);
    expect(imported.record?.file_path).toMatch(/^\.sidra\/fonts\/[a-f0-9]{16}-scholar-sans\.woff2$/);
    expect(cm6MeasureSpy).toHaveBeenCalledTimes(1);
    expect(canvasRefreshSpy).toHaveBeenCalledTimes(1);

    const storedRecord = await sidraAssetsDB.readEntry(vaultId, imported.record!.file_path);
    expect(storedRecord?.kind).toBe('binary');
    expect(Array.from(storedRecord?.bytes ?? [])).toEqual(Array.from(woff2Bytes));

    const signedMock = vi.fn().mockResolvedValue({
      data: { signedUrl: 'https://storage.local/signed-token' },
      error: null,
    });
    vi.spyOn(supabase.storage, 'from').mockReturnValue({
      createSignedUrl: signedMock,
    } as never);

    const signed = await fontEngine.createPrivateFontSignedUrl(
      'user-uuid-123',
      vaultId,
      imported.record!,
    );
    expect(supabase.storage.from).toHaveBeenCalledWith('vault-media');
    expect(signed.objectPath).toMatch(/^user-uuid-123\/local-default\/fonts\//);
    expect(signed.signedUrl).toBe('https://storage.local/signed-token');
    unsub();
  });

  it('AC-6 & SettingsHub AC-5: Custom Preset CRUD, .sidra-theme.json portability, Colorblind Preview & #symbol navigation', async () => {
    const vaultId = unifiedConfigEngine.getActiveVaultId();
    const created = await themeStudioService.createCustomThemePreset(
      { label: 'Emerald Research', mode: 'dark', basePresetId: 'sidra-midnight' },
      vaultId,
    );
    expect(document.documentElement.getAttribute('data-theme')).toBe(created.id);

    const themeFile = await sidraAssetsDB.readEntry(vaultId, `.sidra/themes/${created.id}/theme.json`);
    expect(themeFile?.text).toContain('Emerald Research');

    await themeStudioService.updateLiveTokenOverride('--sidra-chrome-topbar-bg', '220 20% 10%', vaultId);
    expect(document.documentElement.style.getPropertyValue('--sidra-chrome-topbar-bg')).toBe('hsl(220 20% 10%)');

    const exportedJson = themeStudioService.exportSidraThemeJson(created.id);
    expect(exportedJson).toContain('"schema": "sidra-theme-v1"');

    await themeStudioService.deleteCustomThemePreset(created.id, vaultId);
    expect(document.documentElement.getAttribute('data-theme')).toBe('sidra-midnight');

    const reimported = await themeStudioService.importSidraThemeJson(exportedJson, vaultId);
    expect(reimported.ok).toBe(true);
    expect(document.documentElement.getAttribute('data-theme')).toBe(created.id);

    expect(searchSettingsCatalog('#theme-studio')[0]?.matchedSection?.id).toBe('theme-studio');
    expect(searchSettingsCatalog('#font-manager')[0]?.matchedSection?.id).toBe('font-manager');
    expect(searchSettingsCatalog('#css-snippets')[0]?.matchedSection?.id).toBe('css-snippets');

    await act(async () => {
      root.render(
        <MemoryRouter>
          <SettingsHub mode="workspace_tab" active="workspace_appearance" />
        </MemoryRouter>,
      );
    });

    expect(container.querySelector('#theme-studio')).not.toBeNull();
    expect(container.querySelector('#font-manager')).not.toBeNull();
    expect(container.querySelector('#css-snippets')).not.toBeNull();
    expect(container.querySelectorAll('button[data-preset-id]')).toHaveLength(6);

    const uiFontSelect = container.querySelector<HTMLSelectElement>('#ui-font');
    expect(Array.from(uiFontSelect?.options ?? []).some((o) => o.value === 'OpenDyslexic')).toBe(true);

    const cbBtn = container.querySelector<HTMLButtonElement>('button[data-colorblind-mode="protanopia"]');
    expect(cbBtn).not.toBeNull();
    await act(async () => {
      cbBtn!.click();
    });
    expect(document.documentElement.getAttribute('data-colorblind-preview')).toBe('protanopia');
  });
});
