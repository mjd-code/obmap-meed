import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ExplorerNode } from "@/global/types/domainContracts";

const mockVaultRow = { user_id: "owner-1", name: "Epistemology Atlas" } as {
  user_id: string;
  name: string;
} | null;

const mockState = {
  vaultRow: mockVaultRow,
  ownerUsername: "raka" as string | null,
  bundledCalls: [] as Array<{ vaultId: string; nodeId: string; content: string }>,
  publishedCalls: [] as Array<{ title: string; status?: string }>,
  shouldFailNodeIds: new Set<string>(),
};

vi.mock("@/global/api/supabaseClient", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () => Promise.resolve({ data: mockState.vaultRow, error: null }),
        }),
      }),
    }),
  },
}));

vi.mock("@/domains/settings/shared/api/ProfileService", () => ({
  ProfileService: {
    getPublicProfileByHandle: () =>
      Promise.resolve(
        mockState.ownerUsername ? { username: mockState.ownerUsername } : null,
      ),
  },
}));

vi.mock("@/domains/vault/shared/api/AssetBundlerService", () => ({
  AssetBundlerService: {
    bundleAndUploadAssets: async (vaultId: string, nodeId: string, content: string) => {
      mockState.bundledCalls.push({ vaultId, nodeId, content });
      return { bundledContent: content };
    },
  },
}));

vi.mock("@/domains/vault/shared/api/NoteService", () => ({
  NoteService: {
    publishOrUpdateNote: async (input: { nodeId: string; title: string; status?: string }) => {
      if (mockState.shouldFailNodeIds.has(input.nodeId)) {
        throw new Error("Simulated publish failure");
      }
      mockState.publishedCalls.push({ title: input.title, status: input.status });
      return {
        id: `rec-${input.nodeId}`,
        version: 2,
        slug: input.title.toLowerCase().replace(/\s+/g, "-"),
      };
    },
  },
}));

import { getPublicNoteUrl } from "@/domains/collaboration/shared/utils/publicUrlHelper";
import { BulkPublishService } from "@/domains/collaboration/shared/api/BulkPublishService";

describe("Collaboration public URL helper & BulkPublishService", () => {
  beforeEach(() => {
    mockState.vaultRow = { user_id: "owner-1", name: "Epistemology Atlas" };
    mockState.ownerUsername = "raka";
    mockState.bundledCalls = [];
    mockState.publishedCalls = [];
    mockState.shouldFailNodeIds.clear();
  });

  it("builds canonical /:username/:vaultSlug/:noteSlug URLs and UUID fallbacks", async () => {
    const canonical = await getPublicNoteUrl("vault-uuid-1", "First Principles");
    expect(canonical).toBe("/raka/epistemology-atlas/first-principles");

    mockState.ownerUsername = null;
    const noUsername = await getPublicNoteUrl("vault-uuid-1", "Draft Note");
    expect(noUsername).toBe("/vault-uuid-1/draft-note");

    mockState.vaultRow = null;
    const missingVault = await getPublicNoteUrl("vault-uuid-404", "Lost Note");
    expect(missingVault).toBe("/vault-uuid-404/lost-note");
  });

  it("collects recursive descendants safely (folders first, cycles & depth guarded)", () => {
    const nodes: ExplorerNode[] = [
      { id: "root", name: "Curriculum", content: "", type: "folder", parentId: null, depth: 0, tags: [] },
      { id: "n-b", name: "Zebra.md", content: "z", type: "file", parentId: "root", depth: 1, tags: [] },
      { id: "sub-a", name: "Week 01", content: "", type: "folder", parentId: "root", depth: 1, tags: [] },
      { id: "n-a", name: "Alpha.md", content: "a", type: "file", parentId: "sub-a", depth: 2, tags: [] },
      // Cycle anomaly should be ignored cleanly
      { id: "self-loop", name: "Loop", content: "", type: "folder", parentId: "self-loop", depth: 1, tags: [] },
    ];

    const all = BulkPublishService.collectDescendantsRecursive("root", nodes, true);
    expect(all.map((n) => n.id)).toEqual(["root", "sub-a", "n-a", "n-b"]);

    const withoutRoot = BulkPublishService.collectDescendantsRecursive("root", nodes, false);
    expect(withoutRoot.map((n) => n.id)).toEqual(["sub-a", "n-a", "n-b"]);
  });

  it("excludes visibility: private notes, tracks bulk progress, and retries failed items only", async () => {
    const items = BulkPublishService.initializeItems([
      { id: "f1", name: "Module 1", content: "", type: "folder", parentId: null, depth: 0, tags: [] },
      { id: "n1", name: "Public Note.md", content: "# Hello", type: "file", parentId: "f1", depth: 1, tags: [] },
      {
        id: "n2",
        name: "Private Diary.md",
        content: "---\nvisibility: private\n---\nSecret",
        type: "file",
        parentId: "f1",
        depth: 1,
        tags: [],
      },
      { id: "n3", name: "Retry Target.md", content: "Body", type: "file", parentId: "f1", depth: 1, tags: [] },
    ]);

    expect(items.every((i) => i.status === "idle")).toBe(true);
    expect(items[1].title).toBe("Public Note");

    mockState.shouldFailNodeIds.add("n3");
    const progressEvents: number[] = [];
    const firstPass = await BulkPublishService.runBulkPublish("vault-1", items, (p) => {
      progressEvents.push(p.percent);
    });

    expect(firstPass[0].status).toBe("success");
    expect(firstPass[1].status).toBe("success");
    expect(firstPass[2].status).toBe("failed");
    expect(firstPass[2].errorReason).toContain("visibility: private");
    expect(firstPass[3].status).toBe("failed");
    expect(progressEvents[progressEvents.length - 1]).toBe(100);
    // Folder does not run bundler and visibility: private note n2 stops before bundler
    expect(mockState.bundledCalls.map((c) => c.nodeId)).toEqual(["n1", "n3"]);

    // Retry pass after n3 error cleared skips already-succeeded n1 & f1
    mockState.shouldFailNodeIds.delete("n3");
    const retryPass = await BulkPublishService.runBulkPublish("vault-1", firstPass, () => {});
    expect(retryPass[3].status).toBe("success");
    expect(mockState.publishedCalls.filter((c) => c.title === "Public Note")).toHaveLength(1);
  });
});
