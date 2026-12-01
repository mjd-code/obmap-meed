import { beforeEach, describe, expect, it, vi } from "vitest";
import { supabase } from "@/global/api/supabaseClient";
import { NoteService } from "@/domains/vault/shared/api/NoteService";
import { SocialWorksService } from "@/domains/community/shared/api/SocialWorksService";
import {
  VaultPublishService,
  computeSubtreeContentHash,
  computeSubtreePublishPlan,
  detectUnpublishedChanges,
  isNodePrivateForPublish,
  type PublishableNode,
} from "@/domains/collaboration/shared/api/VaultPublishService";

function makeNode(
  overrides: Partial<PublishableNode> & { id: string; name: string },
): PublishableNode {
  return {
    content: "",
    type: "file",
    parentId: null,
    depth: 0,
    tags: [],
    ...overrides,
  };
}

function buildSampleTree(): PublishableNode[] {
  return [
    makeNode({
      id: "folder-root",
      name: "Course Curriculum",
      type: "folder",
      parentId: null,
      depth: 0,
    }),
    makeNode({
      id: "folder-mod-1",
      name: "Module 1",
      type: "folder",
      parentId: "folder-root",
      depth: 1,
    }),
    makeNode({
      id: "note-intro",
      name: "Intro.md",
      type: "file",
      parentId: "folder-mod-1",
      depth: 2,
      content: "# Intro\nSee ![[diagram.png]] and ![chart](https://cdn.example.com/c.png).",
    }),
    makeNode({
      id: "media-diagram",
      name: "diagram.png",
      type: "media",
      parentId: "folder-mod-1",
      depth: 2,
      mediaType: "image",
    }),
    makeNode({
      id: "note-secret",
      name: "Secret Notes.md",
      type: "file",
      parentId: "folder-mod-1",
      depth: 2,
      content: "---\nvisibility: private\n---\nPersonal draft only.",
    }),
    makeNode({
      id: "folder-private",
      name: "Private Journal",
      type: "folder",
      parentId: "folder-root",
      depth: 1,
      content: "---\nvisibility: private\n---\n",
    }),
    makeNode({
      id: "note-inside-private-folder",
      name: "Deep Diary.md",
      type: "file",
      parentId: "folder-private",
      depth: 2,
      content: "# Deep Diary\nShould never leak even without its own frontmatter.",
    }),
  ];
}

describe("Fase 5E-1: Hierarchical Folder Publishing, Exclusion Safety & NoteService Fixes", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    NoteService.resetSchemaFallbackCache();
  });

  it("computes deterministic top-down publish plans for vault, folder, and note scopes while excluding private subtrees", () => {
    const nodes = buildSampleTree();

    expect(isNodePrivateForPublish(nodes.find((n) => n.id === "note-secret")!)).toBe(true);
    expect(isNodePrivateForPublish(nodes.find((n) => n.id === "note-intro")!)).toBe(false);

    // 1. Vault scope excludes private note AND private folder + its descendant
    const vaultPlan = computeSubtreePublishPlan(nodes, { scope: "vault" });
    expect(vaultPlan.includedNodes.map((n) => n.id)).toEqual([
      "folder-root",
      "folder-mod-1",
      "media-diagram",
      "note-intro",
    ]);
    expect(vaultPlan.excludedPrivateNodes.map((n) => n.id)).toEqual([
      "note-secret",
      "folder-private",
      "note-inside-private-folder",
    ]);
    expect(vaultPlan.folderCount).toBe(2);
    expect(vaultPlan.fileCount).toBe(2);
    expect(vaultPlan.mediaCount).toBe(3);

    // 2. Folder scope includes ancestor folder + subtree, excluding private child
    const folderPlan = computeSubtreePublishPlan(nodes, {
      scope: "folder",
      rootLocalId: "folder-mod-1",
    });
    expect(folderPlan.ancestorFolders.map((n) => n.id)).toEqual(["folder-root"]);
    expect(folderPlan.includedNodes.map((n) => n.id)).toEqual([
      "folder-mod-1",
      "media-diagram",
      "note-intro",
    ]);
    expect(folderPlan.excludedPrivateNodes.map((n) => n.id)).toEqual(["note-secret"]);

    // 3. Single note scope builds full ancestor folder chain
    const notePlan = computeSubtreePublishPlan(nodes, {
      scope: "note",
      rootLocalId: "note-intro",
    });
    expect(notePlan.ancestorFolders.map((n) => n.id)).toEqual(["folder-root", "folder-mod-1"]);
    expect(notePlan.includedNodes.map((n) => n.id)).toEqual(["note-intro"]);
    expect(notePlan.excludedPrivateNodes).toHaveLength(0);
  });

  it("chains top-down parentNoteId, passes workScope='folder', excludes private items, and avoids mutating user_vaults on folder/note publish", async () => {
    const nodes = buildSampleTree();
    const publishedCalls: Array<Parameters<typeof NoteService.publishOrUpdateNote>[0]> = [];
    const vaultUpdates: unknown[] = [];

    const dbUuidByLocal: Record<string, string> = {
      "folder-root": "11111111-1111-4111-8111-111111111111",
      "folder-mod-1": "22222222-2222-4222-8222-222222222222",
      "note-intro": "33333333-3333-4333-8333-333333333333",
      "media-diagram": "44444444-4444-4444-8444-444444444444",
    };

    vi.spyOn(NoteService, "publishOrUpdateNote").mockImplementation(async (input) => {
      publishedCalls.push(input);
      const id = dbUuidByLocal[input.nodeId] ?? "99999999-9999-4999-8999-999999999999";
      return {
        id,
        vault_id: input.vaultId,
        slug: input.title.toLowerCase().replace(/\s+/g, "-"),
        title: input.title,
        content: input.content,
        frontmatter: input.frontmatter ?? {},
        status: input.status ?? "published",
        version: 1,
        author_id: "00000000-0000-4000-8000-000000000001",
        local_node_id: input.localNodeId ?? input.nodeId,
        node_type: input.nodeType ?? "file",
        parent_note_id: input.parentNoteId ?? null,
        parent_local_id: input.parentLocalId ?? null,
        depth: input.depth ?? 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    });

    const snapshotSpy = vi
      .spyOn(SocialWorksService, "publishWorkSnapshot")
      .mockResolvedValue({
        work: {
          id: "work-1",
          author_id: "00000000-0000-4000-8000-000000000001",
          vault_id: "aaaa0000-0000-4000-8000-000000000001",
          root_note_id: dbUuidByLocal["folder-mod-1"],
          slug: "module-1",
          title: "Module 1",
          excerpt: null,
          public_format: "course",
          topic: null,
          visibility: "public_listed",
          license: "CC BY-SA 4.0",
          allow_citation: true,
          allow_fork: true,
          version_number: 1,
          content_sha256: "a".repeat(64),
          curriculum_source_work_id: null,
          snapshot_payload: {},
          work_scope: "folder",
          published_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      });

    vi.spyOn(supabase, "from").mockImplementation(((table: string) => {
      if (table === "user_vaults") {
        return {
          update: (payload: unknown) => {
            vaultUpdates.push(payload);
            return { eq: async () => ({ error: null }) };
          },
        } as never;
      }
      return {} as never;
    }) as typeof supabase.from);

    const result = await VaultPublishService.publishWork({
      authorId: "00000000-0000-4000-8000-000000000001",
      vaultId: "aaaa0000-0000-4000-8000-000000000001",
      nodes,
      scope: "folder",
      rootLocalId: "folder-mod-1",
      title: "Module 1",
      publicFormat: "course",
      visibility: "public_listed",
    });

    expect(publishedCalls.map((c) => c.nodeId)).toEqual([
      "folder-root",
      "folder-mod-1",
      "media-diagram",
      "note-intro",
    ]);
    expect(publishedCalls.map((c) => c.parentNoteId)).toEqual([
      null,
      dbUuidByLocal["folder-root"],
      dbUuidByLocal["folder-mod-1"],
      dbUuidByLocal["folder-mod-1"],
    ]);
    expect(publishedCalls.find((c) => c.nodeId === "note-secret")).toBeUndefined();
    expect(vaultUpdates).toHaveLength(0);

    const snapshotArg = snapshotSpy.mock.calls[0][0];
    expect(snapshotArg.workScope).toBe("folder");
    expect(snapshotArg.rootNoteId).toBe(dbUuidByLocal["folder-mod-1"]);
    const snapNodes = (snapshotArg.snapshotPayload as { nodes: Array<{ id: string }> }).nodes;
    expect(snapNodes.map((n) => n.id)).toEqual([
      "folder-root",
      "folder-mod-1",
      "media-diagram",
      "note-intro",
    ]);
    expect(result.publishedRecords).toHaveLength(4);
  });

  it("calls set_note_subtree_status RPC for folder unpublish and falls back cleanly on missing function error", async () => {
    const rootUuid = "22222222-2222-4222-8222-222222222222";
    const childUuid = "33333333-3333-4333-8333-333333333333";
    const vaultUuid = "aaaa0000-0000-4000-8000-000000000001";

    const rpcSpy = vi.spyOn(supabase, "rpc").mockResolvedValue({
      data: 3,
      error: null,
    } as never);
    const worksUpdates: unknown[] = [];
    vi.spyOn(supabase, "from").mockImplementation(((table: string) => {
      if (table === "published_works") {
        return {
          update: (payload: unknown) => {
            worksUpdates.push(payload);
            return {
              eq: () => ({
                eq: async () => ({ error: null }),
              }),
            };
          },
        } as never;
      }
      if (table === "notes") {
        return {
          update: () => ({
            in: () => ({
              select: async () => ({ data: [{ id: rootUuid }, { id: childUuid }], error: null }),
            }),
          }),
        } as never;
      }
      return {} as never;
    }) as typeof supabase.from);

    const ok = await VaultPublishService.unpublishWork({
      vaultId: vaultUuid,
      scope: "folder",
      rootNoteId: rootUuid,
      slug: "module-1",
    });
    expect(rpcSpy).toHaveBeenCalledWith("set_note_subtree_status", {
      p_root: rootUuid,
      p_status: "draft",
    });
    expect(ok).toEqual({ unpublishedCount: 3, schemaFallbackUsed: false });
    expect(worksUpdates).toHaveLength(1);

    rpcSpy.mockResolvedValueOnce({
      data: null,
      error: { code: "42883", message: "function public.set_note_subtree_status does not exist" },
    } as never);

    const fallback = await VaultPublishService.unpublishWork({
      vaultId: vaultUuid,
      scope: "folder",
      rootNoteId: rootUuid,
      fallbackNoteIds: [childUuid],
    });
    expect(fallback).toEqual({ unpublishedCount: 2, schemaFallbackUsed: true });
  });

  it("fixes NoteService: queries local_node_id first (with fallback), stops silent vault visibility promotion, and passes (noteId, vaultId, content) to syncNoteLinks", async () => {
    const linkInserts: Array<Array<{ vault_id: string; source_note_id: string; target_slug: string }>> = [];
    const vaultVisUpdates: unknown[] = [];
    let localNodeLookups = 0;

    vi.spyOn(supabase.auth, "getUser").mockResolvedValue({
      data: { user: { id: "00000000-0000-4000-8000-000000000001" } },
      error: null,
    } as never);

    const mockNoteRow = {
      id: "55555555-5555-4555-8555-555555555555",
      vault_id: "aaaa0000-0000-4000-8000-000000000001",
      slug: "intro",
      title: "Intro",
      content: "Links to [[Atomic Note]]",
      frontmatter: {},
      status: "published",
      version: 1,
      author_id: "00000000-0000-4000-8000-000000000001",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    vi.spyOn(supabase, "from").mockImplementation(((table: string) => {
      if (table === "user_vaults") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: mockNoteRow.vault_id, user_id: mockNoteRow.author_id },
                error: null,
              }),
            }),
          }),
          update: (p: unknown) => {
            vaultVisUpdates.push(p);
            return { eq: () => ({ eq: async () => ({ error: null }) }) };
          },
        } as never;
      }
      if (table === "notes") {
        return {
          select: () => ({
            eq: (_col1: string, _val1: string) => ({
              eq: (col2: string) => ({
                maybeSingle: async () => {
                  if (col2 === "local_node_id") {
                    localNodeLookups += 1;
                    return { data: mockNoteRow, error: null };
                  }
                  return { data: null, error: null };
                },
              }),
              maybeSingle: async () => ({ data: mockNoteRow, error: null }),
            }),
          }),
          insert: () => ({
            select: () => ({
              single: async () => ({ data: mockNoteRow, error: null }),
            }),
          }),
          update: () => ({
            eq: () => ({
              select: () => ({
                single: async () => ({
                  data: { ...mockNoteRow, version: 2 },
                  error: null,
                }),
              }),
            }),
          }),
        } as never;
      }
      if (table === "note_links") {
        return {
          delete: () => ({ eq: async () => ({ error: null }) }),
          insert: async (rows: Array<{ vault_id: string; source_note_id: string; target_slug: string }>) => {
            linkInserts.push(rows);
            return { error: null };
          },
        } as never;
      }
      if (table === "note_revisions") {
        return { insert: async () => ({ error: null }) } as never;
      }
      return {} as never;
    }) as typeof supabase.from);

    const found = await NoteService.findNoteInVault(mockNoteRow.vault_id, "local-intro-id", "Intro");
    expect(localNodeLookups).toBe(1);
    expect(found?.id).toBe(mockNoteRow.id);

    // Fallback check when remote DB returns 42703 for local_node_id
    vi.spyOn(supabase, "from").mockImplementationOnce((() => ({
      select: () => ({
        eq: () => ({
          eq: (col2: string) => ({
            maybeSingle: async () =>
              col2 === "local_node_id"
                ? { data: null, error: { code: "42703", message: "column notes.local_node_id does not exist" } }
                : { data: mockNoteRow, error: null },
          }),
        }),
      }),
    })) as unknown as typeof supabase.from);
    vi.spyOn(supabase, "from").mockImplementationOnce((() => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: mockNoteRow, error: null }),
          }),
        }),
      }),
    })) as unknown as typeof supabase.from);
    const fallbackFound = await NoteService.findNoteInVault(
      mockNoteRow.vault_id,
      "unmigrated-node-id",
      "Intro",
    );
    expect(fallbackFound?.id).toBe(mockNoteRow.id);
    NoteService.resetSchemaFallbackCache();

    await NoteService.publishOrUpdateNote({
      vaultId: mockNoteRow.vault_id,
      nodeId: "local-intro-id",
      title: "Intro",
      content: "Links to [[Atomic Note]]",
      status: "published",
    });
    expect(vaultVisUpdates).toHaveLength(0);

    await NoteService.createNote({
      vaultId: mockNoteRow.vault_id,
      title: "Created Note",
      content: "Links to [[Second Target]]",
    });
    await NoteService.updateNote(mockNoteRow.id, {
      content: "Updated [[Third Target]]",
    });

    const latestLinks = linkInserts.slice(-2);
    expect(latestLinks[0][0]).toEqual({
      vault_id: mockNoteRow.vault_id,
      source_note_id: mockNoteRow.id,
      target_slug: "second-target",
    });
    expect(latestLinks[1][0]).toEqual({
      vault_id: mockNoteRow.vault_id,
      source_note_id: mockNoteRow.id,
      target_slug: "third-target",
    });
  });

  it("detects unpublished changes by comparing subtree SHA-256 against last published release hash", async () => {
    const nodes = buildSampleTree();
    const plan = computeSubtreePublishPlan(nodes, {
      scope: "folder",
      rootLocalId: "folder-mod-1",
    });
    const hash = await computeSubtreeContentHash(plan, {
      title: "Module 1",
      publicFormat: "course",
      visibility: "public_listed",
    });

    const unchanged = await detectUnpublishedChanges(nodes, {
      scope: "folder",
      rootLocalId: "folder-mod-1",
      title: "Module 1",
      publicFormat: "course",
      visibility: "public_listed",
      lastPublishedSha256: hash,
    });
    expect(unchanged.hasChanges).toBe(false);

    const modifiedNodes = nodes.map((n) =>
      n.id === "note-intro" ? { ...n, content: "# Intro\nEdited sentence!" } : n,
    );
    const changed = await detectUnpublishedChanges(modifiedNodes, {
      scope: "folder",
      rootLocalId: "folder-mod-1",
      title: "Module 1",
      publicFormat: "course",
      visibility: "public_listed",
      lastPublishedSha256: hash,
    });
    expect(changed.hasChanges).toBe(true);
    expect(changed.currentSha256).not.toBe(hash);
  });
});
