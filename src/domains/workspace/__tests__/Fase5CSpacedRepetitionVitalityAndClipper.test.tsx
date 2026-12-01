import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  computeRecallVitality,
  extractRecallCardsFromMarkdown,
  scheduleNextReview,
  selectDueCards,
  type CardReviewSchedule,
} from '@/domains/workspace/shared/utils/spacedRepetitionEngine';
import {
  SPACED_REPETITION_PLUGIN_ID,
  getNodeRecallSchedulesSync,
  getSpacedRepetitionStateSync,
  recordQuickRecallReviewSync,
  sidraAssetsDB,
} from '@/domains/vault/shared/api/SidraAssetsDB';
import {
  clipWebArticle,
  htmlToCleanMarkdown,
  importWikipediaArticle,
  parseWikipediaTarget,
} from '@/domains/vault/shared/api/WebAndWikipediaImporter';
import { StudyQuickRecallPanel } from '@/domains/workspace/components/StudyQuickRecallPanel';
import { WorkspaceWebClipperCard } from '@/domains/workspace/components/WorkspaceWebClipperCard';
import { useSidraConfigStore } from '@/domains/settings/shared/stores/useSidraConfigStore';
import { useUserPreferencesStore } from '@/domains/settings/shared/stores/useUserPreferencesStore';
import { useVaultStore } from '@/global/stores';
import { parseNoteMetadata } from '@/domains/metadata/shared/api/MetadataCache';
import { en } from '@/global/i18n/en';
import { id as idDict } from '@/global/i18n/id';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

describe('Fase 5C — Spaced Repetition (Scope C), Vitality Decay, Study Quick Recall & Web/Wikipedia Importer', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(async () => {
    await sidraAssetsDB.clearAll();
    useVaultStore.getState().setCurrentVaultId('vault-5c');
    useUserPreferencesStore.getState().setInterfaceProfile('balanced');
    useUserPreferencesStore.getState().setLocale('en');
    useSidraConfigStore.getState().stagePreset('core-academy');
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

  it('extracts Q :: A & {{cloze}} cards read-only while skipping frontmatter, code blocks, URLs, & template vars', () => {
    const markdown = [
      '---',
      'title: "{{title}}"',
      'source_url: "https://example.org"',
      '---',
      '',
      '# Memory Systems',
      '',
      '- Epistemic Honesty :: Separate source files from derived schedules.',
      'The half-life model uses {{c1::exponential decay}} anchored by {{mode}} reinforcement.',
      'See https://sidra.app for docs.',
      '',
      '```ts',
      'const notACard = "Foo :: Bar";',
      '```',
    ].join('\n');

    const cards = extractRecallCardsFromMarkdown('note-5c-1', markdown);
    expect(cards).toHaveLength(2);
    expect(cards[0]).toMatchObject({
      kind: 'qa',
      prompt: 'Epistemic Honesty',
      answer: 'Separate source files from derived schedules.',
    });
    expect(cards[1]).toMatchObject({
      kind: 'cloze',
      answer: 'exponential decay',
    });
    expect(cards[1].prompt).toContain('[...]');
  });

  it('computes FSRS/SM-2 schedule transitions & 4-band Vitality Decay without erasing history or mutating .md', () => {
    const t0 = new Date('2026-11-01T08:00:00Z');
    const clear1 = scheduleNextReview(undefined, 'clear', { id: 'c1', nodeId: 'n1' }, t0);
    expect(clear1.intervalDays).toBe(3);
    expect(clear1.totalReviews).toBe(1);

    const crystal2 = scheduleNextReview(clear1, 'crystal_clear', undefined, new Date('2026-11-04T08:00:00Z'));
    expect(crystal2.intervalDays).toBeGreaterThan(clear1.intervalDays);
    expect(crystal2.totalReviews).toBe(2);

    const hazy3 = scheduleNextReview(crystal2, 'hazy', undefined, new Date('2026-11-12T08:00:00Z'));
    expect(hazy3.intervalDays).toBe(1);
    expect(hazy3.lapses).toBe(1);
    // Artifact/review history is never wiped
    expect(hazy3.totalReviews).toBe(3);

    const sampleSched: CardReviewSchedule = {
      ...crystal2,
      stabilityDays: 14,
      totalReviews: 0,
      lastReviewedAt: '2026-11-01T00:00:00Z',
    };

    expect(
      computeRecallVitality({
        schedules: [sampleSched],
        baseHalfLifeDays: 14,
        now: new Date('2026-11-02T00:00:00Z'),
      }).band,
    ).toBe('vibrant');

    expect(
      computeRecallVitality({
        schedules: [sampleSched],
        baseHalfLifeDays: 14,
        now: new Date('2026-11-12T00:00:00Z'),
      }).band,
    ).toBe('warm');

    expect(
      computeRecallVitality({
        schedules: [sampleSched],
        baseHalfLifeDays: 14,
        now: new Date('2026-11-24T00:00:00Z'),
      }).band,
    ).toBe('dormant');

    expect(
      computeRecallVitality({
        schedules: [sampleSched],
        baseHalfLifeDays: 14,
        now: new Date('2026-12-20T00:00:00Z'),
      }).band,
    ).toBe('cold');

    expect(
      selectDueCards(
        [
          { id: 'c1', nodeId: 'n1', kind: 'qa', prompt: 'P1', answer: 'A1', lineIndex: 1 },
          { id: 'c2', nodeId: 'n1', kind: 'qa', prompt: 'P2', answer: 'A2', lineIndex: 2 },
        ],
        { c1: crystal2 },
        new Date('2026-11-05T00:00:00Z'),
      ).map((c) => c.id),
    ).toEqual(['c2']);
  });

  it('isolates Quick Recall strictly to Study Mode and writes schedules only to Scope C SidraAssetsDB', async () => {
    const rawMarkdown = '# Study Topic\n\nActive Recall :: Retrieving knowledge strengthens trace.';

    const host = await mountElement(
      <StudyQuickRecallPanel nodeId="study-node-1" content={rawMarkdown} backlinksCount={1} />,
    );
    expect(host.querySelector('[data-testid="study-quick-recall-panel"]')).not.toBeNull();

    const showBtn = host.querySelector('[data-testid="quick-recall-show-answer-btn"]') as HTMLButtonElement;
    expect(showBtn).not.toBeNull();
    await act(async () => {
      showBtn.click();
    });

    const answerEl = host.querySelector('[data-testid="quick-recall-answer"]');
    expect(answerEl?.textContent).toContain('Retrieving knowledge strengthens trace.');

    const rateBtn = host.querySelector('[data-recall-rate="crystal_clear"]') as HTMLButtonElement;
    await act(async () => {
      rateBtn.click();
    });

    // Zero .md mutation: caller's rawMarkdown never touched, schedule written strictly to Scope C
    expect(rawMarkdown).toBe('# Study Topic\n\nActive Recall :: Retrieving knowledge strengthens trace.');
    const nodeSchedules = getNodeRecallSchedulesSync('vault-5c', 'study-node-1');
    expect(nodeSchedules).toHaveLength(1);
    expect(nodeSchedules[0].lastRating).toBe('crystal_clear');
    expect(Object.keys(getSpacedRepetitionStateSync('vault-5c').schedules)).toHaveLength(1);
    expect(
      Object.keys(sidraAssetsDB.getPluginKvSync('vault-5c', SPACED_REPETITION_PLUGIN_ID)).length,
    ).toBeGreaterThan(0);

    // Record direct helper also works deterministically
    recordQuickRecallReviewSync('vault-5c', { id: 'extra-card', nodeId: 'study-node-2' }, 'hazy');
    expect(getNodeRecallSchedulesSync('vault-5c', 'study-node-2')[0].intervalDays).toBe(1);

    // 3 Anti-Bloat Guardrails: NEVER renders in Freeform, Atlas, or Studio
    for (const preset of ['core-freeform', 'core-atlas', 'core-studio'] as const) {
      await act(async () => {
        useSidraConfigStore.getState().stagePreset(preset);
        useSidraConfigStore.getState().confirmApplyPreset();
      });
      expect(host.querySelector('[data-testid="study-quick-recall-panel"]')).toBeNull();
      expect(host.querySelector('[data-testid="study-quick-recall-compact"]')).toBeNull();
    }
  });

  it('clips clean Web articles and Wikipedia CC BY-SA 4.0 summaries with YAML provenance', async () => {
    expect(htmlToCleanMarkdown('<h2>Thesis</h2><p>Read <strong>carefully</strong>.</p>')).toContain(
      '## Thesis\n\nRead **carefully**.',
    );

    const clipped = await clipWebArticle({
      url: 'https://notes.example.org/knowledge-os',
      htmlContent:
        '<html><head><title>Visual Knowledge Systems</title></head><body><p>Graphs reveal connections.</p></body></html>',
    });
    const clippedMeta = parseNoteMetadata(clipped.content);
    expect(clipped.name).toBe('Visual Knowledge Systems');
    expect(clippedMeta.frontmatter.source_url).toBe('https://notes.example.org/knowledge-os');
    expect(typeof clippedMeta.frontmatter.retrieved_at).toBe('string');
    expect(clipped.content).toContain('Graphs reveal connections.');

    expect(parseWikipediaTarget('https://id.wikipedia.org/wiki/Pengulangan_berjarak')).toEqual({
      lang: 'id',
      pageTitle: 'Pengulangan berjarak',
    });

    const mockFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        title: 'Spaced repetition',
        description: 'Evidence-based learning technique',
        extract: 'Spaced repetition increases intervals between reviews.',
        content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Spaced_repetition' } },
      }),
    })) as unknown as typeof fetch;

    const wikiNode = await importWikipediaArticle({
      titleOrUrl: 'Spaced repetition',
      lang: 'en',
      fetchImpl: mockFetch,
    });
    const wikiMeta = parseNoteMetadata(wikiNode.content);
    expect(wikiMeta.frontmatter.source_url).toBe('https://en.wikipedia.org/wiki/Spaced_repetition');
    expect(wikiMeta.frontmatter.license).toBe('CC BY-SA 4.0');
    expect(wikiMeta.frontmatter.source_tier).toBe('secondary');
    expect(typeof wikiMeta.frontmatter.retrieved_at).toBe('string');
    expect(wikiNode.content).toContain('CC BY-SA 4.0');

    // Also mount WorkspaceWebClipperCard interactively with offline pasted text
    const onClippedNode = vi.fn();
    const host = await mountElement(<WorkspaceWebClipperCard onClippedNode={onClippedNode} />);
    const queryInput = host.querySelector('[data-testid="clipper-query-input"]') as HTMLInputElement;
    const bodyInput = host.querySelector('[data-testid="clipper-body-input"]') as HTMLTextAreaElement;
    const inputSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    const taSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;

    await act(async () => {
      inputSetter?.call(queryInput, 'https://sidra.app/manifesto');
      queryInput.dispatchEvent(new Event('input', { bubbles: true }));
      taSetter?.call(bodyInput, 'Honest provenance over opaque feeds.');
      bodyInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const submitBtn = host.querySelector('[data-testid="clipper-submit-btn"]') as HTMLButtonElement;
    await act(async () => {
      submitBtn.click();
    });
    expect(onClippedNode).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'file',
        tags: ['web-clip'],
      }),
    );
  });

  it('keeps 100% EN/ID key parity for Fase 5C localization keys', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(idDict).sort());
    expect(en['help.quick-recall.title']).toBeTruthy();
    expect(idDict['help.quick-recall.title']).toBeTruthy();
  });
});
