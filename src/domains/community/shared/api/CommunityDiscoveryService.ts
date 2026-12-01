import {
  isNoteExcludedFromPublic,
  type DerivedMentorStatus,
} from "@/domains/auth/shared/api/policyEngine";
import { buildPublicUrl } from "@/global/utils/publicUrl";
import { extractStruggleLog } from "@/domains/community/shared/utils/proofOfWorkUtils";
import { parseFrontmatter } from "@/domains/editor/shared/utils/frontmatterField";
import { PublicReaderService } from "@/domains/community/shared/api/PublicReaderService";
import {
  SocialWorksService,
  type CourseEnrollmentRow,
  type CrossVaultCitationRow,
  type LearnerProgressRow,
  type PublishedWorkRow,
} from "@/domains/community/shared/api/SocialWorksService";
import {
  type CommunityArtifactItem,
  type CommunityCitationRecord,
  type CommunityScholarRecord,
  type CommunitySvgKind,
  type CommunityVaultItem,
  type PortfolioStudyItem,
} from "@/domains/community/shared/utils/communityCatalogData";
import { ProfileService, type PublicProfileSummary } from "@/domains/settings/shared/api/ProfileService";
import { normalizeToVaultManifestV4 } from "@/domains/settings/shared/utils/configMigratorV3ToV4";
import {
  buildDefaultVaultManifestV4,
  deriveDefaultPresentationLens,
  type DeepExplorerViewKind,
  type LmsNodeStatus,
  type PortfolioStudyStage,
  type PresentationLens,
  type PresetOrigin,
  type PublishVisibility,
  type VaultManifestV4,
  type WorkspaceModeId,
  type WorkspacePresetEntry,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import {
  deriveAcademyTreeFromNodes,
  type AcademyTreeNode,
} from "@/domains/workspace/shared/utils/academyVaultParser";
import type { Link, Node, GraphData } from "@/domains/graph/shared/utils/graph.types";
import { supabase } from "@/global/api/supabaseClient";
import { registerDomainPort } from "@/global/utils/domainPorts";
import { isMissingColumnOrSchemaError } from "@/global/api/supabaseSchemaFallback";
import type { NoteRecord } from "@/types/collaboration";

let supportsVaultVisibilityColumns: boolean | null = null;

export function resetCommunityDiscoverySchemaCache(): void {
  supportsVaultVisibilityColumns = null;
}

interface RawCloudVaultRow {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  visibility?: string | null;
  default_license?: string | null;
  graph_config?: Record<string, unknown> | null;
  graph_data?: { nodes?: Node[]; links?: Link[] } | null;
  updated_at?: string | null;
}

export interface ScholarProfileBundle {
  scholar: CommunityScholarRecord | null;
  publicVaults: CommunityVaultItem[];
  sharedVaults: CommunityVaultItem[];
  privateLocalVaults: CommunityVaultItem[];
  works: CommunityArtifactItem[];
  academyNodes: AcademyTreeNode[];
  academyStatuses: Record<string, LmsNodeStatus>;
  constellationGraph: GraphData;
  constellationNotes: NoteRecord[];
  citations: CommunityCitationRecord[];
  portfolioItems: PortfolioStudyItem[];
  enrollments?: CourseEnrollmentRow[];
  learnerProgress?: LearnerProgressRow[];
  mentorStatus?: DerivedMentorStatus | null;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function initialsFrom(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "S";
}

function formatRelativeDate(iso?: string | null): string {
  if (!iso) return "Baru";
  try {
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "Terbaru";
  }
}

function resolveSvgKind(manifest: VaultManifestV4): CommunitySvgKind {
  const solver = manifest.canvas_defaults.solver;
  switch (solver) {
    case "fishbone":
      return "fishbone";
    case "timeline":
      return "timeline";
    case "argument-map":
      return "argument-map";
    case "skill-tree":
      return "skill-tree";
    case "mindmap":
    default:
      return manifest.views_defaults.default_explorer_view === "graph"
        ? "constellation"
        : "mindmap";
  }
}

function resolveFormatFromLens(
  lens: PresentationLens,
  svgKind: CommunitySvgKind,
): CommunityArtifactItem["format"] {
  if (lens === "template") return "template";
  if (lens === "course") return "course";
  if (lens === "publication") return "article";
  if (svgKind === "argument-map") return "argument-map";
  return "mindmap";
}

const VALID_VISIBILITIES = new Set<PublishVisibility>([
  "public_listed",
  "public_unlisted",
  "shared",
  "private",
]);

function normalizeVisibility(raw: unknown): PublishVisibility | null {
  return typeof raw === "string" && VALID_VISIBILITIES.has(raw as PublishVisibility)
    ? (raw as PublishVisibility)
    : null;
}

function resolveEffectiveVisibility(row: RawCloudVaultRow): PublishVisibility {
  const fromCol = normalizeVisibility(row.visibility);
  if (fromCol) return fromCol;
  const fromGraphCfg = normalizeVisibility(row.graph_config?.visibility);
  if (fromGraphCfg) return fromGraphCfg;
  const embedded = (row.graph_config?.sidra_manifest_v4 ??
    row.graph_config?.sidra_config_v3) as
    | { publishing?: { visibility?: unknown } }
    | undefined;
  const fromEmbedded = normalizeVisibility(embedded?.publishing?.visibility);
  return fromEmbedded ?? "private";
}

function resolveEffectiveLicense(
  row: RawCloudVaultRow,
  manifest: VaultManifestV4,
): string {
  if (typeof row.default_license === "string" && row.default_license.trim()) {
    return row.default_license;
  }
  const gcLicense = row.graph_config?.default_license;
  if (typeof gcLicense === "string" && gcLicense.trim()) {
    return gcLicense;
  }
  return manifest.meta.default_license || "CC BY-SA 4.0";
}

function resolveEffectiveLens(
  row: RawCloudVaultRow,
  manifest: VaultManifestV4,
): PresentationLens {
  const embedded = (row.graph_config?.sidra_manifest_v4 ??
    row.graph_config?.sidra_config_v3) as
    | { publishing?: { default_lens?: unknown } }
    | undefined;
  const rawLens = (row.graph_config?.default_lens ??
    embedded?.publishing?.default_lens) as PresentationLens | undefined;
  if (rawLens === "atlas" || rawLens === "publication" || rawLens === "course" || rawLens === "template") {
    return rawLens;
  }
  if (manifest.canvas_defaults.solver === "fishbone" || manifest.mode.starter_id.includes("template")) {
    return "template";
  }
  return deriveDefaultPresentationLens(manifest.mode.primary_mode);
}

function resolveSidraConfigFromVault(row: RawCloudVaultRow): VaultManifestV4 {
  const rawEmbedded =
    row.graph_config?.sidra_manifest_v4 ?? row.graph_config?.sidra_config_v3;
  return normalizeToVaultManifestV4(rawEmbedded, {
    vaultId: row.id,
    name: row.name,
  }).manifest;
}

function extractSummarySlides(notes: NoteRecord[], fallbackExcerpt: string): string[] {
  const slides: string[] = [];
  for (const n of notes) {
    if ((n.frontmatter as Record<string, unknown> | null)?.type === "folder") continue;
    const stripped = (n.content ?? "")
      .replace(/^---[\s\S]*?\n---/, "")
      .replace(/^#+\s.*$/gm, "")
      .trim();
    if (stripped) {
      slides.push(stripped.split(/\r?\n/)[0].slice(0, 140));
    }
    if (slides.length >= 3) break;
  }
  if (slides.length === 0) slides.push(fallbackExcerpt);
  return slides;
}

function resolveTopic(row: RawCloudVaultRow, notes: NoteRecord[]): string {
  const cfgTopic = row.graph_config?.topic;
  if (typeof cfgTopic === "string" && cfgTopic.trim()) return cfgTopic.trim();
  for (const n of notes) {
    const noteTopic = (n.frontmatter as Record<string, unknown> | null)?.topic;
    if (typeof noteTopic === "string" && noteTopic.trim()) return noteTopic.trim();
  }
  return "";
}

function noteRowToArtifact(
  note: NoteRecord,
  row: RawCloudVaultRow,
  manifest: VaultManifestV4,
  authorProfile: PublicProfileSummary | null,
): CommunityArtifactItem {
  const handleSlug = authorProfile?.username || row.user_id.slice(0, 8);
  const authorHandle = `@${handleSlug.replace(/^@+/, "")}`;
  const authorName =
    authorProfile?.full_name || authorProfile?.display_name || authorHandle;
  const fm = (note.frontmatter ?? {}) as Record<string, unknown>;
  const rawFormat = fm.public_format ?? fm.lens;
  const lens: PresentationLens =
    rawFormat === "atlas" ||
    rawFormat === "publication" ||
    rawFormat === "course" ||
    rawFormat === "template"
      ? rawFormat
      : resolveEffectiveLens(row, manifest);
  const svgKind = resolveSvgKind(manifest);
  const excerpt = extractSummarySlides([note], note.title)[0];
  const yamlFrontmatter: Record<string, string> = {};
  for (const [k, v] of Object.entries(fm)) {
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
      yamlFrontmatter[k] = String(v);
    } else if (Array.isArray(v)) {
      yamlFrontmatter[k] = v.join(", ");
    }
  }
  const federatedCount = (note.content.match(/\[\[@[^\]]+\]\]/g) ?? []).length;
  const outgoingCount = (note.content.match(/\[\[[^\]]+\]\]/g) ?? []).length;

  return {
    id: `note-work-${note.id}`,
    vaultId: row.id,
    leadNoteSlug: note.slug,
    title: note.title,
    excerpt,
    authorName,
    authorHandle,
    verifiedScholar: authorProfile?.account_status === "approved",
    format: resolveFormatFromLens(lens, svgKind),
    lens,
    workspaceMode: manifest.mode.primary_mode,
    presetOrigin: manifest.mode.preset_origin,
    topic: typeof fm.topic === "string" && fm.topic.trim() ? fm.topic.trim() : resolveTopic(row, [note]),
    curriculumSourceWorkId:
      typeof fm.curriculum_source_work_id === "string" && fm.curriculum_source_work_id.trim()
        ? fm.curriculum_source_work_id.trim()
        : null,
    struggleLog: extractStruggleLog(note.content, fm),
    visibility: "public_listed",
    vaultSlug: slugify(row.name),
    vaultTitle: row.name,
    nodesCount: 1,
    citationsCount: federatedCount,
    outgoingLinksCount: outgoingCount,
    forksCount: null,
    sparksCount: null,
    workSource: "note",
    updatedAt: formatRelativeDate(note.updated_at),
    epistemicStatus: String(fm.epistemic_status ?? "published"),
    license:
      typeof fm.license === "string" && fm.license.trim()
        ? fm.license.trim()
        : resolveEffectiveLicense(row, manifest),
    svgKind,
    slideSummaries: [excerpt],
    markdownPreview: note.content,
    yamlFrontmatter,
    sidraConfig: manifest,
    previewNotes: [
      {
        title: note.title,
        slug: note.slug,
        content: note.content,
        tags: Array.isArray(fm.tags) ? fm.tags.map(String) : [],
      },
    ],
  };
}

function vaultRowToArtifact(
  row: RawCloudVaultRow,
  notes: NoteRecord[],
  authorProfile: PublicProfileSummary | null,
): CommunityArtifactItem {
  const handleSlug = authorProfile?.username || row.user_id.slice(0, 8);
  const authorHandle = `@${handleSlug.replace(/^@+/, "")}`;
  const authorName =
    authorProfile?.full_name || authorProfile?.display_name || authorHandle;

  const sidraConfig = resolveSidraConfigFromVault(row);
  const lens: PresentationLens = resolveEffectiveLens(row, sidraConfig);
  const workspaceMode: WorkspaceModeId = sidraConfig.mode.primary_mode;
  const presetOrigin: PresetOrigin = sidraConfig.mode.preset_origin;
  const svgKind = resolveSvgKind(sidraConfig);
  const fileNotes = notes.filter(
    (n) => (n.frontmatter as Record<string, unknown> | null)?.type !== "folder",
  );
  const leadNote = fileNotes[0] ?? notes[0];
  const graphNodes = Array.isArray(row.graph_data?.nodes) ? row.graph_data.nodes : [];
  const leadFm = (leadNote?.frontmatter ?? {}) as Record<string, unknown>;
  const excerpt =
    row.description?.trim() ||
    extractSummarySlides(fileNotes, `Basis pengetahuan ${row.name}`)[0];

  const yamlFrontmatter: Record<string, string> = {};
  for (const [k, v] of Object.entries(leadFm)) {
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
      yamlFrontmatter[k] = String(v);
    } else if (Array.isArray(v)) {
      yamlFrontmatter[k] = v.join(", ");
    }
  }

  const effectiveVis = resolveEffectiveVisibility(row);

  return {
    id: row.id,
    vaultId: row.id,
    leadNoteSlug: leadNote?.slug || slugify(row.name),
    title: row.name,
    excerpt,
    authorName,
    authorHandle,
    verifiedScholar: authorProfile?.account_status === "approved",
    format: resolveFormatFromLens(lens, svgKind),
    lens,
    workspaceMode,
    presetOrigin,
    topic: resolveTopic(row, fileNotes),
    visibility: effectiveVis,
    vaultSlug: slugify(row.name),
    vaultTitle: row.name,
    nodesCount: Math.max(fileNotes.length, graphNodes.length),
    citationsCount: fileNotes.reduce(
      (sum, n) => sum + (n.content.match(/\[\[@[^\]]+\]\]/g) ?? []).length,
      0,
    ),
    outgoingLinksCount: fileNotes.reduce(
      (sum, n) => sum + (n.content.match(/\[\[[^\]]+\]\]/g) ?? []).length,
      0,
    ),
    forksCount: null,
    sparksCount: null,
    workSource: "vault",
    updatedAt: formatRelativeDate(row.updated_at),
    epistemicStatus: String(leadFm.epistemic_status ?? "evergreen"),
    license: resolveEffectiveLicense(row, sidraConfig),
    svgKind,
    struggleLog: extractStruggleLog(leadNote?.content, leadFm),
    slideSummaries: extractSummarySlides(fileNotes, excerpt),
    markdownPreview:
      leadNote?.content || `# ${row.name}\n\n${excerpt}`,
    yamlFrontmatter,
    sidraConfig,
    previewNotes: fileNotes.slice(0, 6).map((fn) => ({
      title: fn.title,
      slug: fn.slug,
      content: fn.content,
      tags: Array.isArray((fn.frontmatter as { tags?: unknown })?.tags)
        ? ((fn.frontmatter as { tags: unknown[] }).tags.map(String))
        : [],
    })),
  };
}

async function fetchPublishedNotesForVaults(
  vaultIds: string[],
): Promise<Map<string, NoteRecord[]>> {
  const byVault = new Map<string, NoteRecord[]>();
  if (vaultIds.length === 0) return byVault;

  try {
    const query = supabase
      .from("notes")
      .select("*")
      .eq("status", "published")
      .order("title", { ascending: true });

    const { data, error } =
      typeof (query as { in?: unknown }).in === "function"
        ? await query.in("vault_id", vaultIds).limit(250)
        : await query.limit(250);

    if (error || !Array.isArray(data)) return byVault;
    const idSet = new Set(vaultIds);
    for (const raw of data as NoteRecord[]) {
      if (!idSet.has(raw.vault_id)) continue;
      if (isNoteExcludedFromPublic(raw.frontmatter)) continue;
      const arr = byVault.get(raw.vault_id) ?? [];
      arr.push(raw);
      byVault.set(raw.vault_id, arr);
    }
  } catch {
    return byVault;
  }
  return byVault;
}

async function fetchCloudVaultRows(opts: {
  visibility?: "public_listed";
  userId?: string;
  ids?: string[];
}): Promise<RawCloudVaultRow[]> {
  if (supportsVaultVisibilityColumns !== false) {
    let q = supabase
      .from("user_vaults")
      .select(
        "id, user_id, name, description, visibility, default_license, graph_config, graph_data, updated_at",
      );
    if (opts.visibility) q = q.eq("visibility", opts.visibility);
    if (opts.userId) q = q.eq("user_id", opts.userId);
    if (opts.ids && opts.ids.length > 0) q = q.in("id", opts.ids);
    const { data, error } = await q.order("updated_at", { ascending: false }).limit(opts.visibility ? 50 : 100);
    if (!error) {
      supportsVaultVisibilityColumns = true;
      return Array.isArray(data) ? (data as RawCloudVaultRow[]) : [];
    }
    if (!isMissingColumnOrSchemaError(error)) {
      return [];
    }
    supportsVaultVisibilityColumns = false;
  }

  let fallbackQ = supabase
    .from("user_vaults")
    .select("id, user_id, name, description, graph_config, graph_data, updated_at");
  if (opts.userId) fallbackQ = fallbackQ.eq("user_id", opts.userId);
  if (opts.ids && opts.ids.length > 0) fallbackQ = fallbackQ.in("id", opts.ids);
  const { data: fallbackData, error: fallbackErr } = await fallbackQ
    .order("updated_at", { ascending: false })
    .limit(opts.visibility ? 80 : 100);

  if (fallbackErr || !Array.isArray(fallbackData)) return [];
  const rows = fallbackData as RawCloudVaultRow[];
  if (!opts.visibility) return rows;
  return rows.filter(
    (row) => resolveEffectiveVisibility(row) === opts.visibility,
  );
}

function publishedWorkRowToArtifact(
  work: PublishedWorkRow,
  authorProfile: PublicProfileSummary | null,
  matchingVault: RawCloudVaultRow | undefined,
  counts: { sparks?: number | null; forks?: number | null; citations?: number },
): CommunityArtifactItem {
  const handleSlug = authorProfile?.username || work.author_id.slice(0, 8);
  const authorHandle = `@${handleSlug.replace(/^@+/, "")}`;
  const authorName =
    authorProfile?.full_name || authorProfile?.display_name || authorHandle;
  const lens: PresentationLens =
    work.public_format === "course" ||
    work.public_format === "publication" ||
    work.public_format === "template"
      ? work.public_format
      : "atlas";
  const manifest = matchingVault
    ? resolveSidraConfigFromVault(matchingVault)
    : buildDefaultVaultManifestV4({
        vaultId: work.vault_id,
        name: matchingVault?.name ?? work.title,
        primaryMode: lens === "course" ? "study" : lens === "publication" ? "studio" : "atlas",
      });
  const svgKind = resolveSvgKind(manifest);
  const payload = (work.snapshot_payload ?? {}) as Record<string, unknown>;
  const markdownPreview =
    typeof payload.markdown === "string" && payload.markdown.trim()
      ? payload.markdown
      : `# ${work.title}\n\n${work.excerpt ?? ""}`;
  const excerpt = work.excerpt?.trim() || markdownPreview.slice(0, 140);
  const nodesCount =
    typeof payload.nodesCount === "number" && payload.nodesCount > 0 ? payload.nodesCount : 1;
  const vaultTitle = matchingVault?.name || work.title;

  return {
    id: `work-${work.id}`,
    publishedWorkId: work.id,
    versionNumber: work.version_number,
    contentSha256: work.content_sha256,
    curriculumSourceWorkId: work.curriculum_source_work_id,
    vaultId: work.vault_id,
    leadNoteSlug: work.slug,
    title: work.title,
    excerpt,
    authorName,
    authorHandle,
    verifiedScholar: authorProfile?.account_status === "approved",
    format: resolveFormatFromLens(lens, svgKind),
    lens,
    workspaceMode: manifest.mode.primary_mode,
    presetOrigin: manifest.mode.preset_origin,
    topic: work.topic?.trim() || "",
    visibility: (normalizeVisibility(work.visibility) ?? "public_listed"),
    vaultSlug: slugify(vaultTitle),
    vaultTitle,
    nodesCount,
    citationsCount: counts.citations ?? 0,
    forksCount: counts.forks ?? null,
    sparksCount: counts.sparks ?? null,
    workSource: work.root_note_id ? "note" : "vault",
    updatedAt: formatRelativeDate(work.published_at || work.updated_at),
    epistemicStatus: "published",
    license: work.license || "CC BY-SA 4.0",
    svgKind,
    struggleLog: extractStruggleLog(markdownPreview, undefined, payload.struggle_log),
    slideSummaries: [excerpt],
    markdownPreview,
    yamlFrontmatter: {
      public_format: work.public_format,
      version: String(work.version_number),
      ...(work.topic ? { topic: work.topic } : {}),
    },
    sidraConfig: manifest,
  };
}

async function enrichArtifactsCurriculumLineage(
  artifacts: CommunityArtifactItem[],
): Promise<CommunityArtifactItem[]> {
  if (artifacts.length === 0) return artifacts;
  const resolvedById = new Map<
    string,
    { title: string; handle: string | null; url: string | null }
  >();

  for (const item of artifacts) {
    if (item.publishedWorkId) {
      resolvedById.set(item.publishedWorkId, {
        title: item.title,
        handle: item.authorHandle,
        url: buildPublicUrl(
          item.authorHandle,
          item.vaultSlug,
          item.leadNoteSlug || undefined,
          item.versionNumber ?? null,
        ),
      });
    }
  }

  const missingIds = Array.from(
    new Set(
      artifacts
        .map((a) => a.curriculumSourceWorkId?.trim())
        .filter((id): id is string => Boolean(id) && !resolvedById.has(id)),
    ),
  );

  if (missingIds.length > 0) {
    try {
      const { data, error } = await supabase
        .from("published_works")
        .select("id, slug, title, author_id, version_number")
        .in("id", missingIds);

      if (!error && Array.isArray(data)) {
        const rows = data as Array<{
          id: string;
          slug: string;
          title: string;
          author_id: string;
          version_number: number;
        }>;
        const authorIds = Array.from(new Set(rows.map((r) => r.author_id).filter(Boolean)));
        const profEntries = await Promise.all(
          authorIds.map(async (uid) => {
            const prof = await ProfileService.getPublicProfileByHandle(uid).catch(() => null);
            return [uid, prof] as const;
          }),
        );
        const profById = new Map(profEntries);

        for (const r of rows) {
          const prof = profById.get(r.author_id);
          const cleanUser = prof?.username?.trim() || null;
          resolvedById.set(r.id, {
            title: r.title,
            handle: cleanUser ? `@${cleanUser}` : null,
            url: cleanUser
              ? buildPublicUrl(cleanUser, r.slug, r.slug, r.version_number ?? null)
              : null,
          });
        }
      }
    } catch {
      // Offline / schema fallback guard
    }
  }

  return artifacts.map((item) => {
    const srcId = item.curriculumSourceWorkId?.trim();
    if (!srcId) return item;
    const resolved = resolvedById.get(srcId);
    if (!resolved) return item;
    return {
      ...item,
      curriculumSourceTitle: item.curriculumSourceTitle ?? resolved.title,
      curriculumSourceHandle: item.curriculumSourceHandle ?? resolved.handle,
      curriculumSourceUrl: item.curriculumSourceUrl ?? resolved.url,
    };
  });
}

export class CommunityDiscoveryService {
  /** Memuat seluruh karya & template bervisibilitas `public_listed` dari `published_works` + fallback `user_vaults` (AC-2). */
  static async listPublicExploreArtifacts(): Promise<CommunityArtifactItem[]> {
    try {
      const [rows, publishedWorks] = await Promise.all([
        fetchCloudVaultRows({ visibility: "public_listed" }),
        SocialWorksService.listPublishedWorks({ visibility: "public_listed" }),
      ]);

      if (rows.length === 0 && publishedWorks.length === 0) {
        return [];
      }

      const vaultById = new Map<string, RawCloudVaultRow>(rows.map((r) => [r.id, r]));
      const userIds = Array.from(
        new Set([
          ...rows.map((r) => r.user_id).filter(Boolean),
          ...publishedWorks.map((w) => w.author_id).filter(Boolean),
        ]),
      );
      const vaultIds = rows.map((r) => r.id);
      const workIds = publishedWorks.map((w) => w.id);

      const [profileEntries, notesByVault, workCounts, workCitations] = await Promise.all([
        Promise.all(
          userIds.map(async (uid) => {
            const p = await ProfileService.getPublicProfileByHandle(uid);
            return [uid, p] as const;
          }),
        ),
        fetchPublishedNotesForVaults(vaultIds),
        SocialWorksService.getWorkCounts(workIds),
        workIds.length > 0
          ? SocialWorksService.listWorkCitations({ workIds })
          : Promise.resolve([] as CrossVaultCitationRow[]),
      ]);

      const profileMap = new Map<string, PublicProfileSummary | null>(profileEntries);
      const citationCountByWork = new Map<string, number>();
      for (const cit of workCitations) {
        citationCountByWork.set(
          cit.target_work_id,
          (citationCountByWork.get(cit.target_work_id) ?? 0) + 1,
        );
      }

      const workArtifacts = publishedWorks
        .filter((w) => {
          const prof = profileMap.get(w.author_id);
          return prof?.account_status !== "suspended" && prof?.account_status !== "pending_approval";
        })
        .map((w) =>
          publishedWorkRowToArtifact(w, profileMap.get(w.author_id) ?? null, vaultById.get(w.vault_id), {
            sparks: workCounts.sparksByWorkId?.get(w.id) ?? null,
            forks: workCounts.forksByWorkId?.get(w.id) ?? null,
            citations: citationCountByWork.get(w.id) ?? 0,
          }),
        );

      const coveredVaultIds = new Set(publishedWorks.map((w) => w.vault_id));
      const vaultArtifacts = rows
        .filter((row) => !coveredVaultIds.has(row.id))
        .filter((row) => {
          const prof = profileMap.get(row.user_id);
          return prof?.account_status !== "suspended" && prof?.account_status !== "pending_approval";
        })
        .map((row) =>
          vaultRowToArtifact(
            row,
            notesByVault.get(row.id) ?? [],
            profileMap.get(row.user_id) ?? null,
          ),
        );

      return await enrichArtifactsCurriculumLineage([...workArtifacts, ...vaultArtifacts]);
    } catch {
      return [];
    }
  }

  /** Memetakan Community Preset & reference vaults publik ke katalog Settings -> Workspace Preset. */
  static async listCommunityPresets(): Promise<WorkspacePresetEntry[]> {
    const artifacts = await this.listPublicExploreArtifacts();
    return artifacts
      .map((a) => {
        const cfg = a.sidraConfig;
        return {
          id: `community-${a.vaultSlug || a.id}`,
          name: a.title,
          group: "community" as const,
          primaryMode: cfg.mode.primary_mode,
          origin: "community_preset" as const,
          authorHandle: a.authorHandle,
          description: a.excerpt,
          badge: `Community · ${cfg.mode.primary_mode}`,
          configPatch: {
            primaryMode: cfg.mode.primary_mode,
            presetOrigin: "community_preset" as const,
            defaultView: cfg.views_defaults.default_explorer_view,
            reorganizeBy: cfg.views_defaults.default_group_by,
            restructureMode: cfg.views_defaults.restructure_mode,
            defaultSolver: cfg.canvas_defaults.solver,
            connectorStyle: cfg.canvas_defaults.connector_style,
            hideOrphanNodes: cfg.canvas_defaults.hide_orphans,
            defaultLens: a.lens,
            academyEnabled: cfg.study_rules.enabled,
            zenFocusMode: cfg.study_rules.zen_focus_mode,
            defaultTemplate: cfg.schema.default_template,
            requiredYaml: [...cfg.schema.required_yaml],
            strictValidation: cfg.schema.strict_validation,
          },
        };
      });
  }

  /** Memuat data profil dinamis untuk `/:username` (Supabase publik + VaultManager lokal bila owner). */
  static async loadScholarProfileData(params: {
    normalizedHandle: string;
    isOwner: boolean;
    viewerUserId?: string | null;
    viewerProfile?: {
      username?: string | null;
      display_name?: string | null;
      bio?: string | null;
      affiliation?: string | null;
      orcid_id?: string | null;
      headline?: string | null;
      avatar_url?: string | null;
      account_status?: string | null;
      preferences?: Record<string, unknown> | null;
    } | null;
  }): Promise<ScholarProfileBundle> {
    const empty: ScholarProfileBundle = {
      scholar: null,
      publicVaults: [],
      sharedVaults: [],
      privateLocalVaults: [],
      works: [],
      academyNodes: [],
      academyStatuses: {},
      constellationGraph: { nodes: [], links: [] },
      constellationNotes: [],
      citations: [],
      portfolioItems: [],
      enrollments: [],
      learnerProgress: [],
      mentorStatus: null,
    };

    const remoteProfile = await ProfileService.getPublicProfileByHandle(
      params.normalizedHandle,
    ).catch(() => null);

    const targetUserId =
      remoteProfile?.user_id || (params.isOwner ? params.viewerUserId : null) || null;

    if (!remoteProfile && !params.isOwner) {
      return empty;
    }

    if (
      remoteProfile &&
      (remoteProfile.account_status === "suspended" ||
        remoteProfile.account_status === "pending_approval")
    ) {
      return empty;
    }

    const displayName =
      remoteProfile?.full_name ||
      remoteProfile?.display_name ||
      params.viewerProfile?.display_name ||
      params.normalizedHandle;
    const username =
      remoteProfile?.username || params.viewerProfile?.username || params.normalizedHandle;
    const bio =
      remoteProfile?.bio ||
      params.viewerProfile?.bio ||
      "Membangun basis pengetahuan terbuka berbasis Plaintext Markdown & Graf Deterministik.";

    // 1. Ambil seluruh vault Supabase milik penulis ini
    let cloudVaults: RawCloudVaultRow[] = [];
    if (targetUserId) {
      cloudVaults = await fetchCloudVaultRows({ userId: targetUserId }).catch(() => []);
    }

    const notesByVault = await fetchPublishedNotesForVaults(cloudVaults.map((v) => v.id));

    const publicVaults: CommunityVaultItem[] = [];
    const privateLocalVaults: CommunityVaultItem[] = [];
    const works: CommunityArtifactItem[] = [];
    const constellationNotes: NoteRecord[] = [];
    const constellationNodes: Node[] = [];
    const constellationLinks: Link[] = [];
    const allAcademyCandidateNodes: Node[] = [];
    let activeAcademyConfig = buildDefaultVaultManifestV4({
      vaultId: "academy",
      name: "Academy",
      primaryMode: "academy",
    }).study_rules;

    const ownerSummary: PublicProfileSummary = remoteProfile ?? {
      user_id: targetUserId || "owner",
      username,
      display_name: displayName,
      full_name: displayName,
      avatar_url: params.viewerProfile?.avatar_url ?? null,
      bio,
      is_public: true,
      account_status: params.viewerProfile?.account_status ?? "approved",
    };

    const citations: CommunityCitationRecord[] = [];

    for (const row of cloudVaults) {
      const notes = notesByVault.get(row.id) ?? [];
      const cfg = resolveSidraConfigFromVault(row);
      const vis = resolveEffectiveVisibility(row);
      const fileCount = notes.filter(
        (n) => (n.frontmatter as Record<string, unknown> | null)?.type !== "folder",
      ).length;
      const graphNodesCount = Array.isArray(row.graph_data?.nodes)
        ? row.graph_data.nodes.length
        : 0;
      const vItem: CommunityVaultItem = {
        id: row.id,
        slug: slugify(row.name),
        title: row.name,
        description: row.description || `Ruang pengetahuan ${row.name}`,
        lens: resolveEffectiveLens(row, cfg),
        primaryMode: cfg.mode.primary_mode,
        defaultDeepExplorerView: cfg.views_defaults.default_explorer_view,
        presetOrigin: cfg.mode.preset_origin,
        origin:
          vis === "public_listed"
            ? "public_listed"
            : vis === "public_unlisted"
              ? "public_unlisted"
              : "cloud_private",
        notesCount: Math.max(fileCount, graphNodesCount),
        updatedAt: formatRelativeDate(row.updated_at),
        topic: resolveTopic(row, notes),
        svgKind: resolveSvgKind(cfg),
      };

      if (vis === "public_listed" || vis === "public_unlisted" || fileCount > 0) {
        publicVaults.push(vItem);
      } else if (params.isOwner) {
        privateLocalVaults.push(vItem);
      }

      if (vis === "public_listed") {
        const artifact = vaultRowToArtifact(row, notes, ownerSummary);
        works.push(artifact);

        for (const nr of notes) {
          constellationNotes.push(nr);
          if ((nr.frontmatter as Record<string, unknown> | null)?.academy_level) {
            activeAcademyConfig = cfg.study_rules;
            allAcademyCandidateNodes.push({
              id: nr.id,
              name: nr.title,
              content: nr.content,
              type: "file",
              parentId: null,
              depth: 1,
              tags: [],
            });
          }

          const crossRefs = nr.content.match(/\[\[@[^\]]+\]\]/g);
          if (crossRefs) {
            for (const ref of crossRefs) {
              citations.push({
                id: `${nr.id}-${ref}`,
                sourceHandle: `@${username}`,
                targetWikilink: ref,
                vaultSlug: slugify(row.name),
                noteTitle: nr.title,
                license: resolveEffectiveLicense(row, cfg),
              });
            }
          }
        }

        const g = await PublicReaderService.getPublishedGraph(row.id).catch(() => ({
          nodes: [],
          links: [],
        }));
        constellationNodes.push(...g.nodes);
        constellationLinks.push(...g.links);
      } else {
        for (const nr of notes) {
          const fm = (nr.frontmatter ?? {}) as Record<string, unknown>;
          if (nr.status === "published" && fm.visibility === "public_listed") {
            works.push(noteRowToArtifact(nr, row, cfg, ownerSummary));
          }
        }
      }
    }

    // 2. Bila pemilik profil login: gabungkan shared vaults & semua local VaultManager vaults (mis. Dubdub)
    const sharedVaults: CommunityVaultItem[] = [];
    const portfolioItems: PortfolioStudyItem[] = [];

    if (params.isOwner) {
      if (targetUserId) {
        try {
          const { data: memberships } = await supabase
            .from("vault_members")
            .select("vault_id, role")
            .eq("user_id", targetUserId);
          const sharedIds = (memberships ?? [])
            .map((m) => m.vault_id)
            .filter((id) => !cloudVaults.some((cv) => cv.id === id));
          if (sharedIds.length > 0) {
            const sharedRows = await fetchCloudVaultRows({ ids: sharedIds });
            for (const row of sharedRows) {
              const cfg = resolveSidraConfigFromVault(row);
              sharedVaults.push({
                id: row.id,
                slug: slugify(row.name),
                title: row.name,
                description: row.description || "Vault kolaborasi tim.",
                lens: resolveEffectiveLens(row, cfg),
                primaryMode: cfg.mode.primary_mode,
                defaultDeepExplorerView: cfg.views_defaults.default_explorer_view,
                presetOrigin: cfg.mode.preset_origin,
                origin: "shared",
                notesCount: Array.isArray(row.graph_data?.nodes) ? row.graph_data.nodes.length : 0,
                updatedAt: formatRelativeDate(row.updated_at),
                topic: "Kolaborasi",
                svgKind: resolveSvgKind(cfg),
              });
            }
          }
        } catch {
          // Offline / RLS guard
        }
      }

      const manager = getVaultManager();
      await manager.initialize().catch(() => undefined);
      const localVaults = manager.getAllVaults();
      const cloudIdSet = new Set(cloudVaults.map((v) => v.id));

      for (const lv of localVaults) {
        const gData = lv.graphService.getGraphData();
        const fileNodes = gData.nodes.filter((n) => n.type === "file");

        for (const fn of fileNodes.slice(0, 12)) {
          const fm = parseFrontmatter(fn.content ?? "");
          const fmMap = new Map(fm.properties.map((p) => [p.key.toLowerCase(), String(p.value)]));
          const rawStage = fmMap.get("epistemic_status")?.toLowerCase() ?? "seedling";
          const stage: PortfolioStudyStage =
            ["seedling", "budding", "evergreen", "published", "mastered"].includes(rawStage)
              ? (rawStage as PortfolioStudyStage)
              : "seedling";
          portfolioItems.push({
            id: `${lv.id}:${fn.id}`,
            vaultId: lv.id,
            noteId: fn.id,
            title: fn.name.replace(/\.md$/i, ""),
            noteSlug: slugify(fn.name),
            workspaceMode: "freeform",
            stage,
            tags: fn.tags.length > 0 ? fn.tags : ["catatan"],
            outgoingLinksCount: fn.wikilinks?.length ?? 0,
            keyword: fn.tags[0] || lv.name,
            updatedAt: formatRelativeDate(new Date(lv.lastModified).toISOString()),
            vaultTitle: lv.name,
          });
        }

        const isAlreadyListed = cloudIdSet.has(lv.id) || (lv.cloudId ? cloudIdSet.has(lv.cloudId) : false);
        if (!isAlreadyListed) {
          privateLocalVaults.push({
            id: lv.id,
            slug: slugify(lv.name),
            title: lv.name,
            description:
              lv.location === "folder"
                ? "Vault folder lokal di harddisk via File System Access API."
                : "Vault tersimpan lokal di IndexedDB peramban.",
            lens: "atlas",
            primaryMode: "freeform",
            defaultDeepExplorerView: "graph",
            presetOrigin: "core_preset",
            origin: lv.location === "folder" ? "local_folder" : "indexed_db",
            notesCount: fileNodes.length,
            updatedAt: formatRelativeDate(new Date(lv.lastModified).toISOString()),
            topic: "Lokal",
            svgKind: "mindmap",
          });
        }
      }
    }

    const derivedAcademy = deriveAcademyTreeFromNodes(
      allAcademyCandidateNodes,
      activeAcademyConfig,
    );

    const cloudVaultById = new Map(cloudVaults.map((cv) => [cv.id, cv]));
    const [
      authorWorksDb,
      followCounts,
      mentorStatus,
      enrollments,
      learnerProgress,
    ] = targetUserId
      ? await Promise.all([
          SocialWorksService.listPublishedWorks({
            authorId: targetUserId,
            visibility: params.isOwner ? undefined : "public_listed",
          }),
          SocialWorksService.getFollowCounts(targetUserId, params.viewerUserId),
          SocialWorksService.getLearnerMentorStatus(targetUserId),
          params.isOwner ? SocialWorksService.listUserEnrollments(targetUserId) : Promise.resolve([]),
          params.isOwner ? SocialWorksService.listLearnerProgress(targetUserId) : Promise.resolve([]),
        ])
      : [[], { followersCount: null, isFollowing: false }, null, [], []];

    if (authorWorksDb.length > 0) {
      const dbWorkIds = authorWorksDb.map((w) => w.id);
      const [dbCounts, dbCitations] = await Promise.all([
        SocialWorksService.getWorkCounts(dbWorkIds),
        SocialWorksService.listWorkCitations({ workIds: dbWorkIds }),
      ]);
      const dbCitCountByWork = new Map<string, number>();
      const authorWorkIdSet = new Set(dbWorkIds);
      const dbWorkById = new Map(authorWorksDb.map((w) => [w.id, w]));

      for (const cit of dbCitations) {
        if (authorWorkIdSet.has(cit.target_work_id)) {
          dbCitCountByWork.set(cit.target_work_id, (dbCitCountByWork.get(cit.target_work_id) ?? 0) + 1);
        }
        const isIncoming = authorWorkIdSet.has(cit.target_work_id);
        const ownWork = dbWorkById.get(isIncoming ? cit.target_work_id : cit.source_work_id);
        citations.unshift({
          id: `db-cit-${cit.id}`,
          direction: isIncoming ? "incoming" : "outgoing",
          relationType: cit.relation_type,
          contextExcerpt: cit.context_excerpt,
          sourceWorkTitle: isIncoming ? undefined : ownWork?.title,
          targetWorkTitle: isIncoming ? ownWork?.title : undefined,
          sourceHandle: `@${username}`,
          targetWikilink: cit.context_excerpt || cit.target_work_id,
          vaultSlug: slugify(ownWork?.title || username),
          noteTitle: ownWork?.title || cit.relation_type,
          license: ownWork?.license || "CC BY-SA 4.0",
        });
      }

      const dbWorkArtifacts = authorWorksDb.map((w) =>
        publishedWorkRowToArtifact(w, ownerSummary, cloudVaultById.get(w.vault_id), {
          sparks: dbCounts.sparksByWorkId?.get(w.id) ?? null,
          forks: dbCounts.forksByWorkId?.get(w.id) ?? null,
          citations: dbCitCountByWork.get(w.id) ?? 0,
        }),
      );
      const coveredVaultIds = new Set(authorWorksDb.map((w) => w.vault_id));
      const remainingWorks = works.filter((w) => !w.vaultId || !coveredVaultIds.has(w.vaultId));
      const mergedWorks = await enrichArtifactsCurriculumLineage([...dbWorkArtifacts, ...remainingWorks]);
      works.splice(0, works.length, ...mergedWorks);
    }

    const profilePrefs =
      (remoteProfile as { preferences?: Record<string, unknown> | null } | null)?.preferences ??
      params.viewerProfile?.preferences ??
      null;
    const realAffiliation =
      (remoteProfile?.affiliation?.trim() ||
        params.viewerProfile?.affiliation?.trim() ||
        (typeof profilePrefs?.affiliation === "string" ? profilePrefs.affiliation.trim() : "")) ||
      null;
    const realOrcid =
      (remoteProfile?.orcid_id?.trim() ||
        params.viewerProfile?.orcid_id?.trim() ||
        (typeof profilePrefs?.orcid_id === "string" ? profilePrefs.orcid_id.trim() : "")) ||
      null;
    const realHeadline =
      (remoteProfile?.headline?.trim() ||
        params.viewerProfile?.headline?.trim() ||
        (typeof profilePrefs?.headline === "string" ? profilePrefs.headline.trim() : "")) ||
      null;

    const scholar: CommunityScholarRecord = {
      userId: targetUserId ?? undefined,
      handle: `@${username}`,
      normalizedHandle: slugify(username) || params.normalizedHandle,
      name: displayName,
      initials: initialsFrom(displayName),
      title:
        realHeadline ||
        (params.isOwner ? "Pemilik & Arsitek Pengetahuan Sidra" : "Cendekiawan Publik Sidra"),
      headline: realHeadline,
      affiliation: realAffiliation,
      orcid: realOrcid,
      isMentor: mentorStatus?.isMentor ?? false,
      bio,
      verifiedScholar: (remoteProfile?.account_status ?? params.viewerProfile?.account_status) === "approved",
      avatarUrl: remoteProfile?.avatar_url ?? params.viewerProfile?.avatar_url ?? null,
      stats: {
        citations: citations.length,
        publishedWorks: works.length,
        publicVaults: publicVaults.length,
        followersCount: followCounts.followersCount,
        lmsMastery: null,
      },
    };

    return {
      scholar,
      publicVaults,
      sharedVaults,
      privateLocalVaults,
      works,
      academyNodes: derivedAcademy.nodes,
      academyStatuses: derivedAcademy.statuses,
      constellationGraph: { nodes: constellationNodes, links: constellationLinks },
      constellationNotes,
      citations,
      portfolioItems,
      enrollments,
      learnerProgress,
      mentorStatus,
    };
  }
}

registerDomainPort("communityPresets", {
  listCommunityPresets: () => CommunityDiscoveryService.listCommunityPresets(),
});
