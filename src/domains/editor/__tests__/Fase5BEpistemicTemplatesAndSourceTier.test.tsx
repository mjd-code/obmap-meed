import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EditorModeContractBar } from '@/domains/editor/components/EditorModeContractBar';
import { SettingsNoteTemplatesPanel } from '@/domains/settings/components/SettingsNoteTemplatesPanel';
import { useSidraConfigStore } from '@/domains/settings/shared/stores/useSidraConfigStore';
import { useUserPreferencesStore } from '@/domains/settings/shared/stores/useUserPreferencesStore';
import { extractStruggleLog } from '@/domains/community/shared/utils/proofOfWorkUtils';
import {
  BUILT_IN_NOTE_TEMPLATES,
  interpolateNoteTemplate,
  listVaultNoteTemplatesSync,
  resetNoteTemplatesForTesting,
} from '@/global/utils/noteTemplateBuilder';
import { inspectNoteForWorkspaceMode } from '@/domains/workspace/shared/utils/workspaceModeContracts';
import { parseNoteMetadata } from '@/domains/metadata/shared/api/MetadataCache';
import { en } from '@/global/i18n/en';
import { id as idDict } from '@/global/i18n/id';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const EPISTEMIC_IDS = [
  'assumption-ledger',
  'field-notes',
  'struggle-log',
  'trade-off-matrix',
  'anti-pattern-vault',
  'source-provenance',
] as const;

describe('Fase 5B — 6 Epistemic .md Templates & Atlas source_tier Inspector', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    resetNoteTemplatesForTesting();
    useUserPreferencesStore.getState().setInterfaceProfile('balanced');
    useUserPreferencesStore.getState().setLocale('en');
    useSidraConfigStore.getState().stagePreset('core-atlas');
    useSidraConfigStore.getState().confirmApplyPreset();
  });

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    container?.remove();
    container = null;
  });

  const mountElement = async (element: JSX.Element) => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root?.render(element);
    });
    return container;
  };

  it('registers all 6 official Epistemic .md Templates alongside the 4 core templates and interpolates variables cleanly', () => {
    expect(BUILT_IN_NOTE_TEMPLATES.length).toBe(10);
    const all = listVaultNoteTemplatesSync('vault-5b');

    for (const tplId of EPISTEMIC_IDS) {
      const tpl = all.find((item) => item.id === tplId);
      expect(tpl, `Missing epistemic template ${tplId}`).toBeDefined();
      expect(tpl?.category).toBe('epistemic');
      expect(tpl?.relPath).toBe(`templates/${tplId}.md`);

      const rendered = interpolateNoteTemplate(tpl!.markdown, {
        title: 'Distributed Consensus Audit',
        date: '2026-11-23',
        mode: 'atlas',
        author: 'Sidra Scholar',
      });
      expect(rendered).toContain('Distributed Consensus Audit');
      expect(rendered).toContain('2026-11-23');
      expect(rendered).toContain('mode: "atlas"');
      expect(rendered).not.toContain('{{title}}');
      expect(rendered).not.toContain('{{mode}}');
    }

    const struggleTpl = all.find((item) => item.id === 'struggle-log')!;
    const struggleRendered = interpolateNoteTemplate(struggleTpl.markdown, {
      title: 'Monoid Confusion',
      date: '2026-11-23',
      mode: 'study',
    });
    const extracted = extractStruggleLog(struggleRendered);
    expect(extracted.length).toBeGreaterThanOrEqual(1);
    expect(extracted[0].resolution).toBeTruthy();

    const sourceTpl = all.find((item) => item.id === 'source-provenance')!;
    const sourceMeta = parseNoteMetadata(
      interpolateNoteTemplate(sourceTpl.markdown, { title: 'Primary Paper', date: '2026-11-23', mode: 'atlas' }),
    );
    expect(sourceMeta.frontmatter.source_tier).toBe('primary');
  });

  it('updates soft source_tier YAML in Atlas Inspector without blocking writing and hides raw selector in Minimal profile', async () => {
    const onChangeSpy = vi.fn();
    function Harness() {
      const [doc, setDoc] = useState('---\ntitle: "Test"\nclaim_type: claim\n---\n\nBody text');
      return (
        <div>
          <EditorModeContractBar
            value={doc}
            onChange={(next) => {
              setDoc(next);
              onChangeSpy(next);
            }}
          />
          <pre data-testid="harness-doc">{doc}</pre>
        </div>
      );
    }

    const host = await mountElement(<Harness />);
    const practitionerBtn = host.querySelector('[data-atlas-source-tier="practitioner"]') as HTMLButtonElement;
    expect(practitionerBtn).not.toBeNull();
    expect(host.querySelector('[data-testid="help-hint-source-tier"]')).not.toBeNull();

    await act(async () => {
      practitionerBtn.click();
    });

    const afterSet = onChangeSpy.mock.calls.at(-1)?.[0] as string;
    expect(afterSet).toContain('source_tier: practitioner');
    expect(inspectNoteForWorkspaceMode({ mode: 'atlas', content: afterSet }).sourceTier).toBe('practitioner');

    // Toggle same tier off cleanly removes optional source_tier without blocking
    const practitionerAfter = host.querySelector('[data-atlas-source-tier="practitioner"]') as HTMLButtonElement;
    await act(async () => {
      practitionerAfter.click();
    });
    const afterToggleOff = onChangeSpy.mock.calls.at(-1)?.[0] as string;
    expect(inspectNoteForWorkspaceMode({ mode: 'atlas', content: afterToggleOff }).sourceTier).toBe('');

    // Interface Profile: Minimal hides raw source_tier selector even if bar exists
    await act(async () => {
      useUserPreferencesStore.getState().setInterfaceProfile('minimal');
    });
    expect(host.querySelector('[data-testid="atlas-source-tier-selector"]')).toBeNull();
  });

  it('displays grouped Core & Epistemic templates in SettingsNoteTemplatesPanel and keeps 100% EN/ID parity', async () => {
    const host = await mountElement(<SettingsNoteTemplatesPanel />);
    for (const tplId of EPISTEMIC_IDS) {
      expect(host.querySelector(`[data-template-chip="${tplId}"]`)).not.toBeNull();
    }
    expect(Object.keys(en).sort()).toEqual(Object.keys(idDict).sort());
    expect(en['help.source-tier.title']).toBeTruthy();
    expect(idDict['help.source-tier.title']).toBeTruthy();
  });
});
