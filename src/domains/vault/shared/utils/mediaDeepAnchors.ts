import type { MediaKind } from '@/global/types/graph.types';

export interface ImageRegionRect {
  x: number;
  y: number;
  w: number;
  h: number;
  unit?: 'percent' | 'pixel';
}

export type DeepAnchorSpec =
  | { kind: 'pdf'; page: number }
  | { kind: 'epub'; cfi: string }
  | { kind: 'audio' | 'video'; startSec: number; endSec?: number }
  | { kind: 'image'; rect: ImageRegionRect };

export interface ParsedDeepAnchor {
  rawFragment: string;
  kind: MediaKind | 'heading';
  page?: number;
  cfi?: string;
  startSec?: number;
  endSec?: number;
  rect?: ImageRegionRect;
}

export interface W3CWebAnnotation {
  '@context': 'http://www.w3.org/ns/anno.jsonld';
  id: string;
  type: 'Annotation';
  motivation: 'commenting' | 'highlighting' | 'bookmarking';
  created: string;
  body: {
    type: 'TextualBody';
    value: string;
    format: 'text/markdown';
    companionNote?: string;
  };
  target: {
    source: string;
    selector: {
      type: 'FragmentSelector' | 'TextQuoteSelector';
      conformsTo: string;
      value: string;
      exact?: string;
    };
  };
}

function roundTime(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds < 0) return 0;
  return Math.round(seconds * 10) / 10;
}

function clampRectValue(val: number): number {
  if (!Number.isFinite(val) || val < 0) return 0;
  return Math.round(val * 10) / 10;
}

/**
 * Produce canonical fragment strings for Layer 2 & Layer 3 deep anchoring:
 * PDF `#page=N`, EPUB `#epubcfi(...)`, Audio/Video `#t=S[,E]`, Image `#xywh=[pixel:]x,y,w,h`.
 */
export function formatDeepAnchor(spec: DeepAnchorSpec): string {
  switch (spec.kind) {
    case 'pdf': {
      const page = Math.max(1, Math.floor(spec.page || 1));
      return `#page=${page}`;
    }
    case 'epub': {
      const trimmed = spec.cfi.trim();
      const unwrapped = trimmed.replace(/^#?epubcfi\((.*)\)$/i, '$1');
      return `#epubcfi(${unwrapped || '/6/2!/4/1:0'})`;
    }
    case 'audio':
    case 'video': {
      const start = roundTime(spec.startSec);
      if (spec.endSec !== undefined && spec.endSec > start) {
        return `#t=${start},${roundTime(spec.endSec)}`;
      }
      return `#t=${start}`;
    }
    case 'image': {
      const unitPrefix = spec.rect.unit === 'pixel' ? 'pixel:' : 'percent:';
      const x = clampRectValue(spec.rect.x);
      const y = clampRectValue(spec.rect.y);
      const w = Math.max(1, clampRectValue(spec.rect.w));
      const h = Math.max(1, clampRectValue(spec.rect.h));
      return `#xywh=${unitPrefix}${x},${y},${w},${h}`;
    }
  }
}

export function formatSecondsClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function parseDeepAnchor(targetOrFragment: string): ParsedDeepAnchor | null {
  const hashIdx = targetOrFragment.indexOf('#');
  const raw = (hashIdx >= 0 ? targetOrFragment.slice(hashIdx) : `#${targetOrFragment}`).trim();
  if (raw.length <= 1) return null;

  const pageMatch = /^#page=(\d+)/i.exec(raw);
  if (pageMatch) {
    return {
      rawFragment: `#page=${Number.parseInt(pageMatch[1], 10)}`,
      kind: 'pdf',
      page: Number.parseInt(pageMatch[1], 10),
    };
  }

  const cfiMatch = /^#epubcfi\((.+)\)$/i.exec(raw);
  if (cfiMatch) {
    return {
      rawFragment: `#epubcfi(${cfiMatch[1]})`,
      kind: 'epub',
      cfi: cfiMatch[1],
    };
  }

  const timeMatch = /^#t=(\d+(?:\.\d+)?)(?:,(\d+(?:\.\d+)?))?/i.exec(raw);
  if (timeMatch) {
    const startSec = Number.parseFloat(timeMatch[1]);
    const endSec = timeMatch[2] !== undefined ? Number.parseFloat(timeMatch[2]) : undefined;
    return {
      rawFragment: raw,
      kind: 'video',
      startSec,
      endSec,
    };
  }

  const xywhMatch =
    /^#xywh=(?:(pixel|percent):)?(\d+(?:\.\d+)?),(\d+(?:\.\d+)?),(\d+(?:\.\d+)?),(\d+(?:\.\d+)?)$/i.exec(
      raw,
    );
  if (xywhMatch) {
    return {
      rawFragment: raw,
      kind: 'image',
      rect: {
        unit: xywhMatch[1]?.toLowerCase() === 'pixel' ? 'pixel' : 'percent',
        x: Number.parseFloat(xywhMatch[2]),
        y: Number.parseFloat(xywhMatch[3]),
        w: Number.parseFloat(xywhMatch[4]),
        h: Number.parseFloat(xywhMatch[5]),
      },
    };
  }

  return {
    rawFragment: raw,
    kind: 'heading',
  };
}

export function buildMediaWikilink(
  mediaName: string,
  anchor: DeepAnchorSpec,
  alias?: string,
): string {
  const fragment = formatDeepAnchor(anchor);
  const label = alias?.trim();
  return label ? `[[${mediaName}${fragment}|${label}]]` : `[[${mediaName}${fragment}]]`;
}

export function buildCompanionNoteName(mediaName: string): string {
  const base = mediaName.replace(/\.[^/.]+$/, '').trim() || mediaName.trim();
  return `${base} — Notes`;
}

export function isCompanionNoteForMedia(noteName: string, noteContent: string, mediaName: string): boolean {
  const expected = buildCompanionNoteName(mediaName).toLowerCase();
  if (noteName.trim().toLowerCase() === expected) return true;
  const escaped = mediaName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^companion_for:\\s*["']?\\[\\[${escaped}\\]\\]["']?`, 'mi').test(noteContent);
}

export function toW3CWebAnnotation(params: {
  id: string;
  mediaTarget: string;
  anchor: DeepAnchorSpec;
  noteBody: string;
  quote?: string;
  companionNote?: string;
  createdAt?: string;
}): W3CWebAnnotation {
  const fragment = formatDeepAnchor(params.anchor);
  return {
    '@context': 'http://www.w3.org/ns/anno.jsonld',
    id: params.id,
    type: 'Annotation',
    motivation: params.quote ? 'highlighting' : 'commenting',
    created: params.createdAt ?? new Date().toISOString(),
    body: {
      type: 'TextualBody',
      value: params.noteBody,
      format: 'text/markdown',
      ...(params.companionNote ? { companionNote: params.companionNote } : {}),
    },
    target: {
      source: params.mediaTarget,
      selector: {
        type: params.quote ? 'TextQuoteSelector' : 'FragmentSelector',
        conformsTo:
          params.anchor.kind === 'epub'
            ? 'http://www.idpf.org/epub/linking/cfi/'
            : 'http://www.w3.org/TR/media-frags/',
        value: fragment,
        ...(params.quote ? { exact: params.quote } : {}),
      },
    },
  };
}

export function buildCompanionMarkdownNote(params: {
  mediaName: string;
  mediaType: MediaKind;
  storagePath?: string;
  sha256?: string;
  initialAnchor?: DeepAnchorSpec;
  quote?: string;
  noteText?: string;
}): string {
  const companionTitle = buildCompanionNoteName(params.mediaName);
  const frontmatterLines = [
    '---',
    `companion_for: "[[${params.mediaName}]]"`,
    `media_type: ${params.mediaType}`,
    ...(params.storagePath ? [`source_path: "${params.storagePath}"`] : []),
    ...(params.sha256 ? [`source_sha256: "${params.sha256}"`] : []),
    'tags: [companion-note]',
    '---',
    '',
    `# ${companionTitle}`,
    '',
    `Source Artifact: [[${params.mediaName}]]`,
    '',
    '## Anchored Annotations',
    '',
  ];

  const baseDoc = frontmatterLines.join('\n');
  if (!params.initialAnchor) {
    return `${baseDoc}_Capture timestamps, PDF pages, EPUB locations, or image regions without mutating the source file._\n`;
  }

  return appendAnchorToCompanionMarkdown(baseDoc, {
    mediaName: params.mediaName,
    anchor: params.initialAnchor,
    quote: params.quote,
    noteText: params.noteText,
  });
}

export function appendAnchorToCompanionMarkdown(
  existingContent: string,
  params: {
    mediaName: string;
    anchor: DeepAnchorSpec;
    quote?: string;
    noteText?: string;
  },
): string {
  const wikilink = buildMediaWikilink(params.mediaName, params.anchor);
  const summaryParts = [
    params.noteText?.trim(),
    params.quote?.trim() ? `> "${params.quote.trim()}"` : undefined,
  ].filter(Boolean);

  const line =
    summaryParts.length > 0
      ? `- ${wikilink} — ${summaryParts.join(' ')}`
      : `- ${wikilink}`;

  const trimmedEnd = existingContent.trimEnd();
  if (!trimmedEnd) {
    return `${line}\n`;
  }
  return `${trimmedEnd}\n${line}\n`;
}
