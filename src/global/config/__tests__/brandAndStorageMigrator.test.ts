import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  DEFAULT_BRAND_MANIFEST,
  getBrandConfig,
  resolveEnvBrandManifest,
  setRuntimeBrandOverride,
} from '@/global/config/brand.config';
import {
  SIDRA_STORAGE_KEYS,
  createMigratingStateStorage,
  readMigratedLocalStorageItem,
} from '@/global/utils/storageKeyMigrator';
import { configExportFileName } from '@/domains/settings/shared/api/VaultConfigFile';
import {
  applyThemeToDOM,
  defaultTheme,
  sanitizeScopedCssSnippet,
} from '@/domains/settings/shared/stores/useThemeStore';
import { resolveSemanticCanvasTokens } from '@/domains/graph/shared/utils/theme';
import { resolveSkeletonPreset } from '@/domains/graph/shared/utils/cascadingStyleResolver';
import {
  buildUpdatedBrandConfigSource,
  isProtectedRebrandPath,
} from '../../../../scripts/rebrand';

describe('BRAND-STEP-01 (ADR-0013): Dynamic Branding, Sidra Storage Keys & Auto-Rebrand CLI', () => {
  beforeEach(() => {
    localStorage.clear();
    setRuntimeBrandOverride(null);
    document.documentElement.classList.remove(SIDRA_STORAGE_KEYS.CSS_THEMED_ROOT_CLASS);
  });

  afterEach(() => {
    setRuntimeBrandOverride(null);
    localStorage.clear();
  });

  it('defaults to Sidra brand manifest and updates dynamically at runtime and via env', () => {
    expect(DEFAULT_BRAND_MANIFEST.name).toBe('Sidra');
    expect(DEFAULT_BRAND_MANIFEST.slug).toBe('sidra');
    expect(DEFAULT_BRAND_MANIFEST.vaultConfigDir).toBe('.sidra');
    expect(DEFAULT_BRAND_MANIFEST.sdkPackageName).toBe('@sidra/sdk');
    expect(DEFAULT_BRAND_MANIFEST.inviteCodePrefix).toBe('SIDRA');
    expect(getBrandConfig().name).toBe('Sidra');
    expect(configExportFileName()).toMatch(/^sidra-config-\d{4}-\d{2}-\d{2}\.json$/);

    const envManifest = resolveEnvBrandManifest({
      VITE_BRAND_NAME: 'Noema',
      VITE_BRAND_DOMAIN: 'noema.so',
    });
    expect(envManifest.name).toBe('Noema');
    expect(envManifest.slug).toBe('noema');
    expect(envManifest.sdkPackageName).toBe('@noema/sdk');
    expect(envManifest.canonicalOrigin).toBe('https://noema.so');

    setRuntimeBrandOverride({
      name: 'Karta',
      slug: 'karta',
      inviteCodePrefix: 'KARTA',
    });
    expect(getBrandConfig().name).toBe('Karta');
    expect(getBrandConfig().inviteCodePrefix).toBe('KARTA');
    expect(document.title).toContain('Karta');
    expect(configExportFileName()).toMatch(/^karta-config-\d{4}-\d{2}-\d{2}\.json$/);
    expect(resolveSkeletonPreset('sidra-midnight').label).toBe('Karta Midnight');

    setRuntimeBrandOverride(null);
    expect(getBrandConfig().name).toBe('Sidra');
    expect(resolveSkeletonPreset('sidra-midnight').label).toBe('Sidra Midnight');
  });

  it('persists canonical Sidra localStorage keys cleanly without legacy key shims', () => {
    expect(SIDRA_STORAGE_KEYS.IDB_CONFIG_DB).toBe('SidraConfigDB');
    expect(SIDRA_STORAGE_KEYS.CSS_THEMED_ROOT_CLASS).toBe('sidra-themed-root');

    localStorage.setItem('custom-fallback-key', 'vault-sidra-42');
    const restored = readMigratedLocalStorageItem(
      SIDRA_STORAGE_KEYS.LS_ACTIVE_VAULT_ID,
      'custom-fallback-key',
    );

    expect(restored).toBe('vault-sidra-42');
    expect(localStorage.getItem(SIDRA_STORAGE_KEYS.LS_ACTIVE_VAULT_ID)).toBe('vault-sidra-42');

    const zustandStorage = createMigratingStateStorage(SIDRA_STORAGE_KEYS.LS_VAULT_SCHEMA);
    const payload = JSON.stringify({ state: { schema: { strict: true } }, version: 0 });
    zustandStorage.setItem(SIDRA_STORAGE_KEYS.LS_VAULT_SCHEMA, payload);
    const persisted = zustandStorage.getItem(SIDRA_STORAGE_KEYS.LS_VAULT_SCHEMA);
    expect(persisted).toContain('strict');
    expect(localStorage.getItem(SIDRA_STORAGE_KEYS.LS_VAULT_SCHEMA)).toBe(payload);
  });

  it('applies .sidra-themed-root CSS scope and --sidra-* semantic tokens', () => {
    applyThemeToDOM(defaultTheme);
    const root = document.documentElement;
    expect(root.classList.contains(SIDRA_STORAGE_KEYS.CSS_THEMED_ROOT_CLASS)).toBe(true);
    expect(root.style.getPropertyValue('--sidra-bg-canvas')).toBe(
      `hsl(${defaultTheme.colors.canvasBackground})`,
    );
    expect(root.style.getPropertyValue('--sidra-accent')).toBe(
      `hsl(${defaultTheme.colors.accent})`,
    );
    expect(root.style.getPropertyValue('--sidra-node-folder')).toBe(
      `hsl(${defaultTheme.colors.folderNodeColor})`,
    );

    const tokens = resolveSemanticCanvasTokens();
    expect(tokens.bgCanvas).toBeTruthy();
    expect(tokens.accent).toBeTruthy();

    const scoped = sanitizeScopedCssSnippet('.badge { padding: 4px; }');
    expect(scoped.sanitizedCss).toContain('.sidra-themed-root .badge');
  });

  it('protects immutable migration/archive paths and updates brand.config source safely in rebrand CLI', () => {
    expect(
      isProtectedRebrandPath('supabase/migrations/00000000000000_sidra_v0_baseline.sql'),
    ).toBe(true);
    expect(isProtectedRebrandPath('_archive/docs/v1/README.md')).toBe(true);
    expect(isProtectedRebrandPath('_archive/src/prototype/three-pillar/types.ts')).toBe(true);
    expect(isProtectedRebrandPath('docs/_archive/v1/README.md')).toBe(true);
    expect(isProtectedRebrandPath('docs/changelog/changelog.jsonl')).toBe(true);
    expect(isProtectedRebrandPath('src/global/utils/storageKeyMigrator.ts')).toBe(true);
    expect(isProtectedRebrandPath('src/global/config/brand.config.ts')).toBe(false);

    const sample = [
      "  id: 'sidra',",
      "  name: 'Sidra',",
      "  shortName: 'Sidra',",
      "  slug: 'sidra',",
      "  domain: 'sidra.app',",
      "  canonicalOrigin: 'https://sidra.app',",
      "  sdkPackageName: '@sidra/sdk',",
      "  inviteCodePrefix: 'SIDRA',",
    ].join('\n');

    const updated = buildUpdatedBrandConfigSource(sample, {
      name: 'Noema',
      shortName: 'Noema',
      slug: 'noema',
      domain: 'noema.so',
      invitePrefix: 'NOEMA',
      dryRun: true,
    });

    expect(updated).toContain("name: 'Noema'");
    expect(updated).toContain("slug: 'noema'");
    expect(updated).toContain("domain: 'noema.so'");
    expect(updated).toContain("canonicalOrigin: 'https://noema.so'");
    expect(updated).toContain("sdkPackageName: '@noema/sdk'");
    expect(updated).toContain("inviteCodePrefix: 'NOEMA'");
  });
});
