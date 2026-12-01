import { stringify as stringifyYaml } from "yaml";
import type { Node } from "@/domains/graph/shared/utils/graph.types";
import {
  CORE_DASHBOARD_PRESETS,
  type CoreDashboardPresetMeta,
} from "@/domains/dashboard/shared/utils/presetVaultStarterMeta";
import {
  applyPresetToManifest,
  BUILT_IN_PRESETS,
} from "@/domains/settings/shared/utils/presetCatalog";
import {
  buildDefaultVaultManifestV4,
  type VaultManifestV4,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";

export { CORE_DASHBOARD_PRESETS, type CoreDashboardPresetMeta };

function serializeWithFrontmatter(
  frontmatter: Record<string, string | boolean | string[]>,
  body: string,
): string {
  const yaml = stringifyYaml(frontmatter).trimEnd();
  return ["---", yaml, "---", "", body.trim(), ""].join("\n");
}

/** Builds a pure `.sidra/config.json` Schema v4 Vault Manifest pre-seeded from a Core Preset. */
export function buildPresetConfigV4(
  vaultId: string,
  vaultName: string,
  presetId: string,
): VaultManifestV4 {
  const base = buildDefaultVaultManifestV4({ vaultId, name: vaultName });
  const targetPreset =
    BUILT_IN_PRESETS.find((p) => p.id === presetId) ??
    BUILT_IN_PRESETS.find((p) => p.id === "core-atlas")!;
  return applyPresetToManifest(base, targetPreset);
}

/** Seeds 1 folder + 3 cross-linked starter `.md` notes matching the chosen preset schema. */
export function buildStarterNodesForPreset(presetId: string, vaultName: string): Node[] {
  const rootFolderId = `folder-start-${Date.now()}`;
  const notesByPreset: Record<
    string,
    Array<{ name: string; tags: string[]; fm: Record<string, string | string[]>; body: string }>
  > = {
    "core-atlas": [
      {
        name: `Peta Utama — ${vaultName}`,
        tags: ["atlas", "evergreen"],
        fm: { epistemic_status: "evergreen", claim_type: "thesis", tags: ["atlas", "evergreen"] },
        body: `# Peta Utama ${vaultName}\n\nRumusan klaim sentral vault ini. Terhubung ke [[Bukti Pendukung]] dan [[Pertanyaan Terbuka]].`,
      },
      {
        name: "Bukti Pendukung",
        tags: ["referensi", "budding"],
        fm: { epistemic_status: "budding", claim_type: "evidence", tags: ["referensi", "budding"] },
        body: "# Bukti Pendukung\n\nRangkuman literatur primer yang memperkuat [[Peta Utama — " + vaultName + "]].",
      },
      {
        name: "Pertanyaan Terbuka",
        tags: ["hipotesis", "seedling"],
        fm: { epistemic_status: "seedling", claim_type: "question", tags: ["hipotesis", "seedling"] },
        body: "# Pertanyaan Terbuka\n\nHipotesis lanjutan untuk dieksplorasi bersama [[Bukti Pendukung]].",
      },
    ],
    "core-studio": [
      {
        name: `Garis Besar — ${vaultName}`,
        tags: ["editorial", "evergreen"],
        fm: { status: "in_review", epistemic_status: "evergreen", author: "Penulis", license: "CC BY-SA 4.0" },
        body: `# Garis Besar ${vaultName}\n\nKerangka argumen utama naskah ini yang merujuk [[Draf Bab Pembuka]] dan [[Daftar Pustaka]].`,
      },
      {
        name: "Draf Bab Pembuka",
        tags: ["draf", "budding"],
        fm: { status: "draft", epistemic_status: "budding", author: "Penulis", license: "CC BY-SA 4.0" },
        body: "# Draf Bab Pembuka\n\nParagraf pembuka esai panjang terhubung ke [[Daftar Pustaka]].",
      },
      {
        name: "Daftar Pustaka",
        tags: ["sitasi", "seedling"],
        fm: { status: "draft", epistemic_status: "seedling", author: "Penulis", license: "CC BY-SA 4.0" },
        body: "# Daftar Pustaka\n\nKumpulan rujukan tepercaya untuk proyek penulisan [[Garis Besar — " + vaultName + "]].",
      },
    ],
    "core-academy": [
      {
        name: `Falsafah — ${vaultName}`,
        tags: ["academy", "mastered"],
        fm: { academy_level: "falsafah", lms_status: "mastered", prerequisites: [], epistemic_status: "mastered" },
        body: `# Falsafah Belajar\n\nLandasan visi kurikulum yang menurunkan [[Kurikulum Inti]] dan [[Modul Latihan]].`,
      },
      {
        name: "Kurikulum Inti",
        tags: ["kurikulum", "evergreen"],
        fm: {
          academy_level: "kurikulum",
          lms_status: "available",
          prerequisites: [`Falsafah — ${vaultName}`],
          epistemic_status: "evergreen",
        },
        body: "# Kurikulum Inti\n\nPeta capaian pembelajaran terstruktur menuju [[Modul Latihan]].",
      },
      {
        name: "Modul Latihan",
        tags: ["latihan", "budding"],
        fm: {
          academy_level: "instruksi",
          lms_status: "available",
          prerequisites: ["Kurikulum Inti"],
          epistemic_status: "budding",
        },
        body: "# Modul Latihan\n\nPanduan praktik terarah berdasarkan [[Kurikulum Inti]].",
      },
    ],
    "core-freeform": [
      {
        name: `Catatan Awal — ${vaultName}`,
        tags: ["catatan", "evergreen"],
        fm: { tags: ["catatan", "evergreen"] },
        body: `# Selamat Datang di ${vaultName}\n\nMulai tulis ide apa pun di sini lalu hubungkan ke [[Ide Terkait]] atau [[Kotak Masuk]].`,
      },
      {
        name: "Ide Terkait",
        tags: ["ide", "budding"],
        fm: { tags: ["ide", "budding"] },
        body: "# Ide Terkait\n\nGagasan berkembang yang terhubung kembali ke [[Kotak Masuk]].",
      },
      {
        name: "Kotak Masuk",
        tags: ["inbox", "seedling"],
        fm: { tags: ["inbox", "seedling"] },
        body: `# Kotak Masuk\n\nTangkap kilasan ide harian sebelum dirapikan ke [[Catatan Awal — ${vaultName}]].`,
      },
    ],
  };

  const templateList = notesByPreset[presetId] ?? notesByPreset["core-freeform"];
  const starterNodes: Node[] = [
    {
      id: rootFolderId,
      name: "01 — Mulai di Sini",
      content: `Folder awal untuk vault ${vaultName}.`,
      type: "folder",
      parentId: null,
      depth: 0,
      tags: [],
    },
  ];

  templateList.forEach((spec, idx) => {
    starterNodes.push({
      id: `note-start-${Date.now()}-${idx}`,
      name: spec.name,
      content: serializeWithFrontmatter(spec.fm, spec.body),
      type: "file",
      parentId: rootFolderId,
      depth: 1,
      tags: spec.tags,
    });
  });

  return starterNodes;
}
