import { parseFrontmatter } from "@/domains/editor/shared/utils/frontmatterField";
import type { Node } from "@/domains/graph/shared/utils/graph.types";
import type { WorkspaceModeId } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import type { DeepExplorerItem } from "@/domains/workspace/shared/utils/deepExplorerTypes";

export interface VaultHealthSnapshot {
  id: string;
  location: "folder" | "cloud";
  cloudSync: boolean;
  nodes: readonly Node[];
  linkCount: number;
  orphanedNodes: number;
  requiredYamlKeys?: readonly string[];
}

export interface CrossVaultTelemetry {
  totalVaults: number;
  localCount: number;
  cloudCount: number;
  totalNotes: number;
  totalLinks: number;
  orphanedNotes: number;
  connectedRatio: number;
  yamlHealthPercent: number;
  openKmrCount: number;
  totalBackupCount: number;
}

export interface DerivedTreeNode {
  id: string;
  name: string;
  kind: "folder" | "file";
  item?: DeepExplorerItem;
  children: DerivedTreeNode[];
  totalNotesCount: number;
}

const VALID_MODES = new Set<WorkspaceModeId>(["freeform", "atlas", "studio", "study", "academy"]);

/** Extracts `mode.primary_mode` embedded inside a vault's persisted graphConfig payload (v4 or legacy v3). */
export function extractVaultPrimaryMode(graphConfig: unknown): WorkspaceModeId {
  if (!graphConfig || typeof graphConfig !== "object") return "freeform";
  const gc = graphConfig as {
    sidra_manifest_v4?: { mode?: { primary_mode?: string } };
    sidra_config_v3?: { mode?: { primary_mode?: string } };
  };
  const candidate = (
    gc.sidra_manifest_v4?.mode?.primary_mode ?? gc.sidra_config_v3?.mode?.primary_mode
  ) as WorkspaceModeId | undefined;
  return candidate && VALID_MODES.has(candidate) ? candidate : "freeform";
}

/** Extracts required YAML keys declared inside embedded `sidra_manifest_v4` or `sidra_config_v3`. */
export function extractRequiredYamlKeys(graphConfig: unknown): string[] {
  if (!graphConfig || typeof graphConfig !== "object") return [];
  const gc = graphConfig as {
    sidra_manifest_v4?: { schema?: { required_yaml?: unknown } };
    sidra_config_v3?: { schema?: { required_yaml?: unknown } };
  };
  const keys = gc.sidra_manifest_v4?.schema?.required_yaml ?? gc.sidra_config_v3?.schema?.required_yaml;
  return Array.isArray(keys) ? keys.filter((k): k is string => typeof k === "string") : [];
}

/** Computes 0-100 YAML frontmatter health score across non-folder notes in a vault. */
export function computeYamlHealthScore(
  nodes: readonly Pick<Node, "type" | "content">[],
  requiredKeys?: readonly string[],
): number {
  const fileNodes = nodes.filter((n) => n.type !== "folder");
  if (fileNodes.length === 0) return 100;

  const normalizedReq = (requiredKeys ?? []).map((k) => k.trim().toLowerCase()).filter(Boolean);
  let scoreSum = 0;

  for (const node of fileNodes) {
    const parsed = parseFrontmatter(node.content ?? "");
    if (parsed.error) continue;
    const keys = new Set(parsed.properties.map((p) => p.key.trim().toLowerCase()));
    if (normalizedReq.length > 0) {
      let matched = 0;
      for (const req of normalizedReq) {
        if (keys.has(req)) matched += 1;
      }
      scoreSum += matched / normalizedReq.length;
    } else if (keys.size > 0) {
      scoreSum += 1;
    }
  }

  return Math.round((scoreSum / fileNodes.length) * 100);
}

/** Aggregates cross-vault knowledge telemetry for the Creator Dashboard KPI strip. */
export function computeCrossVaultTelemetry(
  snapshots: readonly VaultHealthSnapshot[],
  openKmrCount: number,
  totalBackupCount: number,
): CrossVaultTelemetry {
  let localCount = 0;
  let cloudCount = 0;
  let totalNotes = 0;
  let totalLinks = 0;
  let orphanedNotes = 0;
  let yamlScoreTotal = 0;
  let vaultsWithNotes = 0;

  for (const snap of snapshots) {
    if (snap.location === "folder") localCount += 1;
    if (snap.cloudSync) cloudCount += 1;

    const filesCount = snap.nodes.filter((n) => n.type !== "folder").length;
    totalNotes += filesCount;
    totalLinks += snap.linkCount;
    orphanedNotes += snap.orphanedNodes;

    if (filesCount > 0) {
      vaultsWithNotes += 1;
      yamlScoreTotal += computeYamlHealthScore(snap.nodes, snap.requiredYamlKeys);
    }
  }

  const connectedRatio =
    totalNotes > 0
      ? Math.max(0, Math.min(100, Math.round(((totalNotes - orphanedNotes) / totalNotes) * 100)))
      : 100;
  const yamlHealthPercent =
    vaultsWithNotes > 0 ? Math.round(yamlScoreTotal / vaultsWithNotes) : 100;

  return {
    totalVaults: snapshots.length,
    localCount,
    cloudCount,
    totalNotes,
    totalLinks,
    orphanedNotes,
    connectedRatio,
    yamlHealthPercent,
    openKmrCount,
    totalBackupCount,
  };
}

/** Builds a deterministic folder-then-file tree for the ADR-0008 Derived `Tree` view. */
export function buildDerivedTree(
  items: readonly DeepExplorerItem[],
  rawNodes: readonly Node[],
): DerivedTreeNode[] {
  const folderMap = new Map<string, DerivedTreeNode>();

  for (const node of rawNodes) {
    if (node.type === "folder") {
      folderMap.set(node.id, {
        id: node.id,
        name: node.name,
        kind: "folder",
        children: [],
        totalNotesCount: 0,
      });
    }
  }

  const roots: DerivedTreeNode[] = [];
  for (const node of rawNodes) {
    if (node.type === "folder") {
      const entry = folderMap.get(node.id)!;
      const parent = node.parentId ? folderMap.get(node.parentId) : undefined;
      if (parent) parent.children.push(entry);
      else roots.push(entry);
    }
  }

  for (const item of items) {
    const fileTreeNode: DerivedTreeNode = {
      id: item.id,
      name: item.name,
      kind: "file",
      item,
      children: [],
      totalNotesCount: 1,
    };
    const parentId = item.rawNode.parentId;
    const parentFolder = parentId ? folderMap.get(parentId) : undefined;
    if (parentFolder) parentFolder.children.push(fileTreeNode);
    else roots.push(fileTreeNode);
  }

  const finalize = (nodes: DerivedTreeNode[]): number => {
    nodes.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === "folder" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    let sum = 0;
    for (const child of nodes) {
      if (child.kind === "folder") {
        child.totalNotesCount = finalize(child.children);
        sum += child.totalNotesCount;
      } else {
        sum += 1;
      }
    }
    return sum;
  };

  finalize(roots);
  return roots;
}

export const PORTFOLIO_STAGE_COLUMNS: readonly {
  id: "seedling" | "budding" | "evergreen" | "published" | "mastered";
  label: string;
  scope: string;
}[] = [
  { id: "seedling", label: "Seedling", scope: "Catatan Awal" },
  { id: "budding", label: "Budding", scope: "Sintesis" },
  { id: "evergreen", label: "Evergreen", scope: "Editorial Studio" },
  { id: "published", label: "Published", scope: "Rilis Publik" },
  { id: "mastered", label: "Mastered", scope: "Academy Study" },
];

export interface PortfolioTreeInputItem {
  id: string;
  vaultId?: string;
  noteId?: string;
  title: string;
  vaultTitle: string;
  stage: "seedling" | "budding" | "evergreen" | "published" | "mastered";
  tags?: readonly string[];
  outgoingLinksCount: number;
  keyword: string;
}

export interface PortfolioTreeVaultRef {
  id: string;
  name: string;
  nodes: readonly Node[];
}

function toPortfolioExplorerItem(
  item: PortfolioTreeInputItem,
  matchedVault?: PortfolioTreeVaultRef,
): DeepExplorerItem {
  const rawNode = matchedVault?.nodes.find((n) => n.id === (item.noteId ?? item.id)) ?? {
    id: item.noteId ?? item.id,
    name: item.title,
    content: "",
    type: "file" as const,
    parentId: null,
    depth: 0,
    tags: [...(item.tags ?? [])],
  };
  return {
    id: rawNode.id,
    name: item.title,
    folderPath: item.vaultTitle,
    type: "file",
    depth: rawNode.depth,
    tags: [...(item.tags ?? [])],
    outgoingLinks: Array.from({ length: item.outgoingLinksCount }, (_, idx) => `ref-${idx}`),
    backlinks: [],
    keyword: item.keyword,
    epistemicStatus: item.stage,
    visibility: item.stage === "published" ? "public_listed" : "private",
    rawNode,
  };
}

/** Builds a derived tree across one or multiple portfolio vaults for Tab 4 (`Views`). */
export function buildPortfolioDerivedTree(
  items: readonly PortfolioTreeInputItem[],
  vaults: readonly PortfolioTreeVaultRef[],
  selectedVaultTitle: string,
): DerivedTreeNode[] {
  const vaultById = new Map(vaults.map((v) => [v.id, v]));
  const vaultByTitle = new Map(vaults.map((v) => [v.name, v]));
  const matchingVault = selectedVaultTitle !== "all" ? vaultByTitle.get(selectedVaultTitle) : undefined;
  if (matchingVault && matchingVault.nodes.length > 0) {
    return buildDerivedTree(
      items.map((it) => toPortfolioExplorerItem(it, matchingVault)),
      matchingVault.nodes,
    );
  }
  const byVault = new Map<string, DerivedTreeNode[]>();
  for (const item of items) {
    const mv = (item.vaultId ? vaultById.get(item.vaultId) : undefined) ?? vaultByTitle.get(item.vaultTitle);
    const ex = toPortfolioExplorerItem(item, mv);
    const list = byVault.get(item.vaultTitle) ?? [];
    list.push({ id: ex.id, name: ex.name, kind: "file", item: ex, children: [], totalNotesCount: 1 });
    byVault.set(item.vaultTitle, list);
  }
  return Array.from(byVault.entries()).map(([title, children]) => ({
    id: `vfolder-${title}`,
    name: title,
    kind: "folder" as const,
    children,
    totalNotesCount: children.length,
  }));
}

