import type { ImportExportNode } from '@/domains/workspace/shared/hooks/useWorkspaceImportExportController';

export interface ClippedNoteInput {
  title: string;
  sourceUrl: string;
  bodyMarkdown: string;
  author?: string;
  license?: string;
  sourceTier?: 'primary' | 'practitioner' | 'secondary';
  tags?: string[];
  retrievedAt?: string;
}

export interface ClipWebArticleParams {
  url: string;
  title?: string;
  htmlContent?: string;
  rawText?: string;
  fetchImpl?: typeof fetch;
}

export interface ImportWikipediaArticleParams {
  titleOrUrl: string;
  lang?: string;
  fetchImpl?: typeof fetch;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

/**
 * Convert raw HTML article markup into clean readable Markdown without injecting
 * raw markup bloat or mutating existing vault notes.
 */
export function htmlToCleanMarkdown(html: string): string {
  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, '');

  const converted = withoutScripts
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n# $1\n\n')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n## $1\n\n')
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n### $1\n\n')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '- $1\n')
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, '\n> $1\n\n')
    .replace(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
    .replace(/<(?:strong|b)[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi, '**$1**')
    .replace(/<(?:em|i)[^>]*>([\s\S]*?)<\/(?:em|i)>/gi, '*$1*')
    .replace(/<\/(?:p|div|section|article|tr)\s*>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '');

  return decodeHtmlEntities(converted)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function assertHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Provide a valid http:// or https:// source URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are supported.');
  }
  return parsed.toString();
}

function escapeYamlScalar(value: string): string {
  return value.replace(/"/g, '\\"').replace(/\r?\n/g, ' ').trim();
}

/**
 * Emit a clean Markdown note with verifiable YAML provenance (`source_url`, `retrieved_at`, `license`).
 */
export function buildClippedMarkdownNote(input: ClippedNoteInput): string {
  const cleanUrl = assertHttpUrl(input.sourceUrl);
  const retrievedAt = input.retrievedAt ?? new Date().toISOString();
  const createdDate = retrievedAt.slice(0, 10);
  const cleanTitle = escapeYamlScalar(input.title || 'Clipped Source');
  const tags = Array.from(new Set((input.tags ?? ['web-clip']).map((t) => t.trim()).filter(Boolean)));

  const yamlLines = [
    '---',
    `title: "${cleanTitle}"`,
    `created: "${createdDate}"`,
    `source_url: "${escapeYamlScalar(cleanUrl)}"`,
    `retrieved_at: "${escapeYamlScalar(retrievedAt)}"`,
    `source_tier: ${input.sourceTier ?? 'secondary'}`,
    ...(input.author ? [`author: "${escapeYamlScalar(input.author)}"`] : []),
    ...(input.license ? [`license: "${escapeYamlScalar(input.license)}"`] : []),
    `tags: [${tags.join(', ')}]`,
    '---',
    '',
    `# ${input.title.trim() || 'Clipped Source'}`,
    '',
    input.bodyMarkdown.trim(),
    '',
    `> Source: [${cleanUrl}](${cleanUrl})`,
    '',
  ];

  return yamlLines.join('\n');
}

export async function clipWebArticle(params: ClipWebArticleParams): Promise<ImportExportNode> {
  const cleanUrl = assertHttpUrl(params.url);
  let title = params.title?.trim() || '';
  let bodyMarkdown = params.rawText?.trim() || '';

  if (!bodyMarkdown && params.htmlContent?.trim()) {
    const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(params.htmlContent);
    if (!title && titleMatch?.[1]) {
      title = decodeHtmlEntities(titleMatch[1]).trim();
    }
    bodyMarkdown = htmlToCleanMarkdown(params.htmlContent);
  }

  if (!bodyMarkdown) {
    const fetcher = params.fetchImpl ?? fetch;
    const response = await fetcher(cleanUrl);
    if (!response.ok) {
      throw new Error(`Failed to fetch URL (${response.status}). Paste article HTML or text as fallback.`);
    }
    const html = await response.text();
    const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
    if (!title && titleMatch?.[1]) {
      title = decodeHtmlEntities(titleMatch[1]).trim();
    }
    bodyMarkdown = htmlToCleanMarkdown(html);
  }

  if (!title) {
    const hostTitle = new URL(cleanUrl).hostname.replace(/^www\./, '');
    title = `Web Clip — ${hostTitle}`;
  }

  const content = buildClippedMarkdownNote({
    title,
    sourceUrl: cleanUrl,
    bodyMarkdown: bodyMarkdown || '_Empty excerpt captured from URL._',
    sourceTier: 'secondary',
    tags: ['web-clip'],
  });

  return {
    id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: title.slice(0, 80),
    content,
    type: 'file',
    parentId: null,
    depth: 0,
    tags: ['web-clip'],
    wikilinks: [],
  };
}

export function parseWikipediaTarget(
  titleOrUrl: string,
  defaultLang = 'en',
): { lang: string; pageTitle: string } {
  const trimmed = titleOrUrl.trim();
  if (!trimmed) {
    throw new Error('Provide a Wikipedia page title or URL.');
  }
  if (/^https?:\/\//i.test(trimmed)) {
    const parsed = new URL(trimmed);
    const hostMatch = /^([a-z-]+)\.wikipedia\.org$/i.exec(parsed.hostname);
    if (!hostMatch) {
      throw new Error('URL must point to *.wikipedia.org');
    }
    const wikiIdx = parsed.pathname.indexOf('/wiki/');
    const slug =
      wikiIdx >= 0
        ? decodeURIComponent(parsed.pathname.slice(wikiIdx + 6))
        : decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
    if (!slug) {
      throw new Error('Missing Wikipedia article title in URL.');
    }
    return {
      lang: hostMatch[1].toLowerCase(),
      pageTitle: slug.replace(/_/g, ' '),
    };
  }
  return {
    lang: defaultLang.trim().toLowerCase() || 'en',
    pageTitle: trimmed.replace(/_/g, ' '),
  };
}

/**
 * Import Wikipedia summary/extract cleanly with mandatory `CC BY-SA 4.0` YAML provenance
 * (`learning-tools.md` AC-3).
 */
export async function importWikipediaArticle(
  params: ImportWikipediaArticleParams,
): Promise<ImportExportNode> {
  const { lang, pageTitle } = parseWikipediaTarget(params.titleOrUrl, params.lang ?? 'en');
  const encodedSlug = encodeURIComponent(pageTitle.replace(/\s+/g, '_'));
  const endpoint = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodedSlug}`;
  const fetcher = params.fetchImpl ?? fetch;

  const response = await fetcher(endpoint, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Wikipedia lookup failed (${response.status}) for "${pageTitle}".`);
  }

  const payload = (await response.json()) as {
    title?: string;
    description?: string;
    extract?: string;
    extract_html?: string;
    content_urls?: { desktop?: { page?: string } };
  };

  const title = payload.title?.trim() || pageTitle;
  const canonicalUrl =
    payload.content_urls?.desktop?.page ||
    `https://${lang}.wikipedia.org/wiki/${encodedSlug}`;
  const extractBody =
    payload.extract?.trim() ||
    (payload.extract_html ? htmlToCleanMarkdown(payload.extract_html) : '');

  const bodySections = [
    ...(payload.description ? [`_${payload.description.trim()}_`, ''] : []),
    extractBody || '_No summary extract returned._',
    '',
    '## Attribution (CC BY-SA 4.0)',
    `- Derived from Wikipedia contributors: [${title}](${canonicalUrl}) under **CC BY-SA 4.0**.`,
  ].join('\n');

  const content = buildClippedMarkdownNote({
    title,
    sourceUrl: canonicalUrl,
    bodyMarkdown: bodySections,
    author: 'Wikipedia Contributors',
    license: 'CC BY-SA 4.0',
    sourceTier: 'secondary',
    tags: ['wikipedia', 'reference'],
  });

  return {
    id: `wiki-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: title.slice(0, 80),
    content,
    type: 'file',
    parentId: null,
    depth: 0,
    tags: ['wikipedia', 'reference'],
    wikilinks: [],
  };
}
