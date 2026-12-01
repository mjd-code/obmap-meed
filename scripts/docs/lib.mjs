import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const ROOT = process.cwd();

export function toPosix(p) {
  return p.replace(/\\/g, '/');
}

export function walkFiles(dir, predicate = () => true, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === '.git' || ent.name === 'dist') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      walkFiles(full, predicate, acc);
    } else if (predicate(full)) {
      acc.push(full);
    }
  }
  return acc;
}

function unquote(val) {
  const s = val.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

/** Parses simple YAML frontmatter supporting scalars, inline arrays, and multiline dash arrays. */
export function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { data: null, body: raw, rawBlock: '' };

  const block = match[1];
  const body = raw.slice(match[0].length);
  const data = {};
  let currentKey = null;

  for (const rawLine of block.split(/\r?\n/)) {
    const line = rawLine.trimEnd();
    if (!line.trim() || line.trim().startsWith('#')) continue;

    const listMatch = line.match(/^\s+-\s+(.*)$/);
    if (listMatch && currentKey) {
      if (!Array.isArray(data[currentKey])) data[currentKey] = [];
      data[currentKey].push(unquote(listMatch[1]));
      continue;
    }

    const kvMatch = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kvMatch) {
      currentKey = kvMatch[1];
      const val = kvMatch[2].trim();
      if (val === '') {
        data[currentKey] = [];
      } else if (val.startsWith('[') && val.endsWith(']')) {
        const inner = val.slice(1, -1).trim();
        data[currentKey] = inner
          ? inner.split(',').map((item) => unquote(item)).filter(Boolean)
          : [];
      } else {
        data[currentKey] = unquote(val);
      }
    }
  }

  return { data, body, rawBlock: block };
}

export function getActiveDocFiles() {
  const docsDir = path.join(ROOT, 'docs');
  return walkFiles(docsDir, (f) => {
    if (!f.endsWith('.md')) return false;
    const rel = toPosix(path.relative(docsDir, f));
    return (
      !rel.startsWith('_archive/') &&
      !rel.startsWith('changelog/') &&
      !rel.startsWith('_generated/')
    );
  }).sort();
}

export function getSpecFiles() {
  const specsDir = path.join(ROOT, 'docs', '2-specs');
  return walkFiles(
    specsDir,
    (f) => f.endsWith('.md') && path.basename(f) !== '_template.md',
  ).sort();
}

export function getAdrFiles() {
  const decDir = path.join(ROOT, 'docs', '3-architecture', 'decisions');
  return walkFiles(
    decDir,
    (f) => f.endsWith('.md') && /^\d{4}-/.test(path.basename(f)),
  ).sort();
}

export function getArchivedV1Files() {
  const v1Dir = path.join(ROOT, '_archive', 'docs', 'v1');
  return walkFiles(v1Dir).sort();
}

export function replaceGeneratedBlock(raw, markerName, newBody) {
  const startTag = `<!-- GENERATED:START:${markerName} -->`;
  const endTag = `<!-- GENERATED:END:${markerName} -->`;
  const startIdx = raw.indexOf(startTag);
  const endIdx = raw.indexOf(endTag);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) return null;
  const before = raw.slice(0, startIdx + startTag.length);
  const after = raw.slice(endIdx);
  return `${before}\n${newBody.trimEnd()}\n${after}`;
}

export function readPackageJson() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
}

export function readChangelogEntries() {
  const jsonlPath = path.join(ROOT, 'docs', 'changelog', 'changelog.jsonl');
  if (!fs.existsSync(jsonlPath)) return [];
  const lines = fs
    .readFileSync(jsonlPath, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.map((line, i) => {
    try {
      return JSON.parse(line);
    } catch (err) {
      throw new Error(`Invalid JSON on line ${i + 1} of docs/changelog/changelog.jsonl: ${err.message}`);
    }
  });
}

export function runGit(cmd) {
  return execSync(cmd, { cwd: ROOT, encoding: 'utf8' }).trim();
}

export function toStringArray(val) {
  if (Array.isArray(val)) return val.map((v) => String(v ?? '').trim()).filter(Boolean);
  if (typeof val === 'string' && val.trim()) return [val.trim()];
  return [];
}

export function extractRelativeLinks(mdBody) {
  const cleaned = mdBody
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\r\n]+`/g, '');
  const links = [];
  const regex = /\[[^\]]*\]\(([^)]+)\)/g;
  let m;
  while ((m = regex.exec(cleaned)) !== null) {
    const raw = m[1].trim();
    if (
      !raw ||
      raw.startsWith('#') ||
      /^https?:\/\//i.test(raw) ||
      raw.startsWith('mailto:') ||
      raw.startsWith('file://')
    ) {
      continue;
    }
    const noAnchor = raw.split('#')[0].split('?')[0];
    if (noAnchor) links.push(noAnchor);
  }
  return links;
}

export function buildAdrPrefixMap(adrFiles) {
  const map = new Map();
  for (const abs of adrFiles) {
    const rel = toPosix(path.relative(ROOT, abs));
    const prefix = path.basename(abs).slice(0, 4);
    map.set(prefix, rel);
  }
  return map;
}

export const STRICT_PHASE_ID_RE = /^\d+[A-Z]$/;

export const ROADMAP_ROW_RE =
  /^(\|\s*`([^`]+)`\s*\|\s*)([^|]+?)(\s*\|\s*[^|]+?\s*\|\s*)([^|]+?)(\s*\|\s*[\s\S]*)$/;

export function deriveReleaseStage(version) {
  const m = String(version ?? '').trim().match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!m) return 'stage_2_community_beta';
  const major = Number(m[1]);
  const minor = Number(m[2]);
  const patch = Number(m[3]);
  if (major === 0 && (minor < 3 || (minor === 3 && patch === 0))) {
    return 'stage_1_partner';
  }
  if (major === 0 && minor < 6) {
    return 'stage_2_community_beta';
  }
  return 'stage_3_commercial_ga';
}

export function collectShippedPhases(entries = []) {
  const shipped = new Map();
  for (const e of entries) {
    if (!e || typeof e !== 'object') continue;
    const ver = typeof e.version === 'string' && e.version.trim() ? e.version.trim() : '';
    if (!ver) continue;

    const explicit = [];
    if (typeof e.phase === 'string' && STRICT_PHASE_ID_RE.test(e.phase.trim())) {
      explicit.push(e.phase.trim());
    }
    if (Array.isArray(e.phases)) {
      for (const p of e.phases) {
        const clean = String(p ?? '').trim();
        if (STRICT_PHASE_ID_RE.test(clean)) explicit.push(clean);
      }
    }

    const targets =
      explicit.length > 0
        ? explicit
        : [...String(e.summary ?? '').matchAll(/\b[Ff]ase\s+(\d+[A-Z])\b/g)].map((m) => m[1]);

    for (const phaseId of targets) {
      shipped.set(phaseId, ver);
    }
  }
  return shipped;
}

export function formatShippedRoadmapRow(line, shippedVersion) {
  const m = line.match(ROADMAP_ROW_RE);
  if (!m) return line;
  const verToken = shippedVersion.startsWith('v') ? shippedVersion : `v${shippedVersion}`;
  return `${m[1]}\`${verToken}\`${m[4]}**\`SHIPPED\`** (\`done\`)${m[6]}`;
}

export function extractRoadmapSection3Rows(roadmapRaw) {
  const errs = [];
  const rowsByPhase = new Map();
  if (!roadmapRaw) return { rowsByPhase, errs };

  const sec3Match = roadmapRaw.match(/^##\s+3\./m);
  const sec4Match = roadmapRaw.match(/^##\s+4\./m);
  if (!sec3Match || !sec4Match || sec4Match.index <= sec3Match.index) {
    errs.push('[Traceability] Missing "## 3." .. "## 4." master phase table section in docs/1-product/roadmap.md');
    return { rowsByPhase, errs };
  }

  const section3 = roadmapRaw.slice(sec3Match.index, sec4Match.index);
  for (const rawLine of section3.split(/\r?\n/)) {
    const m = rawLine.match(ROADMAP_ROW_RE);
    if (!m) continue;
    const id = m[2].trim();
    if (!STRICT_PHASE_ID_RE.test(id)) {
      errs.push(`[Traceability] Invalid Fase ID "${id}" in docs/1-product/roadmap.md (expected /^\\d+[A-Z]$/)`);
    } else if (rowsByPhase.has(id)) {
      errs.push(`[Traceability] Duplicate Fase ID "${id}" in docs/1-product/roadmap.md`);
    } else {
      const versionCell = m[3].trim();
      const tierCell = m[5].trim();
      const isShippedDone =
        /\*\*`SHIPPED`\*\*/.test(tierCell) && /\(`done`\)/.test(tierCell);
      rowsByPhase.set(id, {
        phaseId: id,
        versionCell,
        tierCell,
        isShippedDone,
        line: rawLine,
      });
    }
  }
  if (rowsByPhase.size === 0) {
    errs.push('[Traceability] No Fase ID rows found in Section 3 of docs/1-product/roadmap.md');
  }
  return { rowsByPhase, errs };
}

export function resolveDocRef(ref, adrMap, activeSet) {
  const raw = String(ref ?? '').trim();
  if (!raw) return null;
  const adrMatch = raw.match(/^(?:ADR-)?(\d{1,4})$/i);
  if (adrMatch) {
    const key = adrMatch[1].padStart(4, '0');
    return adrMap.get(key) ?? null;
  }
  if (!raw.includes('/') && !raw.endsWith('.md')) {
    const specPath = `docs/2-specs/${raw}.md`;
    if (activeSet.has(specPath)) return specPath;
  }
  const normalized = toPosix(raw).replace(/^\.\//, '');
  return activeSet.has(normalized) ? normalized : null;
}
