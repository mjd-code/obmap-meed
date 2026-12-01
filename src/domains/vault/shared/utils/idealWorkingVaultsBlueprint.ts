import { stringify as stringifyYaml } from "yaml";
import type { VaultSchema } from "@/global/types/schema.types";
import {
  ACADEMY_TWO_SEMESTER_FOLDERS,
  ACADEMY_TWO_SEMESTER_NOTES,
} from "@/domains/vault/shared/utils/academyTwoSemesterCurriculumSeed";
import {
  buildDefaultVaultManifestV4,
  vaultManifestV4Schema,
  type VaultManifestV4,
} from "@/global/config/vaultManifestV4";
import type {
  ConnectorStyleId,
  DeepExplorerViewKind,
  GraphSolverKind,
  PresentationLens,
  PresetOrigin,
  ReorganizeBy,
  WorkspaceModeId,
} from "@/global/types/domainContracts";
import type { Link, Node } from "@/global/types/graph.types";

export interface BlueprintNoteSeed {
  key: string;
  folderKey: string | null;
  name: string;
  tags: string[];
  frontmatter: Record<string, string | number | boolean | string[]>;
  body: string;
}

export interface BlueprintFolderSeed {
  key: string;
  name: string;
  parentKey: string | null;
}

export interface IdealWorkingVaultBlueprint {
  key: string;
  name: string;
  description: string;
  topic: string;
  primaryMode: WorkspaceModeId;
  activePresetId: string;
  presetOrigin: PresetOrigin;
  lens: PresentationLens;
  defaultView: DeepExplorerViewKind;
  reorganizeBy: ReorganizeBy;
  defaultSolver: GraphSolverKind;
  connectorStyle: ConnectorStyleId;
  hideOrphanNodes: boolean;
  theme: string;
  aiAssistantEnabled: boolean;
  academyEnabled: boolean;
  zenFocusMode: boolean;
  defaultTemplate: string;
  requiredYaml: string[];
  strictValidation: boolean;
  folders: BlueprintFolderSeed[];
  notes: BlueprintNoteSeed[];
}

function serializeMarkdownWithYaml(
  frontmatter: Record<string, string | number | boolean | string[]>,
  body: string,
): string {
  const yamlBlock = stringifyYaml(frontmatter).trimEnd();
  return ["---", yamlBlock, "---", "", body.trim(), ""].join("\n");
}

function extractWikilinksFromText(text: string): string[] {
  const out = new Set<string>();
  const rx = /\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(text)) !== null) {
    const target = m[1]?.trim();
    if (target) out.add(target);
  }
  return Array.from(out);
}

/** 5 Official Ideal Working Vault Blueprints showcasing every mode, lens, solver, schema & template of Sidra. */
export const IDEAL_WORKING_VAULT_BLUEPRINTS: readonly IdealWorkingVaultBlueprint[] = [
  {
    key: "sidra-guide-freeform",
    name: "Sidra Guide — Freeform Workbench",
    description:
      "Brankas panduan resmi & sandbox eksploratif untuk memahami Plaintext Markdown, .sidra/config.json, 4 Lensa Deep Explorer, dan Essential VCS.",
    topic: "Rekayasa Perangkat Lunak",
    primaryMode: "freeform",
    activePresetId: "core-freeform",
    presetOrigin: "core_preset",
    lens: "atlas",
    defaultView: "graph",
    reorganizeBy: "tags",
    defaultSolver: "mindmap",
    connectorStyle: "bezier",
    hideOrphanNodes: false,
    theme: "sidra-midnight",
    aiAssistantEnabled: false,
    academyEnabled: false,
    zenFocusMode: false,
    defaultTemplate: "atomic-note",
    requiredYaml: ["epistemic_status", "tags"],
    strictValidation: false,
    folders: [
      { key: "f-start", name: "00-Mulai-Di-Sini", parentKey: null },
      { key: "f-core", name: "01-Arsitektur-Sidra", parentKey: null },
      { key: "f-guide", name: "02-Panduan-Fitur", parentKey: null },
    ],
    notes: [
      {
        key: "n-welcome",
        folderKey: "f-start",
        name: "00-Selamat-Datang-di-Sidra",
        tags: ["guide", "freeform", "evergreen"],
        frontmatter: {
          title: "Selamat Datang di Sidra Knowledge OS",
          epistemic_status: "evergreen",
          structure_class: "mindmap",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Selamat Datang di Sidra

**Sidra** memadukan kebebasan file **Plaintext Markdown (.md)** lokal-pertama dengan **Visual Knowledge Graph**, **Deep Explorer 4-Lensa**, **YAML Schema**, serta **Essential VCS**.

### Peta Cepat Panduan Ini
- Arsitektur kedaulatan arsip: [[01-Prinsip-Plaintext-dan-YAML]]
- Pusat kendali tunggal: [[02-Pusat-Konfigurasi-Sidra-JSON]]
- Memilih cara kerja visual: [[03-Workspace-Presets-dan-Visual-Engine]]
- Eksplorasi lintas dimensi: [[04-Deep-Explorer-4-Lensa]]
- Berbagi, kontrol akses & versi: [[05-Share-Access-dan-Essential-VCS]]`,
      },
      {
        key: "n-plaintext",
        folderKey: "f-core",
        name: "01-Prinsip-Plaintext-dan-YAML",
        tags: ["architecture", "yaml", "guide"],
        frontmatter: {
          title: "Prinsip Unopinionated Plaintext Markdown & YAML",
          epistemic_status: "evergreen",
          structure_class: "mindmap",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Prinsip Plaintext Markdown & YAML

Data Anda hidup sepenuhnya sebagai berkas \`.md\` murni. Panel **Properties** di atas catatan menyunting YAML Frontmatter tanpa mengotori isi tulisan.

- Lihat aturan skema per vault di [[02-Pusat-Konfigurasi-Sidra-JSON]].
- Ketika preset diganti, template YAML otomatis diterapkan saat membuat catatan baru.`,
      },
      {
        key: "n-config",
        folderKey: "f-core",
        name: "02-Pusat-Konfigurasi-Sidra-JSON",
        tags: ["config", "schema", "guide"],
        frontmatter: {
          title: "Konfigurasi Tunggal .sidra/config.json Schema v3",
          epistemic_status: "published",
          structure_class: "mindmap",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Konfigurasi Tunggal \`.sidra/config.json\`

Satu berkas portabel mengontrol 6 lapisan konfigurasi: **Theme & Font**, **Deep Explorer**, **Visual Engine Solvers**, **YAML Schema**, **Publishing & Access**, dan **Academy Skill Tree**.

Terhubung erat ke [[03-Workspace-Presets-dan-Visual-Engine]] dan [[01-Prinsip-Plaintext-dan-YAML]].`,
      },
      {
        key: "n-presets",
        folderKey: "f-guide",
        name: "03-Workspace-Presets-dan-Visual-Engine",
        tags: ["presets", "visual-engine", "guide"],
        frontmatter: {
          title: "Workspace Presets & Visual Engine Solvers",
          epistemic_status: "evergreen",
          structure_class: "mindmap",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Workspace Presets & Visual Engine

Menerapkan Preset (\`Freeform\`, \`Atlas\`, \`Studio\`, \`Academy\`, atau \`Community Preset\`) langsung mengubah:
1. **Layout Mode** di Kanvas Graf (\`free-force\` vs \`mindmap\`, \`timeline\`, \`fishbone\`, \`org-chart\`)
2. **Gaya Konektor & Filter Orphan** (\`hide_orphan_nodes\`)
3. **Tema Global** & **YAML Schema wajib**

Kembali ke [[00-Selamat-Datang-di-Sidra]] atau lanjut ke [[04-Deep-Explorer-4-Lensa]].`,
      },
      {
        key: "n-explorer",
        folderKey: "f-guide",
        name: "04-Deep-Explorer-4-Lensa",
        tags: ["deep-explorer", "guide"],
        frontmatter: {
          title: "Deep Explorer 4 Lensa & Reorganize Non-Destruktif",
          epistemic_status: "evergreen",
          structure_class: "mindmap",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Deep Explorer 4 Lensa

Satu vault yang sama dapat diproyeksikan menjadi **Graph**, **Diagram** (Mindmap / Fishbone / Timeline / Argument Map / Skill Tree), **Table**, dan **Cards**.
- Mode **Virtual Grouping** aman tanpa memindahkan berkas fisik.
- Bandingkan dengan [[05-Share-Access-dan-Essential-VCS]].`,
      },
      {
        key: "n-vcs",
        folderKey: "f-guide",
        name: "05-Share-Access-dan-Essential-VCS",
        tags: ["collaboration", "vcs", "guide"],
        frontmatter: {
          title: "Share, Access Control & Essential VCS",
          epistemic_status: "evergreen",
          structure_class: "mindmap",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Share · Access · Versions

Satu drawer terpadu untuk **Publish AS/WITH** (\`public_listed\`, \`public_unlisted\`, \`shared\`, \`private\`), **Give Access AS Role**, **Snapshots & Rollback** berbasis cadangan nyata, **Visual 3-Way Diff**, dan **Knowledge Merge Request (KMR)**.
Lihat [[00-Selamat-Datang-di-Sidra]].`,
      },
    ],
  },
  {
    key: "sidra-atlas-research",
    name: "Atlas Pengetahuan — Riset & Argument Mapping",
    description:
      "Peta epistemologis & argument mapping untuk menyusun klaim, bukti empiris, antitesis, dan sintesis berindeks backlink.",
    topic: "AI & Kognisi",
    primaryMode: "atlas",
    activePresetId: "core-atlas",
    presetOrigin: "core_preset",
    lens: "atlas",
    defaultView: "diagram",
    reorganizeBy: "backlinks",
    defaultSolver: "argument-map",
    connectorStyle: "bezier",
    hideOrphanNodes: true,
    theme: "sidra-midnight",
    aiAssistantEnabled: true,
    academyEnabled: false,
    zenFocusMode: false,
    defaultTemplate: "argument-claim",
    requiredYaml: ["epistemic_status", "claim_type", "tags"],
    strictValidation: true,
    folders: [
      { key: "f-claim", name: "01-Klaim-Utama", parentKey: null },
      { key: "f-evidence", name: "02-Bukti-dan-Antitesis", parentKey: null },
      { key: "f-synth", name: "03-Sintesis-Atlas", parentKey: null },
    ],
    notes: [
      {
        key: "a-thesis",
        folderKey: "f-claim",
        name: "Klaim-01-Penalaran-Neuro-Simbolik",
        tags: ["ai-cognition", "claim", "atlas"],
        frontmatter: {
          title: "Klaim 01: Penalaran Terverifikasi Menuntut Lapisan Simbolik",
          epistemic_status: "evergreen",
          claim_type: "thesis",
          structure_class: "argument-map",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Klaim 01: Arsitektur Neuro-Simbolik

Model statistik murni unggul pada pengenalan pola, namun verifikasi konsistensi argumen membutuhkan graf kendala simbolik eksplisit.

- Didukung oleh [[Bukti-01-Determinisme-Graf-dan-DAG]]
- Ditantang oleh [[Antitesis-01-Scaling-Laws-Kontekstual]]
- Disintesiskan dalam [[Sintesis-01-Hibrida-Epistemik]]`,
      },
      {
        key: "a-ev1",
        folderKey: "f-evidence",
        name: "Bukti-01-Determinisme-Graf-dan-DAG",
        tags: ["evidence", "deterministic-graph"],
        frontmatter: {
          title: "Bukti 01: Layout Deterministik Menghilangkan Disorientasi Spasial",
          epistemic_status: "published",
          claim_type: "evidence",
          structure_class: "argument-map",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Bukti 01: Memori Spasial & Determinisme

Berbeda dari simulasi pegas acak, solver deterministik mempertahankan posisi relatif klaim saat pembelajar kembali membuka peta argumen [[Klaim-01-Penalaran-Neuro-Simbolik]].
Terhubung ke [[Bukti-02-Frontmatter-Terstruktur]].`,
      },
      {
        key: "a-ev2",
        folderKey: "f-evidence",
        name: "Bukti-02-Frontmatter-Terstruktur",
        tags: ["evidence", "yaml-schema"],
        frontmatter: {
          title: "Bukti 02: YAML Schema Memungkinkan Audit Sitasi Instan",
          epistemic_status: "evergreen",
          claim_type: "evidence",
          structure_class: "argument-map",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Bukti 02: Audit Metadata Epistemik

Dengan memisahkan metadata YAML (\`claim_type\`, \`epistemic_status\`) dari badan esai Markdown, tabel Deep Explorer dapat menyaring klaim tanpa mengurai teks bebas. Merujuk [[Klaim-01-Penalaran-Neuro-Simbolik]].`,
      },
      {
        key: "a-counter",
        folderKey: "f-evidence",
        name: "Antitesis-01-Scaling-Laws-Kontekstual",
        tags: ["counter-argument", "llm"],
        frontmatter: {
          title: "Antitesis 01: Jendela Konteks Panjang Mengurangi Kebutuhan Skema Ketat",
          epistemic_status: "budding",
          claim_type: "counter_argument",
          structure_class: "argument-map",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Antitesis 01: Skala Konteks vs Skema Formal

Argumen tandingan terhadap [[Klaim-01-Penalaran-Neuro-Simbolik]]: penalaran implisit dapat muncul pada konteks panjang, walau tetap rentan halusinasi tanpa [[Bukti-02-Frontmatter-Terstruktur]]. Diselesaikan di [[Sintesis-01-Hibrida-Epistemik]].`,
      },
      {
        key: "a-synth",
        folderKey: "f-synth",
        name: "Sintesis-01-Hibrida-Epistemik",
        tags: ["synthesis", "evergreen", "ai-cognition"],
        frontmatter: {
          title: "Sintesis 01: Verifikasi Graf sebagai Penjaga Integritas Riset",
          epistemic_status: "published",
          claim_type: "synthesis",
          structure_class: "argument-map",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Sintesis 01: Hibrida Epistemik

Menggabungkan [[Klaim-01-Penalaran-Neuro-Simbolik]], [[Bukti-01-Determinisme-Graf-dan-DAG]], dan [[Antitesis-01-Scaling-Laws-Kontekstual]]: gunakan eksplorasi bebas di awal, lalu kristalkan ke Argument Map deterministik dengan validasi YAML.`,
      },
    ],
  },
  {
    key: "sidra-studio-editorial",
    name: "Studio Editorial — Monograf & Publikasi",
    description:
      "Lingkungan editorial berfokus penulisan panjang (Daylight Paper), Deep Explorer Table, dan lini masa penerbitan publik.",
    topic: "Filsafat Ilmu",
    primaryMode: "studio",
    activePresetId: "core-studio",
    presetOrigin: "core_preset",
    lens: "publication",
    defaultView: "table",
    reorganizeBy: "properties",
    defaultSolver: "timeline",
    connectorStyle: "orthogonal",
    hideOrphanNodes: true,
    theme: "daylight-paper",
    aiAssistantEnabled: true,
    academyEnabled: false,
    zenFocusMode: false,
    defaultTemplate: "longform-essay",
    requiredYaml: ["status", "epistemic_status", "author", "license"],
    strictValidation: true,
    folders: [
      { key: "f-manuscript", name: "01-Naskah-Utama", parentKey: null },
      { key: "f-bib", name: "02-Tinjauan-Pustaka", parentKey: null },
    ],
    notes: [
      {
        key: "s-outline",
        folderKey: "f-manuscript",
        name: "01-Kerangka-Monograf-Kedaulatan-Arsip",
        tags: ["studio", "essay", "outline"],
        frontmatter: {
          title: "Monograf: Kedaulatan Arsip Pengetahuan Abad ke-21",
          status: "published",
          epistemic_status: "published",
          date: "2026-11-10",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Monograf: Kedaulatan Arsip Pengetahuan

Ringkasan eksekutif esai panjang yang disusun dalam **Studio Preset**.
- Bab I: [[02-Esai-Plaintext-Melampaui-Vendor]]
- Bab II: [[03-Metodologi-Sitasi-Terfederasi]]
- Lampiran: [[04-Catatan-Pustaka-Zettelkasten]]`,
      },
      {
        key: "s-ch1",
        folderKey: "f-manuscript",
        name: "02-Esai-Plaintext-Melampaui-Vendor",
        tags: ["studio", "evergreen", "archival"],
        frontmatter: {
          title: "Bab I: Mengapa Plaintext Melampaui Format Biner Tertutup",
          status: "published",
          epistemic_status: "evergreen",
          date: "2026-11-14",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Bab I: Plaintext Melampaui Vendor

Dokumen intelektual jangka panjang harus tetap dapat dibaca editor teks biasa 50 tahun mendatang. Bagian dari [[01-Kerangka-Monograf-Kedaulatan-Arsip]]. Lanjut ke [[03-Metodologi-Sitasi-Terfederasi]].`,
      },
      {
        key: "s-ch2",
        folderKey: "f-manuscript",
        name: "03-Metodologi-Sitasi-Terfederasi",
        tags: ["studio", "citations"],
        frontmatter: {
          title: "Bab II: Sitasi Terfederasi Lintas-Vault Terbuka",
          status: "published",
          epistemic_status: "published",
          date: "2026-11-18",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Bab II: Sitasi Lintas-Vault

Sitasi lintas-cendekiawan memakai alamat kanonik \`[[@username/vault-slug/note-slug]]\` agar atribusi ` + "`CC BY-SA 4.0`" + ` tetap utuh ketika karya di-fork. Dirujuk dari [[02-Esai-Plaintext-Melampaui-Vendor]] dan [[04-Catatan-Pustaka-Zettelkasten]].`,
      },
      {
        key: "s-bib",
        folderKey: "f-bib",
        name: "04-Catatan-Pustaka-Zettelkasten",
        tags: ["literature", "zettelkasten"],
        frontmatter: {
          title: "Tinjauan Pustaka: Luhmann & Evolusi Hypertext",
          status: "published",
          epistemic_status: "evergreen",
          date: "2026-11-20",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Tinjauan Pustaka: Hypertext & Zettelkasten

Membandingkan pengalamatan atomik Luhmann dengan wikilink graf dua arah di [[01-Kerangka-Monograf-Kedaulatan-Arsip]] & [[03-Metodologi-Sitasi-Terfederasi]].`,
      },
    ],
  },
  {
    key: "sidra-academy-curriculum",
    name: "Sidra Academy — Kurikulum Living Skill Tree",
    description:
      "Contoh kurikulum resmi 5-level (Falsafah -> Kurikulum -> Silabus -> RPS -> Instruksi) dengan prasyarat DAG dan kuis interaktif.",
    topic: "AI & Kognisi",
    primaryMode: "academy",
    activePresetId: "core-academy",
    presetOrigin: "core_preset",
    lens: "course",
    defaultView: "diagram",
    reorganizeBy: "hierarchy",
    defaultSolver: "skill-tree",
    connectorStyle: "orthogonal",
    hideOrphanNodes: true,
    theme: "sidra-midnight",
    aiAssistantEnabled: false,
    academyEnabled: true,
    zenFocusMode: true,
    defaultTemplate: "modul-silabus",
    requiredYaml: ["academy_level", "lms_status", "prerequisites", "epistemic_status", "semester", "course_code"],
    strictValidation: true,
    folders: ACADEMY_TWO_SEMESTER_FOLDERS,
    notes: ACADEMY_TWO_SEMESTER_NOTES,
  },
  {
    key: "sidra-template-fishbone",
    name: "Template Playbook — Fishbone Root-Cause Audit",
    description:
      "Community Preset & template siap fork untuk audit akar masalah insiden arsitektur memakai Fishbone Solver & YAML insiden.",
    topic: "Strategi Produk",
    primaryMode: "atlas",
    activePresetId: "community-fishbone-reference",
    presetOrigin: "community_preset",
    lens: "template",
    defaultView: "diagram",
    reorganizeBy: "properties",
    defaultSolver: "fishbone",
    connectorStyle: "orthogonal",
    hideOrphanNodes: true,
    theme: "sidra-midnight",
    aiAssistantEnabled: false,
    academyEnabled: false,
    zenFocusMode: false,
    defaultTemplate: "fishbone-postmortem",
    requiredYaml: ["epistemic_status", "structure_class", "incident_severity", "owner"],
    strictValidation: true,
    folders: [
      { key: "f-fb-root", name: "01-Akar-Masalah-Fishbone", parentKey: null },
      { key: "f-fb-act", name: "02-Aksi-Perbaikan", parentKey: null },
    ],
    notes: [
      {
        key: "t-summary",
        folderKey: "f-fb-root",
        name: "00-Ringkasan-Efek-Insiden",
        tags: ["template", "fishbone", "postmortem"],
        frontmatter: {
          title: "Efek Utama: Template Audit Post-Mortem Fishbone",
          epistemic_status: "evergreen",
          structure_class: "fishbone",
          incident_severity: "sev-2",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Template Post-Mortem Fishbone

Fork vault & preset \`.sidra/config.json\` ini untuk langsung memperoleh solver **Fishbone**, properti YAML wajib \`incident_severity\`, dan 4 cabang akar masalah:
- [[01-Cabang-Manusia-dan-Komunikasi]]
- [[02-Cabang-Proses-Rilis-dan-Checklist]]
- [[03-Cabang-Arsitektur-dan-Dependensi]]
- Rencana korektif: [[04-Rencana-Aksi-Mitigasi]]`,
      },
      {
        key: "t-people",
        folderKey: "f-fb-root",
        name: "01-Cabang-Manusia-dan-Komunikasi",
        tags: ["fishbone", "people"],
        frontmatter: {
          title: "Cabang People: Eskalasi & Kejelasan Ownership",
          epistemic_status: "budding",
          structure_class: "fishbone",
          incident_severity: "sev-2",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Cabang People & Ownership

Analisis faktor komunikasi tim terkait [[00-Ringkasan-Efek-Insiden]]. Terhubung ke [[04-Rencana-Aksi-Mitigasi]].`,
      },
      {
        key: "t-process",
        folderKey: "f-fb-root",
        name: "02-Cabang-Proses-Rilis-dan-Checklist",
        tags: ["fishbone", "process"],
        frontmatter: {
          title: "Cabang Process: Gerbang Verifikasi & Snapshot Sebelum Rilis",
          epistemic_status: "evergreen",
          structure_class: "fishbone",
          incident_severity: "sev-2",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Cabang Process: Quality Gate

Memastikan setiap perubahan melewati snapshot Essential VCS sebelum diterapkan ke [[00-Ringkasan-Efek-Insiden]]. Terkait [[04-Rencana-Aksi-Mitigasi]].`,
      },
      {
        key: "t-arch",
        folderKey: "f-fb-root",
        name: "03-Cabang-Arsitektur-dan-Dependensi",
        tags: ["fishbone", "architecture"],
        frontmatter: {
          title: "Cabang Architecture: Kontrak Modul & Error Boundary",
          epistemic_status: "published",
          structure_class: "fishbone",
          incident_severity: "sev-1",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Cabang Architecture & Resilience

Menelaah single point of failure dan ketahanan impor dinamis pada [[00-Ringkasan-Efek-Insiden]]. Tindakan lanjut: [[04-Rencana-Aksi-Mitigasi]].`,
      },
      {
        key: "t-actions",
        folderKey: "f-fb-act",
        name: "04-Rencana-Aksi-Mitigasi",
        tags: ["action-items", "fishbone"],
        frontmatter: {
          title: "Matriks Aksi Pencegahan & Verifikasi Berulang",
          epistemic_status: "published",
          structure_class: "fishbone",
          incident_severity: "sev-2",
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
        },
        body: `# Matriks Aksi Mitigasi

Rangkuman tindak lanjut dari [[01-Cabang-Manusia-dan-Komunikasi]], [[02-Cabang-Proses-Rilis-dan-Checklist]], dan [[03-Cabang-Arsitektur-dan-Dependensi]].`,
      },
    ],
  },
];

export function buildBlueprintVaultArtifacts(
  blueprint: IdealWorkingVaultBlueprint,
  ownerHandle: string,
  vaultId: string,
): {
  config: VaultManifestV4;
  nodes: Node[];
  links: Link[];
  schema: VaultSchema;
} {
  const cleanHandle = ownerHandle.startsWith("@")
    ? ownerHandle
    : `@${ownerHandle.replace(/^@+/, "") || "sidra.owner"}`;
  const baseCfg = buildDefaultVaultManifestV4({
    vaultId,
    name: blueprint.name,
    primaryMode: blueprint.primaryMode,
    defaultDeepExplorerView: blueprint.defaultView,
    presetOrigin: blueprint.presetOrigin,
    activePresetId: blueprint.activePresetId,
    defaultTemplate: blueprint.defaultTemplate,
    strictValidation: blueprint.strictValidation,
  });

  const candidateCfg: VaultManifestV4 = {
    ...baseCfg,
    mode: {
      primary_mode: blueprint.primaryMode,
      starter_id: blueprint.activePresetId,
      preset_origin: blueprint.presetOrigin,
    },
    canvas_defaults: {
      ...baseCfg.canvas_defaults,
      layout: blueprint.primaryMode === "freeform" ? "free-force" : "deterministic",
      solver: blueprint.defaultSolver,
      connector_style: blueprint.connectorStyle,
      hide_orphans: blueprint.hideOrphanNodes,
    },
    views_defaults: {
      ...baseCfg.views_defaults,
      default_explorer_view: blueprint.defaultView,
      default_group_by: blueprint.reorganizeBy,
      restructure_mode: "virtual_grouping",
      show_orphans: !blueprint.hideOrphanNodes,
    },
    schema: {
      ...baseCfg.schema,
      templates_dir: ".sidra/templates",
      default_template: blueprint.defaultTemplate,
      required_yaml: [...blueprint.requiredYaml],
      strict_validation: blueprint.strictValidation,
    },
    study_rules: {
      ...baseCfg.study_rules,
      enabled: blueprint.academyEnabled,
      zen_focus_mode: blueprint.zenFocusMode,
    },
  };

  const validated = vaultManifestV4Schema.parse(candidateCfg);

  const folderIdMap = new Map<string, string>();
  const folderParentKeyMap = new Map<string, string | null>();
  blueprint.folders.forEach((f) => {
    folderIdMap.set(f.key, `${blueprint.key}-${f.key}`);
    folderParentKeyMap.set(f.key, f.parentKey);
  });

  const resolveFolderDepth = (folderKey: string | null): number => {
    let depth = 0;
    let cur = folderKey;
    const seen = new Set<string>();
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      const parent = folderParentKeyMap.get(cur) ?? null;
      if (!parent) break;
      depth += 1;
      cur = parent;
    }
    return depth;
  };

  const nodes: Node[] = blueprint.folders.map((f) => ({
    id: `${blueprint.key}-${f.key}`,
    name: f.name,
    content: "",
    type: "folder",
    parentId: f.parentKey ? (folderIdMap.get(f.parentKey) ?? null) : null,
    depth: resolveFolderDepth(f.key),
    tags: [],
  }));

  const nameToId = new Map<string, string>();
  const noteNodes: Node[] = blueprint.notes.map((n) => {
    const id = `${blueprint.key}-${n.key}`;
    nameToId.set(n.name.toLowerCase(), id);
    const parentId = n.folderKey ? (folderIdMap.get(n.folderKey) ?? null) : null;
    const noteDepth = n.folderKey ? resolveFolderDepth(n.folderKey) + 1 : 0;
    const enrichedFrontmatter: Record<string, string | number | boolean | string[]> = {
      ...n.frontmatter,
      author: cleanHandle,
      owner: cleanHandle,
      template: String(n.frontmatter.template ?? blueprint.defaultTemplate),
      tags: n.tags,
    };
    const content = serializeMarkdownWithYaml(enrichedFrontmatter, n.body);
    return {
      id,
      name: n.name,
      content,
      type: "file",
      parentId,
      depth: noteDepth,
      tags: [...n.tags],
      wikilinks: extractWikilinksFromText(n.body),
    };
  });

  const allNodes = [...nodes, ...noteNodes];
  const links: Link[] = [];
  const seenLink = new Set<string>();
  const pushLink = (source: string, target: string, type: Link["type"]) => {
    const k = `${source}->${target}:${type}`;
    if (!seenLink.has(k)) {
      seenLink.add(k);
      links.push({ source, target, type });
    }
  };

  for (const n of allNodes) {
    if (n.parentId) pushLink(n.parentId, n.id, "hierarchy");
    for (const wl of n.wikilinks ?? []) {
      const targetId = nameToId.get(wl.toLowerCase());
      if (targetId && targetId !== n.id) {
        pushLink(n.id, targetId, "backlink");
      }
    }
  }

  const schema: VaultSchema = {
    version: 1,
    strictMode: blueprint.strictValidation,
    properties: blueprint.requiredYaml.map((k) => ({
      key: k,
      type:
        k === "tags"
          ? "tags"
          : k === "prerequisites"
            ? "list"
            : ["epistemic_status", "status", "claim_type", "structure_class", "academy_level", "lms_status"].includes(k)
              ? "select"
              : "text",
      required: true,
      visibility: "always",
    })),
  };

  return { config: validated, nodes: allNodes, links, schema };
}
