/**
 * Writes note and folder changes to the vault folder on disk.
 *
 * Any vault attached to a folder gets real `.md` files and directories, so the
 * vault stays readable by other editors. Vaults without a folder are no-ops.
 */

import type { Vault } from "@/domains/vault/shared/api/VaultManager";

/**
 * Batalkan penulisan tertunda untuk satu node spesifik atau seluruh node anak (jika folder).
 */
export function cancelScheduledNodeWrite(vaultId: string, nodeId: string): void {
  const key = `${vaultId}:${nodeId}`;
  const timer = writeTimers.get(key);
  if (timer) {
    clearTimeout(timer);
    writeTimers.delete(key);
  }
  pendingWriteRunners.delete(key);
}

/**
 * Batalkan seluruh timer tulis untuk sekumpulan ID node.
 */
export function cancelScheduledNodeWrites(vaultId: string, nodeIds: Iterable<string>): void {
  for (const id of nodeIds) {
    cancelScheduledNodeWrite(vaultId, id);
  }
}




export interface WritableNode {
  id: string;
  name: string;
  content?: string;
  type: "folder" | "file" | "media" | "pdf";
  parentId: string | null;
}

const safeSegment = (name: string) =>
  name.replace(/[\\/:*?"<>|]/g, "-").trim() || "untitled";

/** Folder names from the root down to this node, plus its own file name. */
export function nodePathSegments(
  nodes: WritableNode[],
  nodeId: string,
): string[] | null {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const node = byId.get(nodeId);
  if (!node) return null;

  const segments: string[] = [];
  let current: WritableNode | undefined = node;
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    segments.unshift(
      current.type === "folder"
        ? safeSegment(current.name)
        : `${safeSegment(current.name)}.md`,
    );
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return segments;
}

const hasFolder = (vault: Vault | null | undefined): vault is Vault =>
  !!vault?.persistenceService?.isOpen();

const writeTimers = new Map<string, ReturnType<typeof setTimeout>>();
const pendingWriteRunners = new Map<string, () => Promise<void>>();

/** Create the file or directory for a node. */
export async function writeNodeToDisk(
  vault: Vault | null | undefined,
  nodes: WritableNode[],
  nodeId: string,
): Promise<void> {
  if (!hasFolder(vault)) return;
  const path = nodePathSegments(nodes, nodeId);
  const node = nodes.find((n) => n.id === nodeId);
  if (!path || !node) return;

  if (node.type === "folder") {
    await vault.persistenceService!.ensureDirectory(path);
  } else {
    await vault.persistenceService!.saveFile(path, node.content ?? "");
  }
}

/** Debounced content write, used while the user is typing. */
export function scheduleNodeWrite(
  vault: Vault | null | undefined,
  nodes: WritableNode[],
  nodeId: string,
  delayMs = 600,
): void {
  if (!hasFolder(vault)) return;
  // Bind path and content immutably at schedule time to prevent cross-note overwrites
  const path = nodePathSegments(nodes, nodeId);
  const node = nodes.find((n) => n.id === nodeId);
  if (!path || !node) return;

  const frozenPath = [...path];
  const frozenType = node.type;
  const frozenContent = node.content ?? "";
  const persistence = vault.persistenceService!;

  const key = `${vault.id}:${nodeId}`;
  const existingTimer = writeTimers.get(key);
  if (existingTimer) clearTimeout(existingTimer);

  const runWrite = async () => {
    writeTimers.delete(key);
    pendingWriteRunners.delete(key);
    if (!persistence.isOpen()) return;
    if (frozenType === "folder") {
      await persistence.ensureDirectory(frozenPath);
    } else {
      await persistence.saveFile(frozenPath, frozenContent);
    }
  };

  pendingWriteRunners.set(key, runWrite);
  writeTimers.set(
    key,
    setTimeout(() => {
      void runWrite().catch((error) =>
        console.error("[VaultFileWriter] write failed:", error),
      );
    }, delayMs),
  );
}

/** Immediately flush all debounced node writes (e.g. on blur/visibilitychange/beforeunload). */
export async function flushScheduledNodeWrites(): Promise<void> {
  for (const timer of writeTimers.values()) {
    clearTimeout(timer);
  }
  writeTimers.clear();
  const runners = Array.from(pendingWriteRunners.values());
  pendingWriteRunners.clear();
  if (runners.length === 0) return;
  await Promise.allSettled(runners.map((run) => run()));
}

/** Hapus file atau folder dari disk secara tuntas */
export async function deleteNodeFromDisk(
  vault: Vault | null | undefined,
  nodesBefore: WritableNode[],
  nodeId: string,
): Promise<boolean> {
  if (!hasFolder(vault)) return false;
  
  // 1. Batalkan semua debounce write untuk node ini
  cancelScheduledNodeWrite(vault.id, nodeId);

  const node = nodesBefore.find((n) => n.id === nodeId);
  const path = nodePathSegments(nodesBefore, nodeId);
  if (!node || !path) return false;

  return await vault.persistenceService!.deleteEntry(
    path,
    node.type === "folder" ? "folder" : "file",
  );
}

/** Pindahkan atau ganti nama file / folder di disk */
export async function moveNodeOnDisk(
  vault: Vault | null | undefined,
  nodesBefore: WritableNode[],
  nodesAfter: WritableNode[],
  nodeId: string,
): Promise<boolean> {
  if (!hasFolder(vault)) return false;

  // Batalkan timer yang sedang mengantre untuk node ini agar tidak menulis ulang ke path lama
  cancelScheduledNodeWrite(vault.id, nodeId);

  const from = nodePathSegments(nodesBefore, nodeId);
  const to = nodePathSegments(nodesAfter, nodeId);
  const node = nodesAfter.find((n) => n.id === nodeId);
  if (!from || !to || !node || from.join("/") === to.join("/")) return true;

  return await vault.persistenceService!.moveEntry(
    from,
    to,
    node.type === "folder" ? "folder" : "file",
  );
}

/** Write a whole node list out (used when attaching a folder or importing). */
export async function writeAllNodesToDisk(
  vault: Vault | null | undefined,
  nodes: WritableNode[],
): Promise<void> {
  if (!hasFolder(vault)) return;
  for (const node of nodes.filter((n) => n.type === "folder")) {
    await writeNodeToDisk(vault, nodes, node.id);
  }
  for (const node of nodes.filter((n) => n.type !== "folder")) {
    await writeNodeToDisk(vault, nodes, node.id);
  }
}
