/**
 * Unified Hierarchical Publishing Service (`Fase 5E`).
 *
 * Single publishing pipeline for Vault, Folder (recursive subtree + ancestors),
 * and single Note scopes. Enforces `visibility: private` / `publish: false`
 * subtree exclusions, top-down `parent_note_id` DB wiring, immutable
 * `published_works` snapshots (`work_scope`), and RLS-guarded subtree unpublish.
 */

import { supabase } from "@/global/api/supabaseClient";
import { isMissingColumnOrSchemaError } from "@/global/api/supabaseSchemaFallback";
import { parseFrontmatter } from "@/global/utils/frontmatter";
import type { Node } from "@/global/types/graph.types";
import {
  isNoteExcludedFromPublic,
  type PublicFormat,
} from "@/domains/auth/shared/api/policyEngine";
import {
  SocialWorksService,
  type PublishWorkSnapshotResult,
} from "@/domains/community/shared/api/SocialWorksService";
import { NoteService } from "@/domains/vault/shared/api/NoteService";
import { computeSha256Hex } from "@/domains/vault/shared/api/SidraAssetsDB";
import type {
  NoteRecord,
  PublishedWorkScope,
  VaultVisibility,
} from "@/types/collaboration";

export type PublishableNode = Node & {
  frontmatter?: Record<string, unknown>;
};

export interface SubtreePublishPlan {
  scope: PublishedWorkScope;
  rootNode: PublishableNode | null;
  ancestorFolders: PublishableNode[];
  includedNodes: PublishableNode[];
  excludedPrivateNodes: PublishableNode[];
  folderCount: number;
  fileCount: number;
  mediaCount: number;
}

export interface VaultPublishWorkInput {
  authorId: string;
  vaultId: string;
  nodes: PublishableNode[];
  scope: PublishedWorkScope;
  rootLocalId?: string | null;
  slug?: string;
  title: string;
  excerpt?: string | null;
  publicFormat: PublicFormat;
  topic?: string | null;
  visibility: VaultVisibility;
  license?: string;
  allowCitation?: boolean;
  allowFork?: boolean;
  curriculumSourceWorkId?: string | null;
  updateVaultVisibility?: boolean;
}

export interface VaultPublishWorkResult {
  plan: SubtreePublishPlan;
  contentSha256: string;
  publishedRecords: NoteRecord[];
  snapshotResult: PublishWorkSnapshotResult;
}

export interface UnpublishWorkInput {
  vaultId: string;
  scope: PublishedWorkScope;
  rootNoteId?: string | null;
  slug?: string | null;
  fallbackNoteIds?: string[];
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function extractNodeFrontmatter(
  node: Pick<PublishableNode, "content" | "frontmatter">,
): Record<string, unknown> {
  const parsed: Record<string, unknown> = {};
  const info = parseFrontmatter(node.content || "");
  for (const prop of info.properties) {
    parsed[prop.key] = prop.value;
  }
  return {
    ...parsed,
    ...(node.frontmatter ?? {}),
  };
}

/**
 * Returns `true` when YAML frontmatter (from `content` or attached object)
 * excludes the node from public publication (`visibility: private`, `private: true`, or `publish: false`).
 */
export function isNodePrivateForPublish(
  node: Pick<PublishableNode, "content" | "frontmatter">,
): boolean {
  const fm = extractNodeFrontmatter(node);
  if (isNoteExcludedFromPublic(fm)) return true;
  if (fm.publish === false) return true;
  if (typeof fm.publish === "string" && fm.publish.trim().toLowerCase() === "false") {
    return true;
  }
  return false;
}

function compareNodesForPublish(a: PublishableNode, b: PublishableNode): number {
  if (a.type === "folder" && b.type !== "folder") return -1;
  if (a.type !== "folder" && b.type === "folder") return 1;
  return a.name.localeCompare(b.name, "en");
}

function collectAncestorFolders(
  byId: Map<string, PublishableNode>,
  startParentId: string | null,
): PublishableNode[] {
  const ancestors: PublishableNode[] = [];
  const visited = new Set<string>();
  let cursor = startParentId;

  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const parent = byId.get(cursor);
    if (!parent) break;
    if (parent.type === "folder") {
      if (isNodePrivateForPublish(parent)) break;
      ancestors.push(parent);
    }
    cursor = parent.parentId;
  }

  ancestors.reverse();
  return ancestors;
}

function countEmbeddedMediaRefs(nodes: PublishableNode[]): number {
  const uniqueRefs = new Set<string>();
  const wikiEmbedRegex = /!\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g;
  const mdImageRegex = /!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

  for (const node of nodes) {
    if (node.type === "media" || node.type === "pdf") {
      uniqueRefs.add(`node:${node.id}`);
      continue;
    }
    const content = node.content || "";
    let m: RegExpExecArray | null;
    wikiEmbedRegex.lastIndex = 0;
    while ((m = wikiEmbedRegex.exec(content)) !== null) {
      const target = m[1].trim();
      if (target) uniqueRefs.add(`embed:${target}`);
    }
    mdImageRegex.lastIndex = 0;
    while ((m = mdImageRegex.exec(content)) !== null) {
      const url = m[1].trim();
      if (url) uniqueRefs.add(`img:${url}`);
    }
  }

  return uniqueRefs.size;
}

/**
 * Computes a deterministic, top-down publish plan across `vault`, `folder`, or
 * `note` scope. Private folders exclude their entire descendant subtree.
 */
export function computeSubtreePublishPlan(
  nodes: PublishableNode[],
  opts: { scope: PublishedWorkScope; rootLocalId?: string | null },
): SubtreePublishPlan {
  const byId = new Map<string, PublishableNode>();
  const childrenByParent = new Map<string | null, PublishableNode[]>();

  for (const node of nodes) {
    byId.set(node.id, node);
    const key = node.parentId && node.parentId !== node.id ? node.parentId : null;
    const bucket = childrenByParent.get(key) ?? [];
    bucket.push(node);
    childrenByParent.set(key, bucket);
  }
  for (const bucket of childrenByParent.values()) {
    bucket.sort(compareNodesForPublish);
  }

  const includedNodes: PublishableNode[] = [];
  const excludedPrivateNodes: PublishableNode[] = [];
  const visited = new Set<string>();

  const collectExcludedSubtree = (node: PublishableNode) => {
    if (visited.has(node.id)) return;
    visited.add(node.id);
    excludedPrivateNodes.push(node);
    for (const child of childrenByParent.get(node.id) ?? []) {
      collectExcludedSubtree(child);
    }
  };

  const traversePublishable = (node: PublishableNode) => {
    if (visited.has(node.id)) return;
    if (isNodePrivateForPublish(node)) {
      collectExcludedSubtree(node);
      return;
    }
    visited.add(node.id);
    includedNodes.push(node);
    for (const child of childrenByParent.get(node.id) ?? []) {
      traversePublishable(child);
    }
  };

  let rootNode: PublishableNode | null = null;
  let ancestorFolders: PublishableNode[] = [];

  if (opts.scope === "vault") {
    const roots = childrenByParent.get(null) ?? [];
    for (const root of roots) {
      traversePublishable(root);
    }
    // Include disconnected orphans whose parentId is missing from node array
    for (const node of [...nodes].sort(compareNodesForPublish)) {
      if (!visited.has(node.id) && !byId.has(node.parentId ?? "")) {
        traversePublishable(node);
      }
    }
  } else if (opts.scope === "folder") {
    rootNode = opts.rootLocalId ? byId.get(opts.rootLocalId) ?? null : null;
    if (rootNode) {
      ancestorFolders = collectAncestorFolders(byId, rootNode.parentId);
      traversePublishable(rootNode);
    }
  } else {
    rootNode = opts.rootLocalId ? byId.get(opts.rootLocalId) ?? null : null;
    if (rootNode) {
      ancestorFolders = collectAncestorFolders(byId, rootNode.parentId);
      if (isNodePrivateForPublish(rootNode)) {
        visited.add(rootNode.id);
        excludedPrivateNodes.push(rootNode);
      } else {
        visited.add(rootNode.id);
        includedNodes.push(rootNode);
      }
    }
  }

  const folderCount = includedNodes.filter((n) => n.type === "folder").length;
  const fileCount = includedNodes.filter((n) => n.type !== "folder").length;
  const mediaCount = countEmbeddedMediaRefs(includedNodes);

  return {
    scope: opts.scope,
    rootNode,
    ancestorFolders,
    includedNodes,
    excludedPrivateNodes,
    folderCount,
    fileCount,
    mediaCount,
  };
}

function mergeUniqueOrderedNodes(plan: SubtreePublishPlan): PublishableNode[] {
  const seen = new Set<string>();
  const ordered: PublishableNode[] = [];
  for (const node of [...plan.ancestorFolders, ...plan.includedNodes]) {
    if (!seen.has(node.id)) {
      seen.add(node.id);
      ordered.push(node);
    }
  }
  return ordered;
}

/** Computes deterministic SHA-256 hash over publishable subtree & metadata. */
export async function computeSubtreeContentHash(
  plan: SubtreePublishPlan,
  meta: { title: string; publicFormat: PublicFormat; visibility: VaultVisibility },
): Promise<string> {
  const ordered = mergeUniqueOrderedNodes(plan);
  const canonicalPayload = JSON.stringify({
    scope: plan.scope,
    rootId: plan.rootNode?.id ?? null,
    title: meta.title.trim(),
    publicFormat: meta.publicFormat,
    visibility: meta.visibility,
    nodes: ordered.map((n) => ({
      id: n.id,
      name: n.name,
      type: n.type,
      parentId: n.parentId,
      depth: n.depth,
      content: n.content || "",
      tags: [...(n.tags ?? [])].sort(),
    })),
  });
  return computeSha256Hex(canonicalPayload);
}

/** Compares current publishable subtree hash against last published release hash. */
export async function detectUnpublishedChanges(
  nodes: PublishableNode[],
  opts: {
    scope: PublishedWorkScope;
    rootLocalId?: string | null;
    title: string;
    publicFormat: PublicFormat;
    visibility: VaultVisibility;
    lastPublishedSha256?: string | null;
  },
): Promise<{
  hasChanges: boolean;
  currentSha256: string;
  lastPublishedSha256: string | null;
  plan: SubtreePublishPlan;
}> {
  const plan = computeSubtreePublishPlan(nodes, {
    scope: opts.scope,
    rootLocalId: opts.rootLocalId,
  });
  const currentSha256 = await computeSubtreeContentHash(plan, {
    title: opts.title,
    publicFormat: opts.publicFormat,
    visibility: opts.visibility,
  });
  const last = opts.lastPublishedSha256 ?? null;
  return {
    hasChanges: plan.includedNodes.length > 0 && currentSha256 !== last,
    currentSha256,
    lastPublishedSha256: last,
    plan,
  };
}

export class VaultPublishService {
  static async publishWork(
    input: VaultPublishWorkInput,
  ): Promise<VaultPublishWorkResult> {
    const plan = computeSubtreePublishPlan(input.nodes, {
      scope: input.scope,
      rootLocalId: input.rootLocalId,
    });

    if (plan.includedNodes.length === 0) {
      throw new Error(
        "No publishable nodes remain after excluding items with visibility: private.",
      );
    }

    const orderedNodes = mergeUniqueOrderedNodes(plan);
    const contentSha256 = await computeSubtreeContentHash(plan, {
      title: input.title,
      publicFormat: input.publicFormat,
      visibility: input.visibility,
    });

    const dbIdByLocalId = new Map<string, string>();
    const publishedRecords: NoteRecord[] = [];
    const noteStatus =
      input.visibility === "public_listed" || input.visibility === "public_unlisted"
        ? "published"
        : "in_review";

    for (const node of orderedNodes) {
      const parentNoteId =
        node.parentId && dbIdByLocalId.has(node.parentId)
          ? (dbIdByLocalId.get(node.parentId) ?? null)
          : null;
      const cleanTitle = node.name.replace(/\.md$/i, "") || "Untitled";
      const nodeFm = extractNodeFrontmatter(node);
      const record = await NoteService.publishOrUpdateNote({
        vaultId: input.vaultId,
        nodeId: node.id,
        localNodeId: node.id,
        title: cleanTitle,
        content:
          node.content || (node.type === "folder" ? "Folder Overview" : ""),
        status: noteStatus,
        frontmatter: {
          ...nodeFm,
          license: input.license || (nodeFm.license as string) || "CC BY-SA 4.0",
        },
        nodeType: node.type,
        parentNoteId,
        parentLocalId: node.parentId ?? null,
        depth: node.depth ?? 0,
      });
      dbIdByLocalId.set(node.id, record.id);
      publishedRecords.push(record);
    }

    // Only mutate user_vaults.visibility explicitly for vault-scoped publishes or opt-in flag.
    if (input.scope === "vault" || input.updateVaultVisibility === true) {
      try {
        await supabase
          .from("user_vaults")
          .update({
            visibility: input.visibility,
            updated_at: new Date().toISOString(),
          })
          .eq("id", input.vaultId);
      } catch {
        // Ignore on unmigrated schemas lacking user_vaults.visibility
      }
    }

    const resolvedRootNoteId = input.rootLocalId
      ? (dbIdByLocalId.get(input.rootLocalId) ?? null)
      : (publishedRecords[0]?.id ?? null);

    const workSlug =
      input.slug?.trim().toLowerCase() ||
      NoteService.slugify(input.title) ||
      `work-${input.vaultId.slice(0, 8)}`;

    const snapshotNodes = orderedNodes.map((node) => ({
      id: node.id,
      dbId: dbIdByLocalId.get(node.id) ?? null,
      name: node.name,
      type: node.type,
      parentId: node.parentId,
      depth: node.depth ?? 0,
      content:
        node.content || (node.type === "folder" ? "Folder Overview" : ""),
      tags: node.tags ?? [],
      frontmatter: extractNodeFrontmatter(node),
    }));

    const snapshotResult = await SocialWorksService.publishWorkSnapshot({
      authorId: input.authorId,
      vaultId: input.vaultId,
      rootNoteId: resolvedRootNoteId,
      slug: workSlug,
      title: input.title,
      excerpt: input.excerpt ?? null,
      publicFormat: input.publicFormat,
      topic: input.topic ?? null,
      visibility: input.visibility,
      license: input.license ?? "CC BY-SA 4.0",
      allowCitation: input.allowCitation ?? true,
      allowFork: input.allowFork ?? true,
      workScope: input.scope,
      curriculumSourceWorkId: input.curriculumSourceWorkId ?? null,
      snapshotPayload: {
        work_scope: input.scope,
        root_local_id: input.rootLocalId ?? null,
        root_note_id: resolvedRootNoteId,
        nodes: snapshotNodes,
      },
    });

    return {
      plan,
      contentSha256,
      publishedRecords,
      snapshotResult,
    };
  }

  static async unpublishWork(
    input: UnpublishWorkInput,
  ): Promise<{ unpublishedCount: number; schemaFallbackUsed?: boolean }> {
    const nowIso = new Date().toISOString();
    let unpublishedCount = 0;
    let schemaFallbackUsed = false;

    if (
      input.scope === "folder" &&
      input.rootNoteId &&
      UUID_REGEX.test(input.rootNoteId)
    ) {
      const { data: rpcCount, error: rpcErr } = await supabase.rpc(
        "set_note_subtree_status",
        {
          p_root: input.rootNoteId,
          p_status: "draft",
        },
      );

      if (
        rpcErr &&
        (isMissingColumnOrSchemaError(rpcErr) ||
          rpcErr.code === "42883" ||
          /set_note_subtree_status/i.test(rpcErr.message ?? ""))
      ) {
        schemaFallbackUsed = true;
        const fallbackIds = Array.from(
          new Set(
            [input.rootNoteId, ...(input.fallbackNoteIds ?? [])].filter((id) =>
              UUID_REGEX.test(id),
            ),
          ),
        );
        if (fallbackIds.length > 0) {
          const { data: fallbackRows } = await supabase
            .from("notes")
            .update({ status: "draft", published_at: null, updated_at: nowIso })
            .in("id", fallbackIds)
            .select("id");
          unpublishedCount = Array.isArray(fallbackRows)
            ? fallbackRows.length
            : fallbackIds.length;
        }
      } else if (rpcErr) {
        throw new Error(`Failed to unpublish folder subtree: ${rpcErr.message}`);
      } else {
        unpublishedCount = typeof rpcCount === "number" ? rpcCount : 1;
      }
    } else if (
      input.scope === "note" &&
      input.rootNoteId &&
      UUID_REGEX.test(input.rootNoteId)
    ) {
      await NoteService.unpublishNote(input.rootNoteId);
      unpublishedCount = 1;
    } else if (input.scope === "vault") {
      const { data: noteRows, error: vaultNoteErr } = await supabase
        .from("notes")
        .update({ status: "draft", published_at: null, updated_at: nowIso })
        .eq("vault_id", input.vaultId)
        .select("id");
      if (vaultNoteErr) {
        throw new Error(
          `Failed to unpublish vault notes: ${vaultNoteErr.message}`,
        );
      }
      unpublishedCount = Array.isArray(noteRows) ? noteRows.length : 0;

      try {
        await supabase
          .from("user_vaults")
          .update({ visibility: "private", updated_at: nowIso })
          .eq("id", input.vaultId);
      } catch {
        // Ignore on unmigrated schemas
      }
    }

    try {
      let query = supabase
        .from("published_works")
        .update({ visibility: "private", updated_at: nowIso })
        .eq("vault_id", input.vaultId);
      if (input.slug) {
        query = query.eq("slug", input.slug.trim().toLowerCase());
      }
      await query;
    } catch {
      // Ignore if published_works is not yet migrated on remote
    }

    return { unpublishedCount, schemaFallbackUsed };
  }
}
