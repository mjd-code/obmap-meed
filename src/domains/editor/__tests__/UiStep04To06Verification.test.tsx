import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { EditorFormatToolbar } from '@/domains/editor/components/EditorFormatToolbar';
import { registerEditorCommands } from '@/domains/editor/shared/api/editorCommands';
import type { EditorApi } from '@/domains/editor/shared/utils/editor.types';
import {
  buildInitialNoteContentFromSchema,
  buildTemplateBodySnippet,
  interpolateNoteTemplate,
  resetNoteTemplatesForTesting,
  upsertVaultNoteTemplate,
} from '@/domains/editor/shared/utils/noteTemplateBuilder';
import { GraphEngineSettings } from '@/domains/settings/components/SettingsGraphEngineSection';
import { SettingsNoteTemplatesPanel } from '@/domains/settings/components/SettingsNoteTemplatesPanel';
import { useSidraConfigStore } from '@/domains/settings/shared/stores/useSidraConfigStore';
import { useNodeStore, useVaultStore } from '@/global/stores';
import { commandRegistry } from '@/global/utils/commandRegistry';
import NotFound from '@/pages/NotFound';
import { PublicReaderQuickPreferencesPopover } from '@/domains/community/components/PublicReaderQuickPreferencesPopover';
import { Badge, badgeVariants } from '@/global/ui/badge';
import { buttonVariants } from '@/global/ui/button';
import { useThemeStore } from '@/domains/settings/shared/stores/useThemeStore';
import { useUserPreferencesStore } from '@/domains/settings/shared/stores/useUserPreferencesStore';

function createMockEditorApi(): EditorApi {
  return {
    getValue: vi.fn(() => ''),
    setValue: vi.fn(),
    getSelection: vi.fn(() => ''),
    replaceSelection: vi.fn(),
    replaceRange: vi.fn(),
    getCursor: vi.fn(() => ({ line: 1, col: 0, offset: 0 })),
    setCursor: vi.fn(),
    getLine: vi.fn(() => ''),
    lineCount: vi.fn(() => 1),
    posToOffset: vi.fn(() => 0),
    offsetToPos: vi.fn(() => ({ line: 1, col: 0, offset: 0 })),
    focus: vi.fn(),
    toggleWrap: vi.fn(),
    toggleLinePrefix: vi.fn(),
    insertBlock: vi.fn(),
    wordCount: vi.fn(() => 0),
    undo: vi.fn(() => true),
    redo: vi.fn(() => true),
    canUndo: vi.fn(() => true),
    canRedo: vi.fn(() => true),
  };
}

describe('UI-STEP-04..06 Verification Suite', () => {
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
    useUserPreferencesStore.getState().resetPreferences();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    useUserPreferencesStore.getState().resetPreferences();
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('UI-STEP-04: renders EditorFormatToolbar groups and invokes EditorApi commands', async () => {
    const mockApi = createMockEditorApi();

    await act(async () => {
      root.render(
        <EditorFormatToolbar
          api={mockApi}
          groups={{ format: true, headings: true, blocks: false, insert: true }}
        />,
      );
    });

    const boldBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Bold (Ctrl+B)"]');
    const h1Btn = container.querySelector<HTMLButtonElement>('button[aria-label="Heading 1"]');
    const hrBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Horizontal Divider"]');
    const ulBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Bullet List"]');
    const undoBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Undo (Ctrl+Z)"]');

    expect(boldBtn).not.toBeNull();
    expect(h1Btn).not.toBeNull();
    expect(hrBtn).not.toBeNull();
    expect(ulBtn).toBeNull(); // blocks group disabled

    await act(async () => {
      boldBtn!.click();
      h1Btn!.click();
      hrBtn!.click();
      undoBtn!.click();
    });

    expect(mockApi.toggleWrap).toHaveBeenCalledWith('**');
    expect(mockApi.toggleLinePrefix).toHaveBeenCalledWith('# ');
    expect(mockApi.insertBlock).toHaveBeenCalledWith('---');
    expect(mockApi.undo).toHaveBeenCalledTimes(1);

    await act(async () => {
      useUserPreferencesStore.getState().setLocale('id');
    });
    expect(container.querySelector('button[aria-label="Tebal (Ctrl+B)"]')).not.toBeNull();
  });

  it('UI-STEP-04: renders FreeForceControls inside SettingsGraphEngineSection forces tab', async () => {
    await act(async () => {
      root.render(<GraphEngineSettings />);
    });

    const forcesTrigger = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find(
      (btn) => btn.textContent?.includes('Forces'),
    );
    expect(forcesTrigger).toBeTruthy();

    await act(async () => {
      forcesTrigger!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
      forcesTrigger!.focus();
      forcesTrigger!.click();
    });

    expect(container.textContent).toContain('Fisika Gaya Pegas (Free Force)');
    expect(container.textContent).toContain('Kocok Ulang');
    expect(container.textContent).toContain('Freeze');
  });

  it('UI-STEP-05: renders NotFound with SPA navigation links to /, /profile, and /explore', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await act(async () => {
        root.render(
          <MemoryRouter initialEntries={['/legacy-route-missing']}>
            <NotFound />
          </MemoryRouter>,
        );
      });

      expect(container.textContent).toContain('Halaman Tidak Ditemukan');
      expect(container.textContent).toContain('/legacy-route-missing');

      const hrefs = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'));
      expect(hrefs).toContain('/');
      expect(hrefs).toContain('/profile');
      expect(hrefs).toContain('/explore');
    } finally {
      errSpy.mockRestore();
    }
  });

  it('UI-STEP-05: PublicReaderQuickPreferencesPopover updates theme preset, font, and prose size', async () => {
    await act(async () => {
      root.render(<PublicReaderQuickPreferencesPopover />);
    });

    const trigger = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Preferensi Tampilan Pembaca"]',
    );
    expect(trigger).not.toBeNull();

    await act(async () => {
      trigger!.click();
    });

    const sepiaBtn = Array.from(document.body.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Sepia',
    );
    const serifBtn = Array.from(document.body.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.includes('Newsreader'),
    );
    const increaseBtn = document.body.querySelector<HTMLButtonElement>(
      'button[aria-label="Perbesar teks bacaan"]',
    );

    expect(sepiaBtn).toBeTruthy();
    expect(serifBtn).toBeTruthy();
    expect(increaseBtn).toBeTruthy();

    await act(async () => {
      sepiaBtn!.click();
      serifBtn!.click();
      increaseBtn!.click();
    });

    const appearance = useThemeStore.getState().appearance;
    expect(appearance.presetId).toBe('warm-sepia');
    expect(appearance.typography.proseFont).toBe('Newsreader');
    expect(appearance.typography.proseSize).toBe(17);
  });

  it('UI-STEP-06: exposes semantic Badge variants and responsive Button icon-sm size', async () => {
    await act(async () => {
      root.render(<Badge variant="success">Tersinkron</Badge>);
    });

    expect(badgeVariants({ variant: 'success' })).toContain('text-success');
    expect(badgeVariants({ variant: 'warning' })).toContain('text-warning');
    expect(badgeVariants({ variant: 'danger' })).toContain('text-danger');
    expect(badgeVariants({ variant: 'info' })).toContain('text-info');
    expect(buttonVariants({ size: 'icon-sm' })).toContain('sm:h-7 sm:w-7');
    expect(container.textContent).toContain('Tersinkron');
  });

  it('Wave 2B (templates-and-i18n.md AC-1 & editor.md AC-3): interpolates {{title}}, {{date}}, {{mode}}, {{author}} in .sidra/templates/*.md and executes /template command', async () => {
    resetNoteTemplatesForTesting();
    useSidraConfigStore.getState().resetStore();
    useVaultStore.setState({ currentVaultId: 'vault-tpl-2b', saveStatus: 'idle' });
    useNodeStore.setState({
      nodes: [],
      selectedNode: {
        id: 'n-tpl-1',
        name: 'Tesis Epistemologi',
        type: 'file',
        content: '',
        parentId: null,
        depth: 0,
        tags: [],
      },
    });

    // AC-1: Variable interpolation across YAML frontmatter and Markdown body
    const rawTpl = [
      '---',
      'title: "{{title}}"',
      'created: "{{date}}"',
      'mode: "{{mode}}"',
      'author: "{{author}}"',
      '---',
      '',
      '# {{title}}',
      'Ditulis pada {{date}} dalam mode {{mode}} oleh {{author}}.',
    ].join('\n');

    const interpolated = interpolateNoteTemplate(rawTpl, {
      title: 'Klaim Riset Utama',
      date: '2026-11-22',
      mode: 'atlas',
      author: '@cendekia',
    });
    expect(interpolated).toContain('title: "Klaim Riset Utama"');
    expect(interpolated).toContain('created: "2026-11-22"');
    expect(interpolated).toContain('mode: "atlas"');
    expect(interpolated).toContain('# Klaim Riset Utama');
    expect(interpolated).toContain('Ditulis pada 2026-11-22 dalam mode atlas oleh @cendekia.');

    // Register custom template in .sidra/templates/custom-brief.md and build note from schema
    await upsertVaultNoteTemplate({
      vaultId: 'vault-tpl-2b',
      id: 'custom-brief',
      label: 'Custom Research Brief',
      mode: 'atlas',
      markdown: rawTpl,
    });

    const generatedNote = buildInitialNoteContentFromSchema(
      ' Analisis Baru.md ',
      {
        default_template: 'custom-brief',
        required_yaml: ['epistemic_status', 'claim_type'],
        epistemic_stages: ['seedling', 'budding', 'evergreen'],
      },
      'CC BY-SA 4.0',
      {
        vaultId: 'vault-tpl-2b',
        date: '2026-11-22',
        mode: 'atlas',
        author: '@cendekia',
      },
    );
    expect(generatedNote).toContain('template: custom-brief');
    expect(generatedNote).toContain('epistemic_status: seedling');
    expect(generatedNote).toContain('claim_type: claim');
    expect(generatedNote).toContain('# Analisis Baru');
    expect(generatedNote).toContain('dalam mode atlas oleh @cendekia');

    // editor.md AC-3: /template command registered in CommandRegistry and inserts template body into EditorApi
    registerEditorCommands();
    const mockApi = createMockEditorApi();
    const executed = commandRegistry.execute('editor:template-argument-claim', { editor: mockApi });
    expect(executed).toBe(true);
    expect(mockApi.insertBlock).toHaveBeenCalledTimes(1);
    expect(String((mockApi.insertBlock as ReturnType<typeof vi.fn>).mock.calls[0]?.[0])).toContain(
      '# Tesis Epistemologi',
    );
    expect(
      buildTemplateBodySnippet({
        templateId: 'modul-silabus',
        title: 'RPS Minggu 1',
        mode: 'study',
      }),
    ).toContain('Capaian Pembelajaran');

    // Render SettingsNoteTemplatesPanel UI and verify live interpolation preview & note creation
    await act(async () => {
      root.render(<SettingsNoteTemplatesPanel />);
    });
    expect(container.querySelector('[data-testid="note-templates-manager"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="note-template-interpolated-preview"]')?.textContent).toContain(
      'Contoh Catatan Riset',
    );

    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-template-chip="argument-claim"]')?.click();
    });
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="set-default-template-btn"]')?.click();
    });
    expect(useSidraConfigStore.getState().config.schema.default_template).toBe('argument-claim');
  });
});
