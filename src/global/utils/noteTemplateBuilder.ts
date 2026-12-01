/**
 * Unified Level 1 Note Template Engine (`Wave 2B · v0.2.2`, `ADR-0028`).
 *
 * Lives in `src/global/utils/` so Editor, Settings, and Workspace consume it with
 * zero cross-domain circular dependencies (`ADR-0029`).
 */

import { SIDRA_TEMPLATES_REL_DIR } from "@/global/config/sidraPaths";
import { getDomainPort, resolveDomainPort } from "@/global/utils/domainPorts";
import {
  coerceValue,
  parseFrontmatter,
  splitDocument,
  writeFrontmatter,
} from "@/global/utils/frontmatter";
import type { FrontmatterProperty, FrontmatterPropertyType } from "@/global/types/editor.types";

export const SOURCE_TIER_OPTIONS = ["primary", "practitioner", "secondary"] as const;
export type SourceTier = (typeof SOURCE_TIER_OPTIONS)[number];

export interface NoteTemplateDefinition {
  id: string;
  label: string;
  mode: "freeform" | "atlas" | "studio" | "study";
  category?: "core" | "epistemic";
  description: string;
  relPath: string;
  markdown: string;
  builtIn?: boolean;
}

export interface NoteTemplateVariables {
  title: string;
  date?: string;
  mode?: string;
  author?: string;
}

export interface NoteTemplateSchemaInput {
  default_template: string;
  required_yaml: string[];
  epistemic_stages: string[];
}

export const BUILT_IN_NOTE_TEMPLATES: readonly NoteTemplateDefinition[] = [
  {
    id: "atomic-note",
    label: "Atomic Note (Freeform)",
    mode: "freeform",
    description: "Catatan atomik ringkas dengan tautan asosiatif untuk mode Freeform.",
    relPath: `${SIDRA_TEMPLATES_REL_DIR}/atomic-note.md`,
    builtIn: true,
    markdown: [
      "---",
      "title: \"{{title}}\"",
      "created: \"{{date}}\"",
      "template: atomic-note",
      "mode: \"{{mode}}\"",
      "author: \"{{author}}\"",
      "epistemic_status: seedling",
      "tags:",
      "  - atomic",
      "---",
      "",
      "# {{title}}",
      "",
      "## Gagasan Inti",
      "Tuliskan satu ide atomik secara jernih pada tanggal {{date}} (mode: `{{mode}}`).",
      "",
      "## Tautan Terkait",
      "- [[]]",
      "",
    ].join("\n"),
  },
  {
    id: "argument-claim",
    label: "Argument Claim & Evidence (Atlas)",
    mode: "atlas",
    description: "Peta klaim, premis pendukung, dan bukti literatur untuk mode Atlas.",
    relPath: `${SIDRA_TEMPLATES_REL_DIR}/argument-claim.md`,
    builtIn: true,
    markdown: [
      "---",
      "title: \"{{title}}\"",
      "created: \"{{date}}\"",
      "template: argument-claim",
      "mode: \"{{mode}}\"",
      "author: \"{{author}}\"",
      "epistemic_status: budding",
      "claim_type: claim",
      "tags:",
      "  - atlas",
      "  - claim",
      "---",
      "",
      "# {{title}}",
      "",
      "## Rumusan Klaim (Thesis / Claim)",
      "Rumuskan tesis atau klaim utama yang dapat diuji.",
      "",
      "## Bukti & Premis Pendukung",
      "- Bukti primer: [[]]",
      "",
      "## Kontra-Argumen & Batasan",
      "- Pertanyaan terbuka: [[]]",
      "",
    ].join("\n"),
  },
  {
    id: "longform-essay",
    label: "Longform Essay & Publication (Studio)",
    mode: "studio",
    description: "Naskah esai/monograf panjang siap publikasi dengan sitasi di mode Studio.",
    relPath: `${SIDRA_TEMPLATES_REL_DIR}/longform-essay.md`,
    builtIn: true,
    markdown: [
      "---",
      "title: \"{{title}}\"",
      "created: \"{{date}}\"",
      "template: longform-essay",
      "mode: \"{{mode}}\"",
      "author: \"{{author}}\"",
      "status: draft",
      "epistemic_status: budding",
      "license: CC BY-SA 4.0",
      "tags:",
      "  - studio",
      "  - publication",
      "---",
      "",
      "# {{title}}",
      "",
      "> Abstrak ringkas naskah oleh {{author}} ({{date}}).",
      "",
      "## 1. Pendahuluan",
      "",
      "## 2. Pembahasan Utama",
      "",
      "## 3. Kesimpulan & Daftar Pustaka",
      "",
    ].join("\n"),
  },
  {
    id: "modul-silabus",
    label: "Study Module / RPS (Study)",
    mode: "study",
    description: "Modul pembelajaran bertingkat dengan prasyarat dan checkpoint kuis untuk mode Study.",
    relPath: `${SIDRA_TEMPLATES_REL_DIR}/modul-silabus.md`,
    builtIn: true,
    markdown: [
      "---",
      "title: \"{{title}}\"",
      "created: \"{{date}}\"",
      "template: modul-silabus",
      "mode: \"{{mode}}\"",
      "author: \"{{author}}\"",
      "academy_level: rps",
      "lms_status: available",
      "epistemic_status: evergreen",
      "prerequisites: []",
      "tags:",
      "  - study",
      "  - rps",
      "---",
      "",
      "# {{title}}",
      "",
      "## Capaian Pembelajaran",
      "Setelah menyelesaikan modul ini pada mode `{{mode}}`, pembelajar mampu:",
      "1. Memahami konsep dasar {{title}}.",
      "",
      "## Materi & Instruksi Praktik",
      "",
      "## Checkpoint Evaluasi",
      "- Pertanyaan prasyarat: ...",
      "",
    ].join("\n"),
  },
  {
    id: "assumption-ledger",
    label: "Assumption Ledger (Epistemic)",
    mode: "atlas",
    category: "epistemic",
    description: "Audit asumsi tersembunyi, kondisi falsifikasi, dan revisi klaim secara jujur.",
    relPath: `${SIDRA_TEMPLATES_REL_DIR}/assumption-ledger.md`,
    builtIn: true,
    markdown: [
      "---",
      "title: \"{{title}}\"",
      "created: \"{{date}}\"",
      "template: assumption-ledger",
      "mode: \"{{mode}}\"",
      "author: \"{{author}}\"",
      "source_tier: practitioner",
      "confidence: medium",
      "tags:",
      "  - assumption-ledger",
      "  - epistemic",
      "---",
      "",
      "# {{title}}",
      "",
      "## Core Assumptions",
      "- Premis utama yang mendasari klaim:",
      "",
      "## Falsification Criteria",
      "- Kondisi nyata yang akan menggugurkan asumsi ini:",
      "",
      "## Evidence & Revisions",
      "- [[Supporting Source]]",
      "",
    ].join("\n"),
  },
  {
    id: "field-notes",
    label: "Field Notes (Epistemic)",
    mode: "freeform",
    category: "epistemic",
    description: "Catat observasi lapangan mentah sebelum disintesis menjadi klaim formal.",
    relPath: `${SIDRA_TEMPLATES_REL_DIR}/field-notes.md`,
    builtIn: true,
    markdown: [
      "---",
      "title: \"{{title}}\"",
      "created: \"{{date}}\"",
      "template: field-notes",
      "mode: \"{{mode}}\"",
      "author: \"{{author}}\"",
      "source_tier: primary",
      "tags:",
      "  - field-notes",
      "  - observation",
      "---",
      "",
      "# {{title}}",
      "",
      "## Observation Context",
      "- Waktu, lokasi, dan konteks pengamatan langsung:",
      "",
      "## Raw Observations",
      "- Catatan mentah tanpa interpretasi berlebih:",
      "",
      "## Open Questions",
      "- Pertanyaan lanjutan untuk ditelusuri:",
      "",
    ].join("\n"),
  },
  {
    id: "struggle-log",
    label: "Struggle Log (Epistemic)",
    mode: "study",
    category: "epistemic",
    description: "Dokumentasikan hambatan belajar nyata beserta terobosannya (Proof-of-Work).",
    relPath: `${SIDRA_TEMPLATES_REL_DIR}/struggle-log.md`,
    builtIn: true,
    markdown: [
      "---",
      "title: \"{{title}}\"",
      "created: \"{{date}}\"",
      "template: struggle-log",
      "mode: \"{{mode}}\"",
      "author: \"{{author}}\"",
      "source_tier: practitioner",
      "tags:",
      "  - struggle-log",
      "  - process",
      "---",
      "",
      "# {{title}}",
      "",
      "## Struggle Log",
      "- Initial confusion on core concept -> Verified resolution after reproducing worked example",
      "",
      "## Breakthrough Synthesis",
      "- Ringkas model mental yang benar setelah mengatasi kebuntuan:",
      "",
    ].join("\n"),
  },
  {
    id: "trade-off-matrix",
    label: "Trade-Off Matrix (Epistemic)",
    mode: "atlas",
    category: "epistemic",
    description: "Bandingkan opsi desain secara eksplisit beserta biaya, manfaat, & syarat revisi.",
    relPath: `${SIDRA_TEMPLATES_REL_DIR}/trade-off-matrix.md`,
    builtIn: true,
    markdown: [
      "---",
      "title: \"{{title}}\"",
      "created: \"{{date}}\"",
      "template: trade-off-matrix",
      "mode: \"{{mode}}\"",
      "author: \"{{author}}\"",
      "source_tier: practitioner",
      "tags:",
      "  - trade-off-matrix",
      "  - decision",
      "---",
      "",
      "# {{title}}",
      "",
      "## Decision Context",
      "- Masalah keputusan dan batasan utama:",
      "",
      "## Options & Trade-Offs",
      "| Option | Strengths | Costs / Risks | Reversibility |",
      "| :--- | :--- | :--- | :--- |",
      "| Option A | ... | ... | High |",
      "| Option B | ... | ... | Medium |",
      "",
      "## Chosen Path & Revisit Trigger",
      "- Jalur dipilih & sinyal yang memicu evaluasi ulang:",
      "",
    ].join("\n"),
  },
  {
    id: "anti-pattern-vault",
    label: "Anti-Pattern Vault (Epistemic)",
    mode: "atlas",
    category: "epistemic",
    description: "Rekam jebakan berulang, akar kegagalan mekanis, dan pola aman penggantinya.",
    relPath: `${SIDRA_TEMPLATES_REL_DIR}/anti-pattern-vault.md`,
    builtIn: true,
    markdown: [
      "---",
      "title: \"{{title}}\"",
      "created: \"{{date}}\"",
      "template: anti-pattern-vault",
      "mode: \"{{mode}}\"",
      "author: \"{{author}}\"",
      "source_tier: practitioner",
      "tags:",
      "  - anti-pattern",
      "  - failure-mode",
      "---",
      "",
      "# {{title}}",
      "",
      "## Failure Pattern",
      "- Gejala kegagalan atau jalan pintas yang menyesatkan:",
      "",
      "## Root Mechanism",
      "- Mengapa pola ini tampak masuk akal di awal tetapi rapuh:",
      "",
      "## Safe Alternative",
      "- Pola kerja tangguh yang terbukti aman:",
      "",
    ].join("\n"),
  },
  {
    id: "source-provenance",
    label: "Source Provenance (Epistemic)",
    mode: "studio",
    category: "epistemic",
    description: "Katalog asal rujukan, lisensi, tanggal ambil, & status verifikasi kutipan.",
    relPath: `${SIDRA_TEMPLATES_REL_DIR}/source-provenance.md`,
    builtIn: true,
    markdown: [
      "---",
      "title: \"{{title}}\"",
      "created: \"{{date}}\"",
      "template: source-provenance",
      "mode: \"{{mode}}\"",
      "author: \"{{author}}\"",
      "source_tier: primary",
      "source_url: \"\"",
      "retrieved_at: \"{{date}}\"",
      "license: \"\"",
      "tags:",
      "  - source-provenance",
      "  - bibliography",
      "---",
      "",
      "# {{title}}",
      "",
      "## Citation & Origin",
      "- Pengarang / institusi asal dan konteks publikasi:",
      "",
      "## Verification Notes",
      "- Pemeriksaan keaslian kutipan, edisi, dan jangkar halaman:",
      "",
      "## Linked Claims",
      "- [[Derived Claim Note]]",
      "",
    ].join("\n"),
  },
] as const;

const inMemoryVaultTemplates = new Map<string, Map<string, NoteTemplateDefinition>>();

function getOrCreateVaultTemplateMap(vaultId: string): Map<string, NoteTemplateDefinition> {
  const key = vaultId || "__default__";
  let map = inMemoryVaultTemplates.get(key);
  if (!map) {
    map = new Map<string, NoteTemplateDefinition>();
    for (const tpl of BUILT_IN_NOTE_TEMPLATES) {
      map.set(tpl.id, { ...tpl });
    }
    inMemoryVaultTemplates.set(key, map);
  }
  return map;
}

export function normalizeTemplateId(raw: string): string {
  return (
    raw
      .trim()
      .toLowerCase()
      .replace(/\.md$/i, "")
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "") || "custom-template"
  );
}

/**
 * Interpolate `{{title}}`, `{{date}}`, `{{mode}}`, and `{{author}}` across both
 * YAML frontmatter and Markdown body (`AC-1` of `templates-and-i18n.md`).
 */
export function interpolateNoteTemplate(
  rawTemplateMarkdown: string,
  vars: NoteTemplateVariables,
): string {
  const cleanTitle = vars.title.replace(/\.md$/i, "").trim() || "Untitled Note";
  const cleanDate = vars.date?.trim() || new Date().toISOString().slice(0, 10);
  const rawMode = (vars.mode?.trim() || "freeform").toLowerCase();
  const cleanMode = rawMode === "academy" ? "study" : rawMode;
  const cleanAuthor = vars.author?.trim() || "@sidra.user";

  return rawTemplateMarkdown
    .replace(/\{\{\s*title\s*\}\}/gi, cleanTitle)
    .replace(/\{\{\s*date\s*\}\}/gi, cleanDate)
    .replace(/\{\{\s*mode\s*\}\}/gi, cleanMode)
    .replace(/\{\{\s*author\s*\}\}/gi, cleanAuthor);
}

/** Synchronously list all `.sidra/templates/*.md` definitions available for a vault. */
export function listVaultNoteTemplatesSync(vaultId?: string | null): NoteTemplateDefinition[] {
  const map = getOrCreateVaultTemplateMap(vaultId || "__default__");
  return Array.from(map.values());
}

/** Retrieve a single `.sidra/templates/<id>.md` definition (falls back to `atomic-note`). */
export function getVaultNoteTemplateSync(
  templateId?: string | null,
  vaultId?: string | null,
): NoteTemplateDefinition {
  const map = getOrCreateVaultTemplateMap(vaultId || "__default__");
  const cleanId = templateId ? normalizeTemplateId(templateId) : "atomic-note";
  return map.get(cleanId) ?? map.get("atomic-note") ?? BUILT_IN_NOTE_TEMPLATES[0];
}

/** Register or update a `.sidra/templates/<id>.md` template in memory and persist to `.sidra/` bundle. */
export async function upsertVaultNoteTemplate(params: {
  vaultId?: string | null;
  id: string;
  label?: string;
  mode?: "freeform" | "atlas" | "studio" | "study";
  description?: string;
  markdown: string;
  rootHandle?: FileSystemDirectoryHandle | null;
}): Promise<NoteTemplateDefinition> {
  const cleanId = normalizeTemplateId(params.id);
  const vaultKey = params.vaultId || "__default__";
  const map = getOrCreateVaultTemplateMap(vaultKey);
  const existing = map.get(cleanId);
  const relPath = `${SIDRA_TEMPLATES_REL_DIR}/${cleanId}.md`;

  const definition: NoteTemplateDefinition = {
    id: cleanId,
    label: params.label?.trim() || existing?.label || cleanId,
    mode: params.mode ?? existing?.mode ?? "freeform",
    description: params.description?.trim() || existing?.description || `Template .sidra/${relPath}`,
    relPath,
    markdown: params.markdown,
    builtIn: existing?.builtIn ?? false,
  };
  map.set(cleanId, definition);

  if (params.vaultId) {
    try {
      const bundle = getDomainPort("bundle") ?? (await resolveDomainPort("bundle"));
      await bundle?.saveTextAsset(params.vaultId, relPath, params.markdown, params.rootHandle);
    } catch {
      // Keep in-memory template registration active even when IndexedDB is unavailable in unit tests
    }
  }

  return definition;
}

/** Remove a custom `.sidra/templates/<id>.md` template (or reset a built-in template to default). */
export async function deleteVaultNoteTemplate(
  templateId: string,
  vaultId?: string | null,
): Promise<void> {
  const cleanId = normalizeTemplateId(templateId);
  const vaultKey = vaultId || "__default__";
  const map = getOrCreateVaultTemplateMap(vaultKey);
  const builtIn = BUILT_IN_NOTE_TEMPLATES.find((t) => t.id === cleanId);
  if (builtIn) {
    map.set(cleanId, { ...builtIn });
  } else {
    map.delete(cleanId);
  }
  if (vaultId) {
    try {
      const bundle = getDomainPort("bundle") ?? (await resolveDomainPort("bundle"));
      await bundle?.deleteBundleAsset?.(vaultId, `${SIDRA_TEMPLATES_REL_DIR}/${cleanId}.md`);
    } catch {
      // Ignore storage cleanup errors in memory-only environments
    }
  }
}

/** Seed all 4 built-in `.sidra/templates/*.md` files into a vault's `.sidra/templates/` bundle. */
export async function seedDefaultVaultTemplatesToBundle(
  vaultId: string,
  rootHandle?: FileSystemDirectoryHandle | null,
): Promise<string[]> {
  const map = getOrCreateVaultTemplateMap(vaultId);
  const written: string[] = [];
  const bundle = getDomainPort("bundle") ?? (await resolveDomainPort("bundle"));
  if (!bundle) return written;

  for (const tpl of map.values()) {
    await bundle.saveTextAsset(vaultId, tpl.relPath, tpl.markdown, rootHandle);
    written.push(tpl.relPath);
  }
  return written;
}

/** Hydrate custom `.sidra/templates/*.md` files from `SidraAssetsDB` into the template registry. */
export async function hydrateVaultTemplatesFromBundle(
  vaultId: string,
): Promise<NoteTemplateDefinition[]> {
  const map = getOrCreateVaultTemplateMap(vaultId);
  try {
    const bundle = getDomainPort("bundle") ?? (await resolveDomainPort("bundle"));
    const entries = (await bundle?.listVaultBundle?.(vaultId, `${SIDRA_TEMPLATES_REL_DIR}/`)) ?? [];
    for (const entry of entries) {
      if (!entry.path.endsWith(".md") || !entry.text) continue;
      const fileName = entry.path.slice(`${SIDRA_TEMPLATES_REL_DIR}/`.length);
      const id = normalizeTemplateId(fileName);
      const existing = map.get(id);
      map.set(id, {
        id,
        label: existing?.label ?? id,
        mode: existing?.mode ?? "freeform",
        category: existing?.category,
        description: existing?.description ?? `Template .sidra/${entry.path}`,
        relPath: entry.path,
        markdown: entry.text,
        builtIn: existing?.builtIn ?? false,
      });
    }
  } catch {
    // Fallback to built-in templates if bundle listing is unavailable
  }
  return Array.from(map.values());
}

export function resetNoteTemplatesForTesting(): void {
  inMemoryVaultTemplates.clear();
}

function inferTypeForRequiredKey(key: string): FrontmatterPropertyType {
  switch (key.toLowerCase()) {
    case "tags":
      return "tags";
    case "prerequisites":
    case "aliases":
    case "cssclasses":
      return "list";
    case "estimated_minutes":
      return "number";
    case "created":
    case "updated":
      return "date";
    case "status":
    case "epistemic_status":
    case "academy_level":
    case "lms_status":
    case "visibility":
    case "claim_type":
    case "structure_class":
    case "source_tier":
      return "select";
    default:
      return "text";
  }
}

function defaultScalarValue(
  key: string,
  noteTitle: string,
  schema: Pick<NoteTemplateSchemaInput, "default_template" | "epistemic_stages">,
  license: string,
): unknown {
  switch (key.toLowerCase()) {
    case "title":
      return noteTitle;
    case "created":
      return new Date().toISOString().slice(0, 10);
    case "template":
      return schema.default_template;
    case "epistemic_status":
      return schema.epistemic_stages[0] ?? "seedling";
    case "status":
      return "draft";
    case "license":
      return license || "CC BY-SA 4.0";
    case "visibility":
      return "private";
    case "claim_type":
      return "claim";
    case "source_tier":
      return "primary";
    case "structure_class":
      return "mindmap";
    case "academy_level":
      return "silabus";
    case "lms_status":
      return "available";
    case "tags":
    case "prerequisites":
      return [];
    case "estimated_minutes":
      return 15;
    default:
      return "";
  }
}

/**
 * Build initial `.md` note content from `.sidra/templates/<default_template>.md` with
 * `{{title}}`, `{{date}}`, `{{mode}}`, `{{author}}` interpolation AND required YAML enforcement.
 */
export function buildInitialNoteContentFromSchema(
  noteName: string,
  schema: NoteTemplateSchemaInput,
  license = "CC BY-SA 4.0",
  options?: {
    vaultId?: string | null;
    templateId?: string;
    mode?: string;
    author?: string;
    date?: string;
  },
): string {
  const cleanTitle = noteName.replace(/\.md$/i, "").trim() || "Catatan Baru";
  const targetTemplateId = options?.templateId || schema.default_template || "atomic-note";
  const templateDef = getVaultNoteTemplateSync(targetTemplateId, options?.vaultId);

  const interpolated = interpolateNoteTemplate(templateDef.markdown, {
    title: cleanTitle,
    date: options?.date,
    mode: options?.mode ?? templateDef.mode,
    author: options?.author,
  });

  const parsed = parseFrontmatter(interpolated);
  const { body } = splitDocument(interpolated);
  const existingByKey = new Map(parsed.properties.map((p) => [p.key.toLowerCase(), p]));

  const orderedKeys = Array.from(
    new Set([
      ...parsed.properties.map((p) => p.key),
      "title",
      "created",
      "template",
      ...schema.required_yaml.map((k) => k.trim()).filter(Boolean),
    ]),
  );

  const mergedProperties: FrontmatterProperty[] = orderedKeys.map((key) => {
    const existing = existingByKey.get(key.toLowerCase());
    if (existing && existing.value !== undefined && existing.value !== "") {
      if (key.toLowerCase() === "template") {
        return { ...existing, value: normalizeTemplateId(targetTemplateId) };
      }
      return existing;
    }
    const type = inferTypeForRequiredKey(key);
    const fallbackValue =
      key.toLowerCase() === "template"
        ? normalizeTemplateId(targetTemplateId)
        : defaultScalarValue(key, cleanTitle, schema, license);
    return {
      key,
      type,
      value: coerceValue(fallbackValue, type),
    };
  });

  const finalBody = body.trim() ? `\n${body.trim()}\n` : `\n# ${cleanTitle}\n\n`;
  return writeFrontmatter(finalBody, mergedProperties, "block");
}

/**
 * Extract the interpolated Markdown body of a `.sidra/templates/<id>.md` template for
 * in-editor `/template` slash command insertion (`editor.md` AC-3).
 */
export function buildTemplateBodySnippet(params: {
  templateId?: string;
  vaultId?: string | null;
  title?: string;
  mode?: string;
  author?: string;
  date?: string;
}): string {
  const tpl = getVaultNoteTemplateSync(params.templateId, params.vaultId);
  const interpolated = interpolateNoteTemplate(tpl.markdown, {
    title: params.title || "Catatan Aktif",
    mode: params.mode || tpl.mode,
    author: params.author,
    date: params.date,
  });
  const { body } = splitDocument(interpolated);
  return body.trim();
}
