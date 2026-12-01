import { describe, it, expect, vi, beforeEach } from "vitest";

const { listBranchesMock, ensureDefaultBranchMock } = vi.hoisted(() => ({
  listBranchesMock: vi.fn(),
  ensureDefaultBranchMock: vi.fn(),
}));

vi.mock("@/domains/vcs/shared/api/VcsCloudService", () => ({
  VcsCloudService: {
    listBranches: listBranchesMock,
    ensureDefaultBranch: ensureDefaultBranchMock,
  },
}));

import { VcsHashUtil } from "@/domains/vcs/shared/utils/vcsHash";
import { VcsDiffEngine } from "@/domains/vcs/shared/utils/vcsDiffEngine";
import { VcsGraphAwareness } from "@/domains/vcs/shared/utils/vcsGraphAwareness";
import { useVcsStore } from "@/domains/vcs/shared/stores/useVcsStore";

describe("VCS domain: VcsHashUtil, VcsDiffEngine, VcsGraphAwareness & useVcsStore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useVcsStore.setState({
      activeBranchId: null,
      activeBranchName: "main",
      branches: [],
      isLoadingBranches: false,
      pendingSyncCount: 0,
      isProcessingSync: false,
    });
  });

  it("computes deterministic SHA-256 hashes, shortHash, and UTF-8 byte sizes", async () => {
    const h1 = await VcsHashUtil.hashText("hello sidra");
    const h2 = await VcsHashUtil.hashText("hello sidra");
    const hDiff = await VcsHashUtil.hashText("hello world");

    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(hDiff);
    expect(VcsHashUtil.shortHash(h1)).toBe(h1.slice(0, 7));

    const bufHash = await VcsHashUtil.hashBuffer(new TextEncoder().encode("hello sidra"));
    expect(bufHash).toBe(h1);

    expect(VcsHashUtil.getByteSize("abc")).toBe(3);
    expect(VcsHashUtil.getByteSize("π")).toBe(2);
  });

  it("performs 3-way line merge cleanly and resolves conflict blocks via applyResolutions", () => {
    // Clean non-overlapping changes across lines
    const base = "line1\nline2\nline3";
    const current = "line1-edited-by-local\nline2\nline3";
    const incoming = "line1\nline2\nline3-edited-by-remote";
    const clean = VcsDiffEngine.threeWayMerge(base, current, incoming);
    expect(clean.hasConflicts).toBe(false);
    expect(clean.conflictBlocks).toEqual([]);
    expect(clean.mergedContent).toBe("line1-edited-by-local\nline2\nline3-edited-by-remote");

    // Overlapping conflicting change on line 2
    const conflictMerge = VcsDiffEngine.threeWayMerge(
      "line1\noriginal\nline3",
      "line1\ncurrent-val\nline3",
      "line1\nincoming-val\nline3",
    );
    expect(conflictMerge.hasConflicts).toBe(true);
    expect(conflictMerge.conflictBlocks).toHaveLength(1);
    expect(conflictMerge.conflictBlocks[0].currentText).toBe("current-val");
    expect(conflictMerge.conflictBlocks[0].incomingText).toBe("incoming-val");

    const resolvedIncoming = VcsDiffEngine.applyResolutions(conflictMerge.mergedContent, [
      { ...conflictMerge.conflictBlocks[0], resolution: "incoming" },
    ]);
    expect(resolvedIncoming).toBe("line1\nincoming-val\nline3");

    const resolvedBoth = VcsDiffEngine.applyResolutions(conflictMerge.mergedContent, [
      { ...conflictMerge.conflictBlocks[0], resolution: "both" },
    ]);
    expect(resolvedBoth).toBe("line1\ncurrent-val\nincoming-val\nline3");

    const resolvedCustom = VcsDiffEngine.applyResolutions(conflictMerge.mergedContent, [
      { ...conflictMerge.conflictBlocks[0], resolution: "custom", customText: "merged-val" },
    ]);
    expect(resolvedCustom).toBe("line1\nmerged-val\nline3");
  });

  it("validates wikilink targets after merge and reports exact line numbers for broken links", () => {
    const existing = new Set(["first-note", "atlas-guide"]);
    const content = [
      "Linked to [[First Note]] safely.",
      "Alias link to [[Atlas Guide|Guide]] safely.",
      "Broken link to [[Missing Concept]].",
    ].join("\n");

    const res = VcsGraphAwareness.validateContent("notes/summary.md", content, existing);
    expect(res.hasBrokenLinks).toBe(true);
    expect(res.brokenLinks).toEqual([
      { sourcePath: "notes/summary.md", targetSlug: "Missing Concept", line: 3 },
    ]);
  });

  it("manages branches and sync state in useVcsStore", async () => {
    listBranchesMock.mockResolvedValueOnce([]);
    ensureDefaultBranchMock.mockResolvedValueOnce({
      id: "br-main",
      vaultId: "v-1",
      name: "main",
      isDefault: true,
    });

    await useVcsStore.getState().loadBranches("v-1", "u-1");
    expect(ensureDefaultBranchMock).toHaveBeenCalledWith("v-1", "u-1");
    expect(useVcsStore.getState().activeBranchId).toBe("br-main");
    expect(useVcsStore.getState().activeBranchName).toBe("main");
    expect(useVcsStore.getState().isLoadingBranches).toBe(false);

    useVcsStore.getState().setActiveBranch("br-feature", "drafts");
    expect(useVcsStore.getState().activeBranchName).toBe("drafts");

    useVcsStore.getState().updatePendingCount(3);
    useVcsStore.getState().setProcessingSync(true);
    expect(useVcsStore.getState().pendingSyncCount).toBe(3);
    expect(useVcsStore.getState().isProcessingSync).toBe(true);
  });
});
