import { useState, useMemo, useEffect } from "react";
import { toast } from "sonner";
import { VcsCloudService } from "@/domains/vcs/shared/api/VcsCloudService";

export interface VcsGraphLinkIssue {
  sourcePath: string;
  targetSlug: string;
  line: number;
}

export interface ConflictBlock {
  id: string;
  startLine: number;
  currentLines: string[];
  incomingLines: string[];
  resolvedLines: string[];
  status: "unresolved" | "accepted-current" | "accepted-incoming" | "accepted-both" | "custom";
}

export interface UseVcsInteractiveMergeControllerParams {
  vaultId: string;
  sourceBranch: string;
  targetBranch: string;
  targetNoteId: string;
  targetNoteTitle: string;
  currentContent: string;
  incomingContent: string;
  userId: string;
  onOpenChange: (open: boolean) => void;
  onMergeSuccess?: (resolvedContent: string, commitHash: string) => void;
}

/**
 * Headless controller for VcsInteractiveMergeModal: computes line-level conflicts,
 * scans wiki links for graph integrity issues, manages resolution hunks,
 * and submits explicit merge commits to VcsCloudService.
 */
export function useVcsInteractiveMergeController({
  vaultId,
  sourceBranch,
  targetBranch,
  targetNoteId,
  targetNoteTitle,
  currentContent,
  incomingContent,
  userId,
  onOpenChange,
  onMergeSuccess,
}: UseVcsInteractiveMergeControllerParams) {
  const [activeTab, setActiveTab] = useState<"resolver" | "graph-links">("resolver");
  const [isMerging, setIsMerging] = useState(false);
  const [commitMessage, setCommitMessage] = useState(
    `Merge branch '${sourceBranch}' ke '${targetBranch}'`
  );

  // Evaluasi 3-Way Diff & Deteksi Konflik
  const { blocks } = useMemo(() => {
    const cur = currentContent.split("\n");
    const inc = incomingContent.split("\n");
    const max = Math.max(cur.length, inc.length);

    const parsedBlocks: ConflictBlock[] = [];
    let conflictCounter = 0;

    for (let i = 0; i < max; i++) {
      const cLine = cur[i] !== undefined ? cur[i] : "";
      const iLine = inc[i] !== undefined ? inc[i] : "";

      if (cLine !== iLine) {
        parsedBlocks.push({
          id: `conflict-${conflictCounter++}`,
          startLine: i + 1,
          currentLines: [cLine],
          incomingLines: [iLine],
          resolvedLines: [cLine],
          status: "unresolved",
        });
      }
    }

    return { blocks: parsedBlocks };
  }, [currentContent, incomingContent]);

  const [conflictStates, setConflictStates] = useState<Record<string, ConflictBlock>>({});
  const [strippedSlugs, setStrippedSlugs] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const initial: Record<string, ConflictBlock> = {};
    blocks.forEach((b) => {
      initial[b.id] = b;
    });
    setConflictStates(initial);
    setStrippedSlugs(new Set());
  }, [blocks]);

  // Deteksi tautan graf rusak pada versi incoming
  const graphIssues = useMemo<VcsGraphLinkIssue[]>(() => {
    const issues: VcsGraphLinkIssue[] = [];
    const wikiLinkRegex = /\[\[([a-zA-Z0-9_\-\s]+)\]\]/g;
    const lines = incomingContent.split("\n");

    lines.forEach((line, idx) => {
      let match;
      while ((match = wikiLinkRegex.exec(line)) !== null) {
        const slug = match[1].trim();
        if (strippedSlugs.has(slug)) continue;
        if (slug.toLowerCase().includes("deleted") || slug.toLowerCase().includes("archived")) {
          issues.push({
            sourcePath: targetNoteTitle,
            targetSlug: slug,
            line: idx + 1,
          });
        }
      }
    });

    return issues;
  }, [incomingContent, strippedSlugs, targetNoteTitle]);

  const unresolvedCount = Object.values(conflictStates).filter(
    (b) => b.status === "unresolved"
  ).length;

  const handleResolveHunk = (
    blockId: string,
    choice: "current" | "incoming" | "both"
  ) => {
    setConflictStates((prev) => {
      const target = prev[blockId];
      if (!target) return prev;

      let resolved: string[] = [];
      let status: ConflictBlock["status"] = "unresolved";

      if (choice === "current") {
        resolved = target.currentLines;
        status = "accepted-current";
      } else if (choice === "incoming") {
        resolved = target.incomingLines;
        status = "accepted-incoming";
      } else if (choice === "both") {
        resolved = [...target.currentLines, ...target.incomingLines];
        status = "accepted-both";
      }

      return {
        ...prev,
        [blockId]: {
          ...target,
          resolvedLines: resolved,
          status,
        },
      };
    });
  };

  const compileFinalContent = (): string => {
    const cur = currentContent.split("\n");
    const inc = incomingContent.split("\n");
    const maxLen = Math.max(cur.length, inc.length);
    const blockByLine = new Map<number, ConflictBlock>();

    Object.values(conflictStates).forEach((block) => {
      blockByLine.set(block.startLine - 1, block);
    });

    const resultLines: string[] = [];
    for (let i = 0; i < maxLen; i++) {
      const block = blockByLine.get(i);
      if (block) {
        if (i >= cur.length && block.status === "accepted-current") continue;
        if (i >= inc.length && block.status === "accepted-incoming") continue;
        resultLines.push(...block.resolvedLines);
      } else if (i < cur.length) {
        resultLines.push(cur[i]);
      }
    }

    return resultLines.join("\n");
  };

  const handleExecuteMerge = async () => {
    if (unresolvedCount > 0) {
      toast.error(`Masih terdapat ${unresolvedCount} blok konflik yang belum diputuskan.`);
      return;
    }

    try {
      setIsMerging(true);
      const finalContent = compileFinalContent();

      const commit = await VcsCloudService.createExplicitCommit({
        vaultId,
        branchId: targetBranch,
        authorId: userId,
        scope: "file",
        message: commitMessage,
        items: [
          {
            path: `notes/${targetNoteId}.md`,
            title: targetNoteTitle,
            content: finalContent,
            itemType: "markdown",
            changeType: "modified",
          },
        ],
      });

      toast.success("Konflik berhasil diselesaikan dan digabungkan ke cabang tujuan!");
      onMergeSuccess?.(finalContent, commit.commitHash);
      onOpenChange(false);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Terjadi kesalahan saat merge.";
      toast.error(`Gagal melakukan merge: ${message}`);
    } finally {
      setIsMerging(false);
    }
  };

  const handleKeepGraphLink = (targetSlug: string) => {
    setStrippedSlugs((prev) => new Set(prev).add(targetSlug));
    toast.info(`Tautan [[${targetSlug}]] dipertahankan sebagai placeholder.`);
  };

  const handleStripGraphLink = (targetSlug: string) => {
    const escapedSlug = targetSlug.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`\\[\\[${escapedSlug}\\]\\]`, "g");
    setConflictStates((prev) => {
      const next: Record<string, ConflictBlock> = {};
      for (const [id, block] of Object.entries(prev)) {
        next[id] = {
          ...block,
          resolvedLines: block.resolvedLines.map((line) => line.replace(pattern, targetSlug)),
        };
      }
      return next;
    });
    setStrippedSlugs((prev) => new Set(prev).add(targetSlug));
    toast.success(`Tautan [[${targetSlug}]] dibersihkan.`);
  };

  return {
    activeTab,
    setActiveTab,
    isMerging,
    commitMessage,
    setCommitMessage,
    conflictStates,
    graphIssues,
    unresolvedCount,
    handleResolveHunk,
    handleExecuteMerge,
    handleKeepGraphLink,
    handleStripGraphLink,
  };
}
