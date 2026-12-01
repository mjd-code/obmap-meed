import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ShareModal } from "@/domains/collaboration/components/ShareModal";
import { VaultPublishService } from "@/domains/collaboration/shared/api/VaultPublishService";
import { PublicReaderService } from "@/domains/community/shared/api/PublicReaderService";
import { SocialWorksService } from "@/domains/community/shared/api/SocialWorksService";
import { SettingsPublishNoteMatrix } from "@/domains/settings/components/SettingsPublishNoteMatrix";
import { SettingsVcsHistoryPanel } from "@/domains/settings/components/SettingsVcsHistoryPanel";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import { useWorkspaceVcsStudioStore } from "@/domains/settings/shared/stores/useWorkspaceVcsStudioStore";
import { VcsSidebarPanel } from "@/domains/vcs/components/VcsSidebarPanel";
import { useVcsStore } from "@/domains/vcs/shared/stores/useVcsStore";
import { useNodeStore, useUIStore, useVaultStore } from "@/global/stores";
import type { Node } from "@/global/types/graph.types";

const STABLE_AUTH = vi.hoisted(() => ({
  user: { id: "00000000-0000-4000-8000-000000000001", email: "owner@sidra.app" },
  session: { access_token: "token-5e2" },
  profile: {
    id: "prof-5e2",
    user_id: "00000000-0000-4000-8000-000000000001",
    username: "steward",
    display_name: "Steward Scholar",
  },
  loading: false,
  signOut: async () => {},
  updatePassword: async () => ({ error: null }),
  updateProfile: async () => ({ error: null }),
  deleteAccount: async () => ({ error: null }),
  refreshProfile: async () => {},
}));

vi.mock("@/domains/auth/shared/hooks/useAuth", () => ({
  useAuth: () => STABLE_AUTH,
}));

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

const VAULT_UUID = "aaaa0000-0000-4000-8000-000000000001";

function seedTree(): Node[] {
  return [
    {
      id: "folder-course",
      name: "Curriculum Folder",
      type: "folder",
      parentId: null,
      depth: 0,
      content: "",
      tags: [],
    },
    {
      id: "note-public",
      name: "Public Lecture",
      type: "file",
      parentId: "folder-course",
      depth: 1,
      content: "# Lecture 1\nOriginal clean body.",
      tags: [],
    },
    {
      id: "note-private",
      name: "Private Grading Rubric",
      type: "file",
      parentId: "folder-course",
      depth: 1,
      content: "---\nvisibility: private\n---\nInternal rubric only.",
      tags: [],
    },
  ];
}

describe("Fase 5E-2: Share/Versions Drawer, Safety Gate, Hierarchical Tree Matrix & Live Proposals", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    if (typeof globalThis.ResizeObserver === "undefined") {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
    Element.prototype.scrollIntoView = vi.fn();
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useUIStore.getState().reset();
    useSidraConfigStore.getState().resetStore();
    useUserPreferencesStore.getState().resetPreferences();
    useWorkspaceVcsStudioStore.getState().resetVcsStudio();
    useVcsStore.setState({ branches: [], activeBranchId: "b-main", activeBranchName: "main" });
    useVaultStore.setState({ currentVaultId: VAULT_UUID, saveStatus: "idle" });
    useNodeStore.setState({ nodes: seedTree(), selectedNode: null });
    vi.spyOn(SocialWorksService, "listPublishedWorks").mockResolvedValue([]);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("opens PublishSafetyGateModal for folder-scoped ShareModal publish, shows excluded private notes, and invokes VaultPublishService.publishWork", async () => {
    const publishSpy = vi.spyOn(VaultPublishService, "publishWork").mockResolvedValue({
      plan: {
        scope: "folder",
        rootNode: seedTree()[0],
        ancestorFolders: [],
        includedNodes: [seedTree()[0], seedTree()[1]],
        excludedPrivateNodes: [seedTree()[2]],
        folderCount: 1,
        fileCount: 1,
        mediaCount: 0,
      },
      contentSha256: "b".repeat(64),
      publishedRecords: [],
      snapshotResult: { work: null },
    });

    await act(async () => {
      root.render(
        <MemoryRouter>
          <ShareModal />
        </MemoryRouter>,
      );
      useUIStore.getState().openShareDrawer({
        tab: "publish",
        scope: "node",
        nodeId: "folder-course",
      });
      await tick();
    });

    const modalRoot = document.body.querySelector('[data-testid="share-modal"]');
    expect(modalRoot).not.toBeNull();
    expect(modalRoot!.querySelector('[data-testid="share-popover-publish-tab"]')).not.toBeNull();

    await act(async () => {
      modalRoot!.querySelector<HTMLButtonElement>('[data-testid="publish-snapshot-btn"]')?.click();
      await tick();
    });

    const modal = document.body.querySelector('[data-testid="publish-safety-gate-modal"]');
    expect(modal).not.toBeNull();
    expect(
      modal!.querySelector('[data-testid="safety-gate-excluded-list"]')?.textContent,
    ).toContain("Private Grading Rubric");
    expect(
      modal!.querySelector('[data-publish-note-id]') ||
        modal!.querySelector('[data-safety-gate-node="note-public"]'),
    ).not.toBeNull();

    await act(async () => {
      modal!.querySelector<HTMLButtonElement>('[data-testid="safety-gate-confirm-publish"]')?.click();
      await tick();
    });

    expect(publishSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        vaultId: VAULT_UUID,
        scope: "folder",
        rootLocalId: "folder-course",
      }),
    );
  });

  it("limits Share tab strictly to the 6 real DB roles with Notion-friendly labels and creates Share Links when General Access is anyone", async () => {
    const shareLinkSpy = vi
      .spyOn(PublicReaderService, "createShareLink")
      .mockResolvedValue({ token: "sharetok123456" });
    useSidraConfigStore.getState().patchPublishing({ visibility: "public_unlisted" });

    await act(async () => {
      root.render(
        <MemoryRouter>
          <ShareModal />
        </MemoryRouter>,
      );
      useUIStore.getState().openShareDrawer({ tab: "share", scope: "vault" });
      await tick();
    });

    const modalRoot = document.body.querySelector('[data-testid="share-modal"]')!;
    const roleSelect = modalRoot.querySelector<HTMLSelectElement>('select[aria-label="Invite permission role"]')!;
    const roleValues = Array.from(roleSelect.options).map((o) => o.value);
    expect(roleValues).toEqual(["admin", "editor", "contributor", "commenter", "viewer", "guest"]);

    await act(async () => {
      modalRoot.querySelector<HTMLButtonElement>('[data-testid="create-share-link-btn"]')?.click();
      await tick();
    });

    expect(shareLinkSpy).toHaveBeenCalledWith(
      VAULT_UUID,
      null,
      "viewer",
      STABLE_AUTH.user.id,
      168,
    );
    expect(modalRoot.querySelector('[data-testid="share-links-section"]')?.textContent).toContain(
      "sharetok123456",
    );
  });

  it("routes Version history link from Share tab straight to Right Sidebar Version History panel", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <ShareModal />
        </MemoryRouter>,
      );
      useUIStore.getState().openShareDrawer({
        tab: "share",
        scope: "node",
        nodeId: "note-public",
      });
      await tick();
    });

    const modalRoot = document.body.querySelector('[data-testid="share-modal"]')!;
    await act(async () => {
      modalRoot.querySelector<HTMLButtonElement>('[data-testid="share-open-history-btn"]')?.click();
      await tick();
    });

    expect(useUIStore.getState().shareDrawerOpen).toBe(false);
    expect(useUIStore.getState().activeRightTool).toBe("vcs");
    expect(useUIStore.getState().rightSidebarOpen).toBe(true);
    expect(useUIStore.getState().vcsHistoryScope).toBe("note");
  });

  it("renders live VcsSidebarPanel Vault & Proposals scope with DiffViewer review modal and Approve & Merge", async () => {
    const kmr = useWorkspaceVcsStudioStore.getState().submitMergeRequest({
      title: "Refine Syllabus Examples",
      authorHandle: "@steward",
      sourceBranch: "feat/syllabus",
      targetVault: "Vault",
      diffSummary: "1 note updated",
    });

    useUIStore.getState().setVcsHistoryScope("vault");

    await act(async () => {
      root.render(
        <MemoryRouter>
          <VcsSidebarPanel />
        </MemoryRouter>,
      );
      await tick();
    });

    const proposalsTab = container.querySelector<HTMLButtonElement>('[data-testid="vcs-tab-proposals"]');
    expect(proposalsTab).not.toBeNull();
    await act(async () => {
      proposalsTab!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 }));
      proposalsTab!.click();
      await tick();
    });

    const card = container.querySelector(`[data-testid="vcs-proposal-${kmr.id}"]`);
    expect(card).not.toBeNull();

    await act(async () => {
      card!.querySelector<HTMLButtonElement>(`[data-testid="vcs-review-proposal-${kmr.id}"]`)?.click();
      await tick();
    });

    const modal = document.body.querySelector('[data-testid="proposal-diff-modal"]');
    expect(modal).not.toBeNull();
    expect(modal!.querySelector('[data-testid="collab-diff-viewer"]')).not.toBeNull();

    await act(async () => {
      modal!.querySelector<HTMLButtonElement>('[data-testid="modal-approve-proposal-btn"]')?.click();
      await tick();
    });

    expect(
      useWorkspaceVcsStudioStore.getState().mergeRequests.find((m) => m.id === kmr.id)?.status,
    ).toBe("merged");
  });

  it("renders SettingsPublishNoteMatrix with hierarchical role=treegrid + Publish Folder safety gate and opens Right Sidebar from SettingsVcsHistoryPanel", async () => {
    await act(async () => {
      root.render(
        <div className="space-y-6">
          <SettingsPublishNoteMatrix />
          <SettingsVcsHistoryPanel />
        </div>,
      );
      await tick();
    });

    const treegrid = container.querySelector('[role="treegrid"]');
    expect(treegrid).not.toBeNull();
    const rows = treegrid!.querySelectorAll('[role="row"]');
    expect(rows.length).toBe(3);
    expect(rows[0].getAttribute("aria-level")).toBe("1");
    expect(rows[1].getAttribute("aria-level")).toBe("2");

    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="publish-folder-folder-course"]')?.click();
      await tick();
    });

    const gateModal = document.body.querySelector('[data-testid="publish-safety-gate-modal"]');
    expect(gateModal).not.toBeNull();
    expect(
      gateModal!.querySelector('[data-testid="safety-gate-excluded-list"]')?.textContent,
    ).toContain("Private Grading Rubric");

    // SettingsVcsHistoryPanel has zero raw <pre> diff blocks and launches Right Sidebar Version History
    expect(container.querySelectorAll("pre")).toHaveLength(0);
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="open-versions-sidebar"]')?.click();
    });
    expect(useUIStore.getState().activeRightTool).toBe("vcs");
    expect(useUIStore.getState().rightSidebarOpen).toBe(true);
  });
});
