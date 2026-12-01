import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT,
  ROADMAP_ROW_RE,
  buildAdrPrefixMap,
  collectShippedPhases,
  deriveReleaseStage,
  extractRelativeLinks,
  formatShippedRoadmapRow,
  getActiveDocFiles,
  getAdrFiles,
  getSpecFiles,
  parseFrontmatter,
  readChangelogEntries,
  readPackageJson,
  replaceGeneratedBlock,
  resolveDocRef,
  toPosix,
  toStringArray,
} from './lib.mjs';

function layerFor(relPath) {
  if (relPath === 'docs/README.md' || relPath === 'docs/context.md') return 'L0';
  if (
    relPath.startsWith('docs/1-product/') ||
    relPath.startsWith('docs/2-specs/') ||
    relPath.startsWith('docs/3-architecture/')
  ) {
    return 'L1';
  }
  return 'L2';
}

function buildVersionGeneratedTs(pkg, entries) {
  const version = pkg.version || '0.0.0';
  const tag = `v${version}`;
  const latestDate = entries.length > 0 && entries[entries.length - 1].date
    ? entries[entries.length - 1].date
    : '2026-11-20';
  return [
    '// GENERATED FILE — DO NOT EDIT MANUALLY. Run `npm run docs:build`.',
    "export const APP_NAME = 'Sidra' as const;",
    `export const APP_VERSION = '${version}' as const;`,
    `export const APP_GIT_TAG = '${tag}' as const;`,
    `export const APP_RELEASE_DATE = '${latestDate}' as const;`,
    '',
  ].join('\n');
}

function buildDocsIndex(activeFiles) {
  return activeFiles.map((abs) => {
    const raw = fs.readFileSync(abs, 'utf8');
    const rel = toPosix(path.relative(ROOT, abs));
    const { data } = parseFrontmatter(raw);
    const entry = {
      path: rel,
      layer: layerFor(rel),
      title: data?.title ?? path.basename(rel, '.md'),
      status: data?.status ?? 'unknown',
      updated: data?.updated ?? '',
      summary: data?.summary ?? '',
      bytes: Buffer.byteLength(raw, 'utf8'),
    };
    const dependsOn = toStringArray(data?.depends_on);
    const supersededBy = toStringArray(data?.superseded_by);
    if (dependsOn.length > 0) entry.depends_on = dependsOn;
    if (supersededBy.length > 0) entry.superseded_by = supersededBy;
    return entry;
  });
}

function buildFeaturesIndex(specFiles) {
  return specFiles.map((abs) => {
    const raw = fs.readFileSync(abs, 'utf8');
    const rel = toPosix(path.relative(ROOT, abs));
    const { data, body } = parseFrontmatter(raw);
    const acMatches = body.match(/`AC-\d+`/g) ?? [];
    return {
      id: path.basename(rel, '.md'),
      path: rel,
      title: data?.title ?? path.basename(rel, '.md'),
      domain: data?.domain ?? 'unknown',
      status: data?.status ?? 'idea',
      updated: data?.updated ?? '',
      summary: data?.summary ?? '',
      code: Array.isArray(data?.code) ? data.code : [],
      tests: Array.isArray(data?.tests) ? data.tests : [],
      decisions: Array.isArray(data?.decisions) ? data.decisions : [],
      phases: toStringArray(data?.phases),
      acCount: new Set(acMatches).size,
    };
  });
}

function buildDocsGraph(pkg, generatedAt, activeFiles, adrFiles) {
  const adrMap = buildAdrPrefixMap(adrFiles);
  const activeSet = new Set(activeFiles.map((abs) => toPosix(path.relative(ROOT, abs))));
  const nodes = {};
  const depLookup = new Map();

  for (const abs of activeFiles) {
    const raw = fs.readFileSync(abs, 'utf8');
    const rel = toPosix(path.relative(ROOT, abs));
    const dir = path.dirname(abs);
    const { data, body } = parseFrontmatter(raw);

    const resolveList = (vals) =>
      Array.from(
        new Set(
          vals
            .map((r) => resolveDocRef(r, adrMap, activeSet))
            .filter((r) => Boolean(r) && r !== rel),
        ),
      ).sort();

    const supersededBy = resolveList(toStringArray(data?.superseded_by));
    const dependsOn = resolveList(toStringArray(data?.depends_on));
    const decisions = resolveList(toStringArray(data?.decisions));
    const bodyLinks = Array.from(
      new Set(
        extractRelativeLinks(body)
          .map((l) => toPosix(path.relative(ROOT, path.resolve(dir, l))))
          .filter((r) => activeSet.has(r) && r !== rel),
      ),
    ).sort();

    const linksOut = Array.from(
      new Set([...bodyLinks, ...dependsOn, ...decisions, ...supersededBy]),
    ).sort();

    depLookup.set(rel, Array.from(new Set([...dependsOn, ...decisions])));
    nodes[rel] = {
      layer: layerFor(rel),
      status: data?.status ?? 'unknown',
      title: data?.title ?? path.basename(rel, '.md'),
      superseded_by: supersededBy,
      depends_on: dependsOn,
      links_out: linksOut,
      backlinks_in: [],
      dependents: [],
    };
  }

  const backlinksMap = new Map(Object.keys(nodes).map((k) => [k, new Set()]));
  const dependentsMap = new Map(Object.keys(nodes).map((k) => [k, new Set()]));

  for (const [src, node] of Object.entries(nodes)) {
    for (const target of node.links_out) {
      backlinksMap.get(target)?.add(src);
    }
    for (const dep of depLookup.get(src) ?? []) {
      dependentsMap.get(dep)?.add(src);
    }
  }

  let edgeCount = 0;
  for (const [rel, node] of Object.entries(nodes)) {
    node.backlinks_in = Array.from(backlinksMap.get(rel) ?? []).sort();
    node.dependents = Array.from(dependentsMap.get(rel) ?? []).sort();
    edgeCount += node.links_out.length;
  }

  return {
    version: pkg.version,
    generatedAt,
    nodeCount: Object.keys(nodes).length,
    edgeCount,
    nodes,
  };
}

function buildChangelogMd(entries) {
  const byVersion = new Map();
  for (const e of [...entries].reverse()) {
    const ver = e.version || 'v0.0.0';
    const list = byVersion.get(ver) ?? [];
    list.push(e);
    byVersion.set(ver, list);
  }

  const bodyLines = [];
  for (const [ver, list] of byVersion.entries()) {
    const date = list[0]?.date ?? '';
    bodyLines.push(`### ${ver}${date ? ` (${date})` : ''}`);
    bodyLines.push('');
    for (const item of list) {
      const areas = Array.isArray(item.area) ? item.area.join(', ') : String(item.area ?? '');
      bodyLines.push(
        `- **\`${item.type}\`** (${areas}) — ${item.summary} *(ID: \`${item.id}\`, verified: \`${item.verified}\`)*`,
      );
    }
    bodyLines.push('');
  }

  return [
    '# Sidra Changelog',
    '',
    '> GENERATED FILE — DO NOT EDIT MANUALLY. Sumber tunggal: `docs/changelog/changelog.jsonl`. Jalankan `npm run docs:build`.',
    '',
    '<!-- GENERATED:START:CHANGELOG -->',
    bodyLines.join('\n').trimEnd(),
    '<!-- GENERATED:END:CHANGELOG -->',
    '',
  ].join('\n');
}

function buildLlmsTxt(pkg, indexDocs, features) {
  const l0 = indexDocs.filter((d) => d.layer === 'L0');
  const l2 = indexDocs.filter((d) => d.layer === 'L2');
  const domainsDir = path.join(ROOT, 'src', 'domains');
  const domainCount = fs.existsSync(domainsDir)
    ? fs.readdirSync(domainsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).length
    : 13;
  const lines = [
    `# Sidra (${pkg.name} v${pkg.version})`,
    '',
    '> Local-First Visual Knowledge OS & Honest Social Knowledge Network. 5-Layer Orthogonal Taxonomy · 4-Scope Config (.sidra/config.json) · Extension SDK (@sidra/sdk).',
    '',
    '## L0 Hot Memory (Read First)',
    '- AGENTS.md — AI agent governance, 10 coding invariants, Anti-Watermelon rules, automation commands',
    ...l0.map((d) => `- ${d.path} — ${d.summary}`),
    '',
    '## L1 Canonical Product & Architecture',
    '- docs/1-product/product.md — Product Constitution v2, 7 principles, 5-layer taxonomy, 4 behavioral modes',
    '- docs/1-product/glossary.md — Canonical 5-layer dictionary & retired legacy terms',
    '- docs/1-product/roadmap.md — Release progression Fase 0–7 (v0.0.0 -> v1.0.0) & technical dependency map (SHIPPED|MANDATORY|RECOMMENDED|OPTIONAL)',
    `- docs/3-architecture/overview.md — Stack, routing, ${domainCount} active domains + central _archive/`,
    '- docs/3-architecture/data-and-security.md — SQL baseline v0.0.0, chronological migrations, RLS, 4-scope isolation',
    '- docs/_generated/graph.json — Auto-generated forward links, reverse backlinks & impact-radius graph (Docs v2.1)',
    '',
    '## L1 Feature Specs (docs/2-specs/)',
    ...features.map((f) => `- ${f.path} [${f.status}] (${f.domain}) — ${f.summary}`),
    '',
    '## L2 Engineering & Developer Guides',
    ...l2.map((d) => `- ${d.path} — ${d.summary}`),
    '',
    '## Key Automation Commands',
    '- `npm run verify` — Typecheck, Vitest, ESLint, and Docs Scorecard',
    '- `npm run docs:build` / `npm run docs:check` — Build generated artifacts & validate Scorecard',
    '- `npm run work:start -- --type <feat|exp|fix|docs|refactor|test|chore> --slug <name>`',
    '- `npm run work:ship -- --type <feat|fix|docs|refactor|test|chore> [--phase <ID>] --area <domain> [--specs <path>] --summary "..."`',
    '- `npm run exp:abort -- [--archive]` — Abort an `exp/*` branch cleanly without touching `main` or docs',
    '- `npm run release:rollback -- [--soft|--hard]` / `npm run release:squash -- --from <vX.Y.Z> ...`',
    '- `npm run release -- --type <feat|fix|docs|refactor|test|chore|exp> [--phase <ID>] --area <domain> --specs <path> --summary "..."`',
    '',
  ];
  return lines.join('\n');
}

function updateMarkerFile(relPath, markerName, newBody) {
  const abs = path.join(ROOT, relPath);
  if (!fs.existsSync(abs)) return;
  const raw = fs.readFileSync(abs, 'utf8');
  const updated = replaceGeneratedBlock(raw, markerName, newBody);
  if (!updated) {
    throw new Error(`Missing GENERATED marker "${markerName}" in ${relPath}`);
  }
  if (updated !== raw) {
    fs.writeFileSync(abs, updated, 'utf8');
  }
}

function syncRoadmapFile(shippedPhases, latestDate) {
  const abs = path.join(ROOT, 'docs', '1-product', 'roadmap.md');
  if (!fs.existsSync(abs)) {
    return { shippedCount: 0, nextActivePhase: null };
  }

  const raw = fs.readFileSync(abs, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  let content = raw;
  if (latestDate) {
    content = content.replace(
      /^(---\r?\n[\s\S]*?^updated:\s*)([^\r\n]*)/m,
      `$1${latestDate}`,
    );
  }

  const lines = content.split(/\r?\n/);
  const existing3APhases = new Set();
  const movedRows = [];
  const before3B = [];
  const sec3BLines = [];
  const after3B = [];

  let section = 'intro';
  let inFrontmatter = false;
  let last3ARowIdx = -1;
  let nextActivePhase = null;

  for (let i = 0; i < lines.length; i += 1) {
    let line = lines[i];
    if (i === 0 && line.trim() === '---') {
      inFrontmatter = true;
      before3B.push(line);
      continue;
    }
    if (inFrontmatter) {
      if (line.trim() === '---') inFrontmatter = false;
      before3B.push(line);
      continue;
    }

    if (/^##\s+2\./.test(line)) section = 'sec2';
    else if (/^###\s+3A\./.test(line)) section = 'sec3a';
    else if (/^###\s+3B\./.test(line)) section = 'sec3b';
    else if (/^##\s+3\./.test(line)) section = 'sec3';
    else if (/^##\s+4\./.test(line)) section = 'sec4';
    else if (/^##\s+5\./.test(line)) section = 'sec5';

    if (section === 'intro' || section === 'sec3') {
      before3B.push(line);
      continue;
    }

    if (section === 'sec2') {
      for (const phaseId of shippedPhases.keys()) {
        if (line.includes(`P${phaseId}[`)) {
          const nodeRe = new RegExp(
            `(P${phaseId}\\[[^\\]]*?)\\((?:MANDATORY|RECOMMENDED|OPTIONAL)(\\s*·\\s*[^)]+)?\\)`,
            'g',
          );
          line = line.replace(
            nodeRe,
            (_, prefix, suffix) => `${prefix}(SHIPPED${suffix ?? ''})`,
          );
        }
      }
      before3B.push(line);
      continue;
    }

    if (section === 'sec3a') {
      const m = line.match(ROADMAP_ROW_RE);
      if (m) {
        const pid = m[2].trim();
        existing3APhases.add(pid);
        if (shippedPhases.has(pid)) {
          line = formatShippedRoadmapRow(line, shippedPhases.get(pid));
        }
        before3B.push(line);
        last3ARowIdx = before3B.length - 1;
      } else {
        before3B.push(line);
      }
      continue;
    }

    if (section === 'sec3b') {
      const m = line.match(ROADMAP_ROW_RE);
      if (m) {
        const pid = m[2].trim();
        if (shippedPhases.has(pid)) {
          if (!existing3APhases.has(pid)) {
            movedRows.push(formatShippedRoadmapRow(line, shippedPhases.get(pid)));
            existing3APhases.add(pid);
          }
          continue;
        }
        if (!nextActivePhase) {
          const cleanVer = m[3].trim().replace(/[`*]/g, '');
          nextActivePhase = { id: pid, version: cleanVer };
        }
      }
      sec3BLines.push(line);
      continue;
    }

    if (section === 'sec4') {
      for (const [phaseId, shippedVer] of shippedPhases.entries()) {
        const verToken = shippedVer.startsWith('v') ? shippedVer : `v${shippedVer}`;
        const bulletRe = new RegExp(
          `^(- \\*\\*\\\`${phaseId}\\\` \\(\\\`)([^\\\`]+)(\\\`(?:\\s*·\\s*\\\`SHIPPED\\\`)?\\):\\*\\*)(.*)$`,
        );
        const bm = line.match(bulletRe);
        if (bm) {
          line = `- **\`${phaseId}\` (\`${verToken}\` · \`SHIPPED\`):**${bm[4]}`;
          break;
        }
      }
    }

    after3B.push(line);
  }

  if (movedRows.length > 0 && last3ARowIdx !== -1) {
    before3B.splice(last3ARowIdx + 1, 0, ...movedRows);
  }

  const nextContent = [...before3B, ...sec3BLines, ...after3B].join(eol);
  if (nextContent !== raw) {
    fs.writeFileSync(abs, nextContent, 'utf8');
  }

  return {
    shippedCount: existing3APhases.size,
    nextActivePhase,
  };
}

function syncContextMetadata({ version, stage, updated }) {
  const abs = path.join(ROOT, 'docs', 'context.md');
  if (!fs.existsSync(abs)) return;
  const raw = fs.readFileSync(abs, 'utf8');
  let next = raw;
  if (version) next = next.replace(/^version:\s*.*$/m, `version: ${version}`);
  if (stage) next = next.replace(/^stage:\s*.*$/m, `stage: ${stage}`);
  if (updated) next = next.replace(/^updated:\s*.*$/m, `updated: ${updated}`);
  if (next !== raw) {
    fs.writeFileSync(abs, next, 'utf8');
  }
}

export function buildAllDocsArtifacts() {
  const pkg = readPackageJson();
  const entries = readChangelogEntries();
  const specFiles = getSpecFiles();
  const adrFiles = getAdrFiles();
  const features = buildFeaturesIndex(specFiles);
  const shippedPhases = collectShippedPhases(entries);

  const latestChangelogDate =
    entries.length > 0 && entries[entries.length - 1].date
      ? entries[entries.length - 1].date
      : '2026-11-22';
  const activeStage = deriveReleaseStage(pkg.version);

  // 1. Sync Roadmap DAG, 3A/3B rows, Section 4 bullets & generated feature table
  const roadmapSync = syncRoadmapFile(shippedPhases, latestChangelogDate);
  const roadmapRows = [
    '| Spec | Fase | Domain | Status | Ringkasan |',
    '| :--- | :---: | :--- | :---: | :--- |',
    ...features.map((f) => {
      const phaseCell = f.phases.length ? f.phases.map((p) => `\`${p}\``).join(', ') : '—';
      return `| [\`${f.id}\`](../2-specs/${f.id}.md) | ${phaseCell} | \`${f.domain}\` | \`${f.status}\` | ${f.summary} |`;
    }),
  ].join('\n');
  updateMarkerFile('docs/1-product/roadmap.md', 'FEATURE_STATUS_TABLE', roadmapRows);

  // 2. Sync docs/context.md frontmatter stage/version/date & generated ACTIVE_METRICS
  syncContextMetadata({
    version: pkg.version,
    stage: activeStage,
    updated: latestChangelogDate,
  });
  const counts = features.reduce((acc, f) => {
    acc[f.status] = (acc[f.status] ?? 0) + 1;
    return acc;
  }, {});
  const nextLabel = roadmapSync.nextActivePhase
    ? `\`${roadmapSync.nextActivePhase.id}\` (\`${roadmapSync.nextActivePhase.version}\`)`
    : 'GA Complete';
  const metricsBody = [
    `- **App Version:** \`${pkg.version}\` (\`v${pkg.version}\`) · **Stage:** \`${activeStage}\``,
    `- **Roadmap Progress:** ${roadmapSync.shippedCount} shipped phases · **Next Active Phase:** ${nextLabel}`,
    `- **Specs Indexed:** ${features.length} specs (${counts.done ?? 0} done, ${counts.partial ?? 0} partial, ${counts.planned ?? 0} planned, ${counts.idea ?? 0} idea)`,
  ].join('\n');
  updateMarkerFile('docs/context.md', 'ACTIVE_METRICS', metricsBody);

  // 3. Re-index fresh active docs & emit generated JSON / Markdown artifacts
  const activeFiles = getActiveDocFiles();
  const indexDocs = buildDocsIndex(activeFiles);

  const genDir = path.join(ROOT, 'docs', '_generated');
  fs.mkdirSync(genDir, { recursive: true });
  fs.mkdirSync(path.join(ROOT, 'src', 'global', 'config'), { recursive: true });
  fs.mkdirSync(path.join(ROOT, 'docs', 'changelog'), { recursive: true });

  fs.writeFileSync(
    path.join(ROOT, 'src', 'global', 'config', 'version.generated.ts'),
    buildVersionGeneratedTs(pkg, entries),
    'utf8',
  );

  const graph = buildDocsGraph(pkg, latestChangelogDate, activeFiles, adrFiles);

  fs.writeFileSync(
    path.join(genDir, 'index.json'),
    JSON.stringify({ version: pkg.version, generatedAt: latestChangelogDate, count: indexDocs.length, docs: indexDocs }, null, 2) + '\n',
    'utf8',
  );

  fs.writeFileSync(
    path.join(genDir, 'features.json'),
    JSON.stringify({ version: pkg.version, count: features.length, features }, null, 2) + '\n',
    'utf8',
  );

  fs.writeFileSync(
    path.join(genDir, 'graph.json'),
    JSON.stringify(graph, null, 2) + '\n',
    'utf8',
  );

  fs.writeFileSync(
    path.join(ROOT, 'docs', 'changelog', 'CHANGELOG.md'),
    buildChangelogMd(entries),
    'utf8',
  );

  fs.writeFileSync(
    path.join(ROOT, 'llms.txt'),
    buildLlmsTxt(pkg, indexDocs, features),
    'utf8',
  );

  return { pkg, entries, indexDocs, features, graph, roadmapSync };
}

const isDirect =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  toPosix(process.argv[1] || '').endsWith('scripts/docs/build.mjs');

if (isDirect) {
  const res = buildAllDocsArtifacts();
  console.log(
    `[docs:build] Built version.generated.ts (v${res.pkg.version}), index.json (${res.indexDocs.length} docs), features.json (${res.features.length} specs), graph.json (${res.graph.nodeCount} nodes, ${res.graph.edgeCount} edges), CHANGELOG.md, llms.txt, roadmap, context.`,
  );
}
