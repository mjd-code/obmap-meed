import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import JSZip from 'jszip';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const mockUpload = vi.fn(async () => ({ error: null }));
const mockCreateSignedUrl = vi.fn(async (path: string) => ({
  data: { signedUrl: `https://signed.sidra.test/storage/v1/object/sign/vault-media/${path}?token=abc` },
  error: null,
}));
const mockGetPublicUrl = vi.fn(() => {
  throw new Error('Invariant #5 violation: getPublicUrl must never be called for private vault-media');
});

vi.mock('@/global/api/supabaseClient', () => ({
  supabase: {
    storage: {
      from: () => ({
        upload: mockUpload,
        createSignedUrl: mockCreateSignedUrl,
        getPublicUrl: mockGetPublicUrl,
      }),
    },
  },
}));

import {
  buildVaultMediaStoragePath,
  createSignedMediaUrl,
  uploadVaultMediaBinary,
} from '@/domains/vault/shared/api/VaultMediaStorageService';
import {
  appendAnchorToCompanionMarkdown,
  buildCompanionMarkdownNote,
  formatDeepAnchor,
  parseDeepAnchor,
  toW3CWebAnnotation,
} from '@/domains/vault/shared/utils/mediaDeepAnchors';
import { parseNoteMetadata } from '@/domains/metadata/shared/api/MetadataCache';
import {
  getDerivedMediaIndexSync,
  removeDerivedMediaIndexEntry,
  searchDerivedMediaIndexSync,
  sidraAssetsDB,
  upsertDerivedMediaIndexEntry,
} from '@/domains/vault/shared/api/SidraAssetsDB';
import { parseEpubArchive } from '@/domains/vault/shared/utils/epubArchiveParser';
import { importExportService } from '@/domains/vault/shared/api/ImportExportService';
import { NodeMediaPreview } from '@/domains/graph/components/GraphNodeMediaPreview';
import { en } from '@/global/i18n/en';
import { id as idDict } from '@/global/i18n/id';

async function createSampleEpubDataUrl(): Promise<string> {
  const zip = new JSZip();
  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`,
  );
  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Epistemic Cartography</dc:title><dc:creator>Sidra Research</dc:creator></metadata><manifest><item id="ch1" href="ch1.xhtml" media-type="application/xhtml+xml"/><item id="ch2" href="ch2.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="ch1"/><itemref idref="ch2"/></spine></package>`,
  );
  zip.file(
    'OEBPS/ch1.xhtml',
    '<html><head><title>First Principles</title></head><body><h1>First Principles</h1><p>Knowledge grows through verifiable companion anchors.</p></body></html>',
  );
  zip.file(
    'OEBPS/ch2.xhtml',
    '<html><head><title>Dialectic Loops</title></head><body><h1>Dialectic Loops</h1><p>Untouched binary sources never drift.</p></body></html>',
  );
  const base64 = await zip.generateAsync({ type: 'base64' });
  return `data:application/epub+zip;base64,${base64}`;
}

describe('Fase 5A — 4-Layer Multiformat Media, Companion Notes & Deep Anchors', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(async () => {
    vi.clearAllMocks();
    await sidraAssetsDB.clearAll();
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

  it('enforces Invariant #5 <user_uuid>/... vault-media pathing and signed-URL reads without touching raw bytes', async () => {
    const path = buildVaultMediaStoragePath({
      userId: 'user-uuid-1234',
      vaultId: 'vault-alpha',
      nodeId: 'media-42',
      fileName: '../nested/Lecture Part 1.pdf',
    });
    expect(path).toBe('user-uuid-1234/vault-alpha/media/media-42-Lecture_Part_1.pdf');

    const rawBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
    const uploadRes = await uploadVaultMediaBinary({
      userId: 'user-uuid-1234',
      vaultId: 'vault-alpha',
      nodeId: 'media-42',
      fileName: 'Lecture.pdf',
      blob: rawBytes,
      contentType: 'application/pdf',
    });
    expect(uploadRes.sizeBytes).toBe(rawBytes.byteLength);
    expect(uploadRes.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(mockUpload).toHaveBeenCalledTimes(1);

    const signedUrl = await createSignedMediaUrl(uploadRes.storagePath, 1800);
    expect(signedUrl).toContain('/sign/vault-media/');
    expect(mockCreateSignedUrl).toHaveBeenCalledWith(uploadRes.storagePath, 1800);
    expect(mockGetPublicUrl).not.toHaveBeenCalled();

    expect(() =>
      buildVaultMediaStoragePath({
        userId: '..',
        vaultId: 'vault-alpha',
        nodeId: 'media-42',
        fileName: 'bad.pdf',
      }),
    ).toThrow();
  });

  it('imports .pdf and .epub files intact alongside image/audio/video', async () => {
    const pdfFile = new File([new Uint8Array([1, 2, 3, 4])], 'Paper.pdf', {
      type: 'application/pdf',
    });
    const epubFile = new File([new Uint8Array([5, 6, 7, 8])], 'Treatise.epub', {
      type: 'application/epub+zip',
    });
    const list = {
      0: pdfFile,
      1: epubFile,
      length: 2,
      item: (idx: number) => (idx === 0 ? pdfFile : idx === 1 ? epubFile : null),
    } as unknown as FileList;

    const result = await importExportService.importFiles(list, [], 'rename');
    expect(result.media).toBe(2);
    expect(result.nodes.find((n) => n.name === 'Paper')?.mediaType).toBe('pdf');
    expect(result.nodes.find((n) => n.name === 'Treatise')?.mediaType).toBe('epub');
    expect(result.nodes.find((n) => n.name === 'Treatise')?.mimeType).toBe('application/epub+zip');
  });

  it('formats & parses deep anchors (#page, #epubcfi, #t, #xywh), W3C annotations, and Companion .md MetadataCache', () => {
    const pdfFrag = formatDeepAnchor({ kind: 'pdf', page: 14 });
    const epubFrag = formatDeepAnchor({ kind: 'epub', cfi: '/6/4[ch2]!/4/1:0' });
    const avFrag = formatDeepAnchor({ kind: 'video', startSec: 12.5, endSec: 24 });
    const imgFrag = formatDeepAnchor({
      kind: 'image',
      rect: { x: 10, y: 20, w: 40, h: 30, unit: 'percent' },
    });

    expect(pdfFrag).toBe('#page=14');
    expect(epubFrag).toBe('#epubcfi(/6/4[ch2]!/4/1:0)');
    expect(avFrag).toBe('#t=12.5,24');
    expect(imgFrag).toBe('#xywh=percent:10,20,40,30');

    expect(parseDeepAnchor(pdfFrag)?.page).toBe(14);
    expect(parseDeepAnchor(epubFrag)?.cfi).toBe('/6/4[ch2]!/4/1:0');
    expect(parseDeepAnchor(avFrag)).toMatchObject({ startSec: 12.5, endSec: 24 });
    expect(parseDeepAnchor(imgFrag)?.rect).toEqual({
      x: 10,
      y: 20,
      w: 40,
      h: 30,
      unit: 'percent',
    });

    const initial = buildCompanionMarkdownNote({
      mediaName: 'Epistemic Cartography.epub',
      mediaType: 'epub',
      initialAnchor: { kind: 'epub', cfi: '/6/2[ch1]!/4/1:0' },
      noteText: 'Key opening premise',
    });
    const appended = appendAnchorToCompanionMarkdown(initial, {
      mediaName: 'Epistemic Cartography.epub',
      anchor: { kind: 'epub', cfi: '/6/4[ch2]!/4/1:0' },
      quote: 'Untouched binary sources never drift.',
    });

    const cached = parseNoteMetadata(appended);
    expect(cached.companionFor).toBe('[[Epistemic Cartography.epub]]');
    expect(cached.links).toEqual(['Epistemic Cartography.epub']);
    expect(cached.anchors).toHaveLength(2);
    expect(cached.anchors?.[0].fragment).toBe('#epubcfi(/6/2[ch1]!/4/1:0)');
    expect(cached.anchors?.[1].parsed.cfi).toBe('/6/4[ch2]!/4/1:0');

    const w3c = toW3CWebAnnotation({
      id: 'anno-1',
      mediaTarget: 'Epistemic Cartography.epub',
      anchor: { kind: 'epub', cfi: '/6/4[ch2]!/4/1:0' },
      noteBody: 'Verified invariance claim',
      quote: 'Untouched binary sources never drift.',
    });
    expect(w3c['@context']).toBe('http://www.w3.org/ns/anno.jsonld');
    expect(w3c.target.selector.type).toBe('TextQuoteSelector');
  });

  it('parses EPUB spine chapters and stores derived_media_index strictly in Scope C SidraAssetsDB', async () => {
    const epubUrl = await createSampleEpubDataUrl();
    const parsed = await parseEpubArchive(epubUrl, 'Sample');
    expect(parsed.title).toBe('Epistemic Cartography');
    expect(parsed.author).toBe('Sidra Research');
    expect(parsed.chapterCount).toBe(2);
    expect(parsed.chapters[1].cfi).toBe('/6/4[ch2]!/4/1:0');

    upsertDerivedMediaIndexEntry('vault-5a', {
      nodeId: 'epub-1',
      mediaName: 'Epistemic Cartography',
      mediaType: 'epub',
      chapterCount: parsed.chapterCount,
      chapters: parsed.chapters.map((c) => ({ id: c.id, title: c.title, href: c.href, cfi: c.cfi })),
      extractedTextExcerpt: parsed.chapters[0].excerpt,
      indexedAt: new Date().toISOString(),
    });

    const hits = searchDerivedMediaIndexSync('vault-5a', 'Dialectic');
    expect(hits).toHaveLength(1);
    expect(hits[0].nodeId).toBe('epub-1');
    expect(Object.keys(getDerivedMediaIndexSync('vault-5a'))).toEqual(['epub-1']);

    removeDerivedMediaIndexEntry('vault-5a', 'epub-1');
    expect(Object.keys(getDerivedMediaIndexSync('vault-5a'))).toEqual([]);
  });

  it('lazy-loads PDF & EPUB viewers cleanly and triggers deep anchor capture callbacks', async () => {
    await act(async () => {
      await import('@/domains/graph/components/viewers/LazyPdfViewer');
      await import('@/domains/graph/components/viewers/LazyEpubViewer');
    });
    const onCaptureAnchor = vi.fn();
    const pdfHost = await mountElement(
      <NodeMediaPreview
        node={{
          id: 'pdf-node-1',
          name: 'Sovereign Systems',
          mediaType: 'pdf',
          dataUrl: 'data:application/pdf;base64,JVBERi0xLjc=',
          storagePath: 'user-1/vault-1/media/pdf-node-1-Sovereign.pdf',
        }}
        onCaptureAnchor={onCaptureAnchor}
      />,
    );
    await act(async () => {
      await new Promise((r) => setTimeout(r, 15));
    });

    const pdfBtn = pdfHost.querySelector('[data-testid="capture-pdf-anchor-btn"]') as HTMLButtonElement;
    expect(pdfBtn).not.toBeNull();
    const pageInput = pdfHost.querySelector('[data-testid="pdf-anchor-page-input"]') as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    await act(async () => {
      setter?.call(pageInput, '7');
      pageInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      pdfBtn.click();
    });
    expect(onCaptureAnchor).toHaveBeenCalledWith({ kind: 'pdf', page: 7 }, '');

    await act(async () => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    container = null;

    const epubUrl = await createSampleEpubDataUrl();
    const onIndexedEpub = vi.fn();
    const epubHost = await mountElement(
      <NodeMediaPreview
        node={{
          id: 'epub-node-1',
          name: 'Cartography',
          mediaType: 'epub',
          dataUrl: epubUrl,
        }}
        onCaptureAnchor={onCaptureAnchor}
        onIndexedEpub={onIndexedEpub}
      />,
    );
    await act(async () => {
      await new Promise((r) => setTimeout(r, 35));
    });

    expect(onIndexedEpub).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Epistemic Cartography', chapterCount: 2 }),
    );
    const epubBtn = epubHost.querySelector('[data-testid="capture-epub-anchor-btn"]') as HTMLButtonElement;
    expect(epubBtn).not.toBeNull();
    await act(async () => {
      epubBtn.click();
    });
    expect(onCaptureAnchor).toHaveBeenLastCalledWith(
      { kind: 'epub', cfi: '/6/2[ch1]!/4/1:0' },
      'First Principles',
    );
  });

  it('keeps 100% EN/ID key parity for Fase 5A localization keys', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(idDict).sort());
    expect(en['help.media-anchors.title']).toBeTruthy();
    expect(idDict['help.media-anchors.title']).toBeTruthy();
  });
});
