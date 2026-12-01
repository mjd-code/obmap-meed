/**
 * Character-level CSS Tokenizer Sanitizer & Multi-Snippet Bundle Manager (ADR-0020).
 * Supports @media, @container, @supports, @keyframes, :root/.sidra-themed-root scoping,
 * while rejecting @import, external url(...), javascript:, expression(), and behavior:.
 */

import { sidraBundleService } from '@/domains/vault/shared/api/SidraBundleService';
import { useUserPreferencesStore } from '@/domains/settings/shared/stores/useUserPreferencesStore';
import type { SnippetFileRecord } from '@/domains/settings/shared/utils/sidraConfigV4.schema';
import { SIDRA_STORAGE_KEYS } from '@/global/utils/storageKeyMigrator';

export interface CssSanitizerDiagnostic {
  rule: string;
  reason: string;
}

export interface CssSanitizeResult {
  sanitizedCss: string;
  rejectedRules: string[];
  diagnostics: CssSanitizerDiagnostic[];
}

const UNSAFE_CONSTRUCT_RE =
  /url\s*\(|(?:-\w+-)?image-set\s*\(|javascript\s*:|vbscript\s*:|expression\s*\(|behavior\s*:|-moz-binding\s*:|<\/?script\b|\bdata\s*:text\//i;

function decodeCssEscapes(value: string): string {
  return value.replace(
    /\\(?:([0-9a-fA-F]{1,6})[ \t\r\n\f]?|([^\r\n\f0-9a-fA-F]))/g,
    (_match, hex: string | undefined, literal: string | undefined) => {
      if (literal !== undefined) return literal;
      const code = Number.parseInt(hex!, 16);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return '';
      return String.fromCodePoint(code);
    },
  );
}

function hasUnsafeCssConstruct(value: string): boolean {
  if (UNSAFE_CONSTRUCT_RE.test(value)) return true;
  return UNSAFE_CONSTRUCT_RE.test(decodeCssEscapes(value));
}
const ALLOWED_NESTED_AT_RULE_RE = /^@(media|container|supports)\b/i;
const KEYFRAMES_AT_RULE_RE = /^@(?:-webkit-)?keyframes\b/i;

function stripCommentsPreservingStrings(input: string): string {
  let out = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    const next = input[i + 1];
    if (quote) {
      out += ch;
      if (ch === '\\' && next !== undefined) {
        out += next;
        i += 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      out += ch;
      continue;
    }
    if (ch === '/' && next === '*') {
      const endIdx = input.indexOf('*/', i + 2);
      i = endIdx === -1 ? input.length : endIdx + 1;
      out += ' ';
      continue;
    }
    out += ch;
  }
  return out;
}

interface CssBlockToken {
  kind: 'statement' | 'block';
  header: string;
  body: string;
  raw: string;
}

function tokenizeTopLevelCss(css: string): CssBlockToken[] {
  const tokens: CssBlockToken[] = [];
  let quote: '"' | "'" | null = null;
  let depth = 0;
  let segStart = 0;
  let braceStart = -1;

  for (let i = 0; i < css.length; i += 1) {
    const ch = css[i];
    if (quote) {
      if (ch === '\\' && css[i + 1] !== undefined) {
        i += 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '{') {
      if (depth === 0) braceStart = i;
      depth += 1;
    } else if (ch === '}') {
      if (depth > 0) depth -= 1;
      if (depth === 0 && braceStart !== -1) {
        const header = css.slice(segStart, braceStart).trim();
        const body = css.slice(braceStart + 1, i).trim();
        const raw = css.slice(segStart, i + 1).trim();
        if (header || body) {
          tokens.push({ kind: 'block', header, body, raw });
        }
        segStart = i + 1;
        braceStart = -1;
      }
    } else if (ch === ';' && depth === 0) {
      const raw = css.slice(segStart, i + 1).trim();
      if (raw && raw !== ';') {
        tokens.push({ kind: 'statement', header: raw, body: '', raw });
      }
      segStart = i + 1;
    }
  }

  const tail = css.slice(segStart).trim();
  if (tail && tail.startsWith('@')) {
    tokens.push({ kind: 'statement', header: tail, body: '', raw: tail });
  }
  return tokens;
}

function splitTopLevelCommas(selectorList: string): string[] {
  const out: string[] = [];
  let quote: '"' | "'" | null = null;
  let paren = 0;
  let bracket = 0;
  let start = 0;
  for (let i = 0; i < selectorList.length; i += 1) {
    const ch = selectorList[i];
    if (quote) {
      if (ch === '\\' && selectorList[i + 1] !== undefined) i += 1;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '(') paren += 1;
    else if (ch === ')' && paren > 0) paren -= 1;
    else if (ch === '[') bracket += 1;
    else if (ch === ']' && bracket > 0) bracket -= 1;
    else if (ch === ',' && paren === 0 && bracket === 0) {
      const part = selectorList.slice(start, i).trim();
      if (part) out.push(part);
      start = i + 1;
    }
  }
  const tail = selectorList.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

function scopeSelectors(header: string, scopeClass: string): string {
  return splitTopLevelCommas(header)
    .map((sel) => {
      if (sel === ':root' || sel === ':host' || sel === 'html' || sel === 'body') {
        return scopeClass;
      }
      if (/^(:root|html)\b/i.test(sel)) {
        return sel.replace(/^(:root|html)\b/i, scopeClass);
      }
      if (sel.startsWith(scopeClass)) {
        return sel;
      }
      return `${scopeClass} ${sel}`;
    })
    .join(', ');
}

function splitDeclarations(body: string): string[] {
  const decls: string[] = [];
  let quote: '"' | "'" | null = null;
  let paren = 0;
  let start = 0;
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (quote) {
      if (ch === '\\' && body[i + 1] !== undefined) i += 1;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(') paren += 1;
    else if (ch === ')' && paren > 0) paren -= 1;
    else if (ch === ';' && paren === 0) {
      const d = body.slice(start, i).trim();
      if (d) decls.push(d);
      start = i + 1;
    }
  }
  const tail = body.slice(start).trim();
  if (tail) decls.push(tail);
  return decls;
}

function sanitizeDeclarationsBlock(
  body: string,
  rejectedRules: string[],
  diagnostics: CssSanitizerDiagnostic[],
): string | null {
  const safe: string[] = [];
  for (const decl of splitDeclarations(body)) {
    const colon = decl.indexOf(':');
    if (colon <= 0) continue;
    if (hasUnsafeCssConstruct(decl)) {
      rejectedRules.push(`${decl};`);
      diagnostics.push({ rule: `${decl};`, reason: 'Unsafe CSS declaration value (url/script/expression).' });
      continue;
    }
    safe.push(`${decl};`);
  }
  return safe.length > 0 ? safe.join(' ') : null;
}

function sanitizeNodes(
  rawCss: string,
  scopeClass: string,
  rejectedRules: string[],
  diagnostics: CssSanitizerDiagnostic[],
): string[] {
  const tokens = tokenizeTopLevelCss(rawCss);
  const safeBlocks: string[] = [];

  for (const tok of tokens) {
    if (tok.kind === 'statement') {
      rejectedRules.push(tok.raw);
      diagnostics.push({ rule: tok.raw, reason: 'Top-level CSS statements (@import/@charset) are disallowed.' });
      continue;
    }

    if (hasUnsafeCssConstruct(tok.header)) {
      rejectedRules.push(tok.raw);
      diagnostics.push({ rule: tok.raw, reason: 'Unsafe token in rule header or selector.' });
      continue;
    }

    if (tok.header.startsWith('@')) {
      if (ALLOWED_NESTED_AT_RULE_RE.test(tok.header)) {
        const inner = sanitizeNodes(tok.body, scopeClass, rejectedRules, diagnostics);
        if (inner.length > 0) {
          safeBlocks.push(`${tok.header} {\n  ${inner.join('\n  ')}\n}`);
        }
        continue;
      }
      if (KEYFRAMES_AT_RULE_RE.test(tok.header)) {
        const frames = tokenizeTopLevelCss(tok.body).filter((f) => f.kind === 'block');
        const safeFrames: string[] = [];
        for (const frame of frames) {
          const cleanBody = sanitizeDeclarationsBlock(frame.body, rejectedRules, diagnostics);
          if (cleanBody && !hasUnsafeCssConstruct(frame.header)) {
            safeFrames.push(`${frame.header} { ${cleanBody} }`);
          }
        }
        if (safeFrames.length > 0) {
          safeBlocks.push(`${tok.header} {\n  ${safeFrames.join('\n  ')}\n}`);
        }
        continue;
      }
      rejectedRules.push(tok.raw);
      diagnostics.push({ rule: tok.raw, reason: `Unsupported at-rule "${tok.header.split(/\s+/)[0]}".` });
      continue;
    }

    const scoped = scopeSelectors(tok.header, scopeClass);
    const cleanBody = sanitizeDeclarationsBlock(tok.body, rejectedRules, diagnostics);
    if (scoped && cleanBody) {
      safeBlocks.push(`${scoped} { ${cleanBody} }`);
    }
  }

  return safeBlocks;
}

/** Sanitizes CSS via tokenizer parser, allowing @media/@container/@supports and scoping under `.sidra-themed-root`. */
export function tokenizeAndSanitizeCss(rawCss: string): CssSanitizeResult {
  const rejectedRules: string[] = [];
  const diagnostics: CssSanitizerDiagnostic[] = [];
  if (!rawCss || typeof rawCss !== 'string') {
    return { sanitizedCss: '', rejectedRules, diagnostics };
  }
  const stripped = stripCommentsPreservingStrings(rawCss);
  const scopeClass = `.${SIDRA_STORAGE_KEYS.CSS_THEMED_ROOT_CLASS}`;
  const safeBlocks = sanitizeNodes(stripped, scopeClass, rejectedRules, diagnostics);
  return {
    sanitizedCss: safeBlocks.join('\n'),
    rejectedRules,
    diagnostics,
  };
}

export function injectScopedCssIntoDOM(rawCss: string): CssSanitizeResult {
  const result = tokenizeAndSanitizeCss(rawCss);
  if (typeof document === 'undefined') return result;

  let styleEl = document.getElementById(SIDRA_STORAGE_KEYS.SCOPED_CSS_STYLE_ID) as HTMLStyleElement | null;
  if (!result.sanitizedCss) {
    styleEl?.remove();
    return result;
  }
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = SIDRA_STORAGE_KEYS.SCOPED_CSS_STYLE_ID;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = result.sanitizedCss;
  return result;
}

const loadedSnippetTextCache = new Map<string, string>();

export function getCachedCombinedVaultCss(vaultId: string, inlineCss: string): string {
  const files = [...useUserPreferencesStore.getState().preferences.appearance.snippets.files]
    .filter((f) => f.enabled)
    .sort((a, b) => a.priority - b.priority);
  const chunks: string[] = [];
  for (const file of files) {
    const content = loadedSnippetTextCache.get(`${vaultId}:${file.path}`);
    if (content) chunks.push(content);
  }
  if (inlineCss.trim()) chunks.push(inlineCss);
  return chunks.join('\n\n');
}

export async function loadVaultCssSnippetContent(
  vaultId: string,
  relPath: string,
  dirHandle?: FileSystemDirectoryHandle | null,
): Promise<string | null> {
  const content = await sidraBundleService.loadTextAsset(vaultId, relPath, dirHandle);
  if (content !== null) {
    loadedSnippetTextCache.set(`${vaultId}:${relPath}`, content);
  }
  return content;
}

function slugifySnippetName(name: string): string {
  const base = name.toLowerCase().replace(/\.css$/i, '').replace(/[^a-z0-9-_]+/g, '-').replace(/^-+|-+$/g, '');
  return base || 'custom-snippet';
}

export async function saveVaultCssSnippetFile(
  vaultId: string,
  snippetName: string,
  rawCss: string,
  enabled = true,
  priority?: number,
  dirHandle?: FileSystemDirectoryHandle | null,
): Promise<{ file: SnippetFileRecord; sanitizeResult: CssSanitizeResult }> {
  const slug = slugifySnippetName(snippetName);
  const relPath = `.sidra/snippets/${slug}.css`;
  await sidraBundleService.saveTextAsset(vaultId, relPath, rawCss, dirHandle);
  loadedSnippetTextCache.set(`${vaultId}:${relPath}`, rawCss);

  let nextRecord!: SnippetFileRecord;
  useUserPreferencesStore.getState().updateAppearance((app) => {
    const existing = app.snippets.files.find((f) => f.id === slug || f.path === relPath);
    nextRecord = {
      id: slug,
      name: snippetName.trim() || `${slug}.css`,
      path: relPath,
      enabled,
      priority: priority ?? existing?.priority ?? app.snippets.files.length,
    };

    const nextFiles = app.snippets.files.filter((f) => f.id !== slug && f.path !== relPath);
    nextFiles.push(nextRecord);
    nextFiles.sort((a, b) => a.priority - b.priority);
    app.snippets.files = nextFiles;
    app.snippets.enabled = nextFiles.filter((f) => f.enabled).map((f) => f.id);
  });

  const sanitizeResult = await hydrateAndApplyVaultSnippets(vaultId, dirHandle);
  return { file: nextRecord, sanitizeResult };
}

export async function toggleVaultCssSnippetFile(
  vaultId: string,
  snippetId: string,
  enabled: boolean,
  dirHandle?: FileSystemDirectoryHandle | null,
): Promise<void> {
  useUserPreferencesStore.getState().updateAppearance((app) => {
    app.snippets.files = app.snippets.files.map((f) =>
      f.id === snippetId ? { ...f, enabled } : f,
    );
    app.snippets.enabled = app.snippets.files.filter((f) => f.enabled).map((f) => f.id);
  });
  await hydrateAndApplyVaultSnippets(vaultId, dirHandle);
}

export async function reorderVaultCssSnippetPriority(
  vaultId: string,
  snippetId: string,
  direction: 'up' | 'down',
  dirHandle?: FileSystemDirectoryHandle | null,
): Promise<void> {
  let changed = false;
  useUserPreferencesStore.getState().updateAppearance((app) => {
    const ordered = [...app.snippets.files].sort((a, b) => a.priority - b.priority);
    const idx = ordered.findIndex((f) => f.id === snippetId);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= ordered.length) return;
    [ordered[idx], ordered[swapIdx]] = [ordered[swapIdx], ordered[idx]];
    app.snippets.files = ordered.map((f, i) => ({ ...f, priority: i }));
    changed = true;
  });
  if (changed) {
    await hydrateAndApplyVaultSnippets(vaultId, dirHandle);
  }
}

export async function deleteVaultCssSnippetFile(
  vaultId: string,
  snippetId: string,
  dirHandle?: FileSystemDirectoryHandle | null,
): Promise<void> {
  useUserPreferencesStore.getState().updateAppearance((app) => {
    const removed = app.snippets.files.find((f) => f.id === snippetId);
    if (removed) loadedSnippetTextCache.delete(`${vaultId}:${removed.path}`);
    app.snippets.files = app.snippets.files.filter((f) => f.id !== snippetId);
    app.snippets.enabled = app.snippets.files.filter((f) => f.enabled).map((f) => f.id);
  });
  await hydrateAndApplyVaultSnippets(vaultId, dirHandle);
}

export async function hydrateAndApplyVaultSnippets(
  vaultId: string,
  dirHandle?: FileSystemDirectoryHandle | null,
): Promise<CssSanitizeResult> {
  const snippets = useUserPreferencesStore.getState().preferences.appearance.snippets;
  const files = [...snippets.files]
    .filter((f) => f.enabled)
    .sort((a, b) => a.priority - b.priority);

  const chunks: string[] = [];
  for (const file of files) {
    const content = await loadVaultCssSnippetContent(vaultId, file.path, dirHandle);
    if (content) chunks.push(content);
  }
  if (snippets.inline_css.trim()) {
    chunks.push(snippets.inline_css);
  }
  return injectScopedCssIntoDOM(chunks.join('\n\n'));
}
