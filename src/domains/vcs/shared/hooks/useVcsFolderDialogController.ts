import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { useNodeStore } from "@/global/stores";
import { useVcsStore } from "@/domains/vcs/shared/stores/useVcsStore";
import { VcsCloudService } from "@/domains/vcs/shared/api/VcsCloudService";
import type { VcsCommit } from "@/domains/vcs/shared/utils/vcs.types";

export interface UseVcsFolderDialogControllerParams {
  open: boolean;
  vaultId: string;
  folderId: string;
  folderName: string;
  activeBranch?: string;
  childNoteIds?: string[];
  userId?: string;
}

export function useVcsFolderDialogController({
  open,
  vaultId,
  folderId,
  folderName,
  activeBranch = "main",
  childNoteIds = [],
  userId = "current-user",
}: UseVcsFolderDialogControllerParams) {
  const vcsActiveBranchId = useVcsStore((s) => s.activeBranchId);
  const { user } = useAuth();
  const effectiveBranchId =
    activeBranch && activeBranch !== "main" ? activeBranch : vcsActiveBranchId || "main";
  const effectiveUserId = userId !== "current-user" ? userId : user?.id || "local-user";

  const [activeTab, setActiveTab] = useState<"history" | "commit">("history");
  const [commits, setCommits] = useState<VcsCommit[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [commitMessage, setCommitMessage] = useState("");
  const [isReverting, setIsReverting] = useState(false);
  const [pendingRevertCommit, setPendingRevertCommit] = useState<VcsCommit | null>(null);

  const fetchFolderHistory = useCallback(async () => {
    try {
      setIsLoading(true);
      const allCommits = await VcsCloudService.listCommitHistory({
        vaultId,
        branchId: effectiveBranchId,
        scope: "folder",
      });

      const relevant = allCommits.filter(
        (c) =>
          c.message.toLowerCase().includes(folderName.toLowerCase()) ||
          c.targetPath === folderName,
      );
      setCommits(relevant);
    } catch (err: unknown) {
      console.warn("Gagal memuat riwayat folder:", err);
    } finally {
      setIsLoading(false);
    }
  }, [vaultId, effectiveBranchId, folderName]);

  useEffect(() => {
    if (open) {
      void fetchFolderHistory();
    }
  }, [open, folderId, fetchFolderHistory]);

  const handleCommitFolder = async () => {
    if (!commitMessage.trim()) {
      toast.error("Pesan commit folder wajib diisi.");
      return;
    }

    try {
      setIsLoading(true);
      const allNodes = useNodeStore.getState().nodes;
      const nodeMap = new Map(allNodes.map((n) => [n.id, n]));
      let targetNoteIds = childNoteIds;
      if (targetNoteIds.length === 0) {
        const queue = [folderId];
        const seen = new Set<string>(queue);
        const found: string[] = [];
        while (queue.length > 0) {
          const cur = queue.shift()!;
          for (const n of allNodes) {
            if (n.parentId !== cur) continue;
            if (n.type === "folder" && !seen.has(n.id)) {
              seen.add(n.id);
              queue.push(n.id);
            } else if (n.type === "file") {
              found.push(n.id);
            }
          }
        }
        targetNoteIds = found;
      }

      const items = targetNoteIds.map((noteId) => {
        const real = nodeMap.get(noteId);
        return {
          path: `notes/${noteId}.md`,
          title: real?.name || noteId,
          content: real?.content ?? "",
          itemType: "markdown" as const,
          changeType: "modified" as const,
        };
      });

      await VcsCloudService.createExplicitCommit({
        vaultId,
        branchId: effectiveBranchId,
        authorId: effectiveUserId,
        scope: "folder",
        targetPath: folderName,
        message: `[Folder: ${folderName}] ${commitMessage.trim()}`,
        items:
          items.length > 0
            ? items
            : [
                {
                  path: `folders/${folderId}/.gitkeep`,
                  title: folderName,
                  content: folderName,
                  itemType: "folder",
                  changeType: "added",
                },
              ],
      });

      toast.success(`Folder '${folderName}' berhasil di-commit!`);
      setCommitMessage("");
      setActiveTab("history");
      void fetchFolderHistory();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Kesalahan tidak diketahui";
      toast.error(`Gagal commit folder: ${msg}`);
    } finally {
      setIsLoading(false);
    }
  };

  const executeRevertFolder = async (targetCommit: VcsCommit) => {
    try {
      setIsReverting(true);
      await VcsCloudService.revertCommit({
        targetCommitId: targetCommit.id,
        vaultId,
        branchId: effectiveBranchId,
        authorId: effectiveUserId,
      });

      toast.success(`Folder '${folderName}' berhasil dipulihkan secara non-destruktif!`);
      void fetchFolderHistory();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Kesalahan tidak diketahui";
      toast.error(`Gagal melakukan rollback: ${msg}`);
    } finally {
      setIsReverting(false);
      setPendingRevertCommit(null);
    }
  };

  return {
    activeTab,
    setActiveTab,
    commits,
    isLoading,
    commitMessage,
    setCommitMessage,
    isReverting,
    pendingRevertCommit,
    setPendingRevertCommit,
    handleCommitFolder,
    executeRevertFolder,
  };
}
