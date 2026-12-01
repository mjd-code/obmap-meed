import type { Node } from "@/global/types/graph.types";
import type {
  PresentationLens,
  WorkspaceModeId,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import type {
  CommunityStorageOrigin,
  CommunityVaultItem,
} from "@/global/types/domainContracts";
import type { VaultLocation } from "@/domains/vault/shared/utils/vault.types";
import type { VaultMemberRole } from "@/types/collaboration";

export interface DashboardLocalVaultRecord {
  id: string;
  slug: string;
  name: string;
  location: VaultLocation;
  cloudSync: boolean;
  primaryMode: WorkspaceModeId;
  notesCount: number;
  linkCount: number;
  orphanedNodes: number;
  yamlScore: number;
  lastModified: number;
  isActive: boolean;
  role: VaultMemberRole | "owner" | "none";
  backupCount: number;
  nodes: Node[];
}

export interface DashboardPortfolioVaultItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  origin: CommunityStorageOrigin;
  primaryMode: WorkspaceModeId;
  lens: PresentationLens;
  location: VaultLocation;
  cloudSync: boolean;
  notesCount: number;
  linkCount: number;
  orphanedNodes: number;
  yamlScore: number;
  lastModified: number;
  updatedAtLabel?: string;
  role: VaultMemberRole | "owner" | "superadmin" | "none";
  isActive: boolean;
  isHydratedLocally: boolean;
  backupCount: number;
  nodes: Node[];
}

/** Merges live VaultManager local/cloud vaults with remote CommunityVaultItem lists without duplicates. */
export function mergePortfolioVaults(params: {
  localVaults: readonly DashboardLocalVaultRecord[];
  remotePublicVaults?: readonly CommunityVaultItem[];
  remoteSharedVaults?: readonly CommunityVaultItem[];
  remotePrivateLocalVaults?: readonly CommunityVaultItem[];
}): DashboardPortfolioVaultItem[] {
  const byId = new Map<string, DashboardPortfolioVaultItem>();
  const publicMap = new Map((params.remotePublicVaults ?? []).map((v) => [v.id, v]));
  const sharedMap = new Map((params.remoteSharedVaults ?? []).map((v) => [v.id, v]));
  const privateMap = new Map((params.remotePrivateLocalVaults ?? []).map((v) => [v.id, v]));

  for (const lv of params.localVaults) {
    const pub = publicMap.get(lv.id);
    const sh = sharedMap.get(lv.id);
    const priv = privateMap.get(lv.id);
    const remoteMeta = pub ?? sh ?? priv;

    const origin: CommunityStorageOrigin = pub
      ? pub.origin
      : sh
        ? "shared"
        : lv.location === "folder"
          ? "local_folder"
          : lv.cloudSync
            ? "cloud_private"
            : "indexed_db";

    byId.set(lv.id, {
      id: lv.id,
      slug: remoteMeta?.slug ?? lv.slug,
      name: lv.name,
      description: remoteMeta?.description ?? `Ruang pengetahuan ${lv.name}`,
      origin,
      primaryMode: remoteMeta?.primaryMode ?? lv.primaryMode,
      lens: remoteMeta?.lens ?? "atlas",
      location: lv.location,
      cloudSync: lv.cloudSync,
      notesCount: Math.max(lv.notesCount, remoteMeta?.notesCount ?? 0),
      linkCount: lv.linkCount,
      orphanedNodes: lv.orphanedNodes,
      yamlScore: lv.yamlScore,
      lastModified: lv.lastModified,
      role: lv.role,
      isActive: lv.isActive,
      isHydratedLocally: true,
      backupCount: lv.backupCount,
      nodes: lv.nodes,
    });
  }

  for (const r of [
    ...(params.remotePublicVaults ?? []),
    ...(params.remoteSharedVaults ?? []),
    ...(params.remotePrivateLocalVaults ?? []),
  ]) {
    if (byId.has(r.id)) continue;
    byId.set(r.id, {
      id: r.id,
      slug: r.slug,
      name: r.title,
      description: r.description,
      origin: r.origin,
      primaryMode: (r.primaryMode as string) === "scholar" ? "atlas" : r.primaryMode,
      lens: r.lens,
      location: r.origin === "local_folder" ? "folder" : "cloud",
      cloudSync: r.origin !== "local_folder" && r.origin !== "indexed_db",
      notesCount: r.notesCount,
      linkCount: 0,
      orphanedNodes: 0,
      yamlScore: 100,
      lastModified: Date.now(),
      updatedAtLabel: r.updatedAt,
      role: r.origin === "shared" ? "editor" : "owner",
      isActive: false,
      isHydratedLocally: false,
      backupCount: 0,
      nodes: [],
    });
  }

  return Array.from(byId.values());
}
