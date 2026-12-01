import JSZip from 'jszip';

export interface EpubChapterEntry {
  id: string;
  title: string;
  href: string;
  cfi: string;
  excerpt: string;
  textContent: string;
}

export interface ParsedEpubSummary {
  title: string;
  author: string;
  chapterCount: number;
  chapters: EpubChapterEntry[];
}

function decodeBase64DataUrl(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function resolveZipRelativePath(baseFilePath: string, relativeHref: string): string {
  const cleanHref = relativeHref.split('#')[0].replace(/^\.\//, '');
  const baseDir = baseFilePath.includes('/')
    ? baseFilePath.slice(0, baseFilePath.lastIndexOf('/') + 1)
    : '';
  const combined = `${baseDir}${cleanHref}`;
  const segments: string[] = [];
  for (const part of combined.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') segments.pop();
    else segments.push(part);
  }
  return segments.join('/');
}

function stripXhtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|blockquote|br)\s*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractXmlTag(xml: string, tagName: string): string {
  const regex = new RegExp(`<(?:[a-z0-9_-]+:)?${tagName}[^>]*>([\\s\\S]*?)<\\/(?:[a-z0-9_-]+:)?${tagName}>`, 'i');
  const match = regex.exec(xml);
  return match ? match[1].replace(/<[^>]+>/g, '').trim() : '';
}

function extractXmlAttribute(attrs: string, attrName: string): string {
  const match = new RegExp(`\\b${attrName}=["']([^"']+)["']`, 'i').exec(attrs);
  return match ? match[1] : '';
}

/**
 * Pure client-side EPUB archive reader loaded strictly on demand via `React.lazy`.
 * Extracts spine chapters & generates stable EPUB CFI coordinates without mutating the EPUB binary.
 */
export async function parseEpubArchive(
  source: ArrayBuffer | Uint8Array | string,
  fallbackTitle = 'Untitled EPUB',
  maxChapters = 24,
): Promise<ParsedEpubSummary> {
  let payload: ArrayBuffer | Uint8Array;
  if (typeof source === 'string') {
    if (source.startsWith('data:')) {
      payload = decodeBase64DataUrl(source);
    } else {
      const response = await fetch(source);
      payload = await response.arrayBuffer();
    }
  } else {
    payload = source;
  }

  const zip = await JSZip.loadAsync(payload);
  const containerEntry = zip.file('META-INF/container.xml');
  let opfPath = '';
  if (containerEntry) {
    const containerXml = await containerEntry.async('string');
    const rootfileMatch = /<rootfile[^>]*full-path=["']([^"']+)["']/i.exec(containerXml);
    if (rootfileMatch) {
      opfPath = rootfileMatch[1];
    }
  }
  if (!opfPath) {
    opfPath =
      Object.keys(zip.files).find((name) => name.toLowerCase().endsWith('.opf')) || '';
  }

  const opfEntry = opfPath ? zip.file(opfPath) : null;
  if (!opfEntry) {
    return { title: fallbackTitle, author: '', chapterCount: 0, chapters: [] };
  }

  const opfXml = await opfEntry.async('string');
  const title = extractXmlTag(opfXml, 'title') || fallbackTitle;
  const author = extractXmlTag(opfXml, 'creator') || '';

  const manifestMap = new Map<string, string>();
  const itemMatches = opfXml.matchAll(/<item\b([^>]*)\/?>/gi);
  for (const m of itemMatches) {
    const attrs = m[1] || '';
    const id = extractXmlAttribute(attrs, 'id');
    const href = extractXmlAttribute(attrs, 'href');
    if (id && href) manifestMap.set(id, href);
  }

  const spineIds: string[] = [];
  const itemrefMatches = opfXml.matchAll(/<itemref\b([^>]*)\/?>/gi);
  for (const m of itemrefMatches) {
    const idref = extractXmlAttribute(m[1] || '', 'idref');
    if (idref && manifestMap.has(idref)) spineIds.push(idref);
  }

  const chapters: EpubChapterEntry[] = [];
  for (let i = 0; i < Math.min(spineIds.length, maxChapters); i += 1) {
    const id = spineIds[i];
    const relHref = manifestMap.get(id)!;
    const resolvedPath = resolveZipRelativePath(opfPath, relHref);
    const chapterFile = zip.file(resolvedPath) || zip.file(relHref);
    const cfi = `/6/${(i + 1) * 2}[${id}]!/4/1:0`;
    let textContent = '';
    let headingTitle = '';
    if (chapterFile) {
      const html = await chapterFile.async('string');
      headingTitle = extractXmlTag(html, 'h1') || extractXmlTag(html, 'title');
      textContent = stripXhtmlToText(html);
    }
    chapters.push({
      id,
      title: headingTitle || `Chapter ${i + 1}`,
      href: relHref,
      cfi,
      excerpt: textContent.slice(0, 260),
      textContent: textContent.slice(0, 6000),
    });
  }

  return {
    title,
    author,
    chapterCount: spineIds.length || chapters.length,
    chapters,
  };
}
