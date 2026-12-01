import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { capturedGraphCanvasProps } = vi.hoisted(() => ({
  capturedGraphCanvasProps: {
    showUtilityDock: undefined as boolean | undefined,
    showContextualToolbar: undefined as boolean | undefined,
  },
}));

vi.mock("@/domains/graph/components/GraphCanvas", async () => {
  const React = await import("react");
  return {
    GraphCanvas: React.forwardRef(
      (
        props: {
          showUtilityDock?: boolean;
          showContextualToolbar?: boolean;
          onNodeSelect?: (node: { id: string; name: string; type: "file"; parentId: null; depth: 0 }) => void;
        },
        _ref,
      ) => {
        capturedGraphCanvasProps.showUtilityDock = props.showUtilityDock;
        capturedGraphCanvasProps.showContextualToolbar = props.showContextualToolbar;
        return (
          <div
            data-testid="mock-graph-canvas"
            data-show-utility={String(props.showUtilityDock)}
            data-show-toolbar={String(props.showContextualToolbar)}
          >
            <button
              type="button"
              data-testid="mock-select-node-btn"
              onClick={() =>
                props.onNodeSelect?.({
                  id: "note-1",
                  name: "Catatan Satu",
                  type: "file",
                  parentId: null,
                  depth: 0,
                })
              }
            >
              Pilih Node
            </button>
          </div>
        );
      },
    ),
  };
});

import { ConfirmDestructiveDialog } from "@/global/ui/ConfirmDestructiveDialog";
import { AutoSaveIndicator } from "@/domains/sync/components/SyncAutoSaveIndicator";
import { PublicInteractiveGraph } from "@/domains/community/components/PublicReaderInteractiveGraph";
import { PublicFolderOverview } from "@/domains/community/components/PublicReaderFolderOverview";
import { WorkspaceExplorerTreeNode } from "@/domains/workspace/components/WorkspaceExplorerTreeNode";
import type {
  ExplorerNode,
  useWorkspaceFileExplorerController,
} from "@/domains/workspace/shared/hooks/useWorkspaceFileExplorerController";
import { useUnlinkedMentions } from "@/domains/metadata/shared/hooks/useUnlinkedMentions";
import { ContextualToolbar } from "@/domains/graph/components/GraphContextualToolbar";
import { useGraphStore } from "@/domains/graph/shared/stores/useGraphStore";
import { CommandPalette } from "@/domains/settings/components/SettingsCommandPalette";
import { setFeatureEnabled } from "@/domains/settings/shared/utils/featureToggles";
import type { NoteRecord } from "@/types/collaboration";
import type { Node } from "@/domains/graph/shared/utils/graph.types";

type ExplorerController = ReturnType<typeof useWorkspaceFileExplorerController>;

function setReactInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function makeNote(overrides: Partial<NoteRecord>): NoteRecord {
  return {
    id: "note-1",
    vault_id: "vault-1",
    slug: "note-1",
    title: "Catatan 1",
    content: "",
    frontmatter: {},
    status: "published",
    version: 1,
    author_id: "user-1",
    created_at: "2026-11-20T00:00:00Z",
    updated_at: "2026-11-20T00:00:00Z",
    ...overrides,
  };
}

describe("Front-End Audit P1/P2/P3 Fixes", () => {
  let host: HTMLDivElement;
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
    if (typeof Element !== "undefined" && !Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = () => {};
    }
  });

  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    capturedGraphCanvasProps.showUtilityDock = undefined;
    capturedGraphCanvasProps.showContextualToolbar = undefined;
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    await act(async () => {
      root.unmount();
    });
    host.remove();
    window.history.pushState({}, "", "/");
  });

  it("ConfirmDestructiveDialog enforces requireTypedText phrase before firing onConfirm", async () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();

    await act(async () => {
      root.render(
        <ConfirmDestructiveDialog
          open={true}
          onOpenChange={onOpenChange}
          title="Hapus Akun?"
          description="Tindakan ini permanen."
          confirmLabel="Hapus Permanen"
          requireTypedText="HAPUS"
          onConfirm={onConfirm}
        />,
      );
    });

    const dialog = document.body.querySelector('[data-testid="confirm-destructive-dialog"]');
    expect(dialog).not.toBeNull();
    const confirmBtn = Array.from(document.body.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Hapus Permanen"),
    ) as HTMLButtonElement | undefined;
    expect(confirmBtn).toBeDefined();
    expect(confirmBtn!.disabled).toBe(true);

    const input = document.body.querySelector<HTMLInputElement>("#confirm-destructive-typed-input");
    expect(input).not.toBeNull();

    await act(async () => {
      setReactInputValue(input!, "HAPUS");
    });

    expect(confirmBtn!.disabled).toBe(false);

    await act(async () => {
      confirmBtn!.click();
    });

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("AutoSaveIndicator clears Tersimpan immediately when transitioning to error or saving", async () => {
    await act(async () => {
      root.render(<AutoSaveIndicator status="saved" />);
    });
    expect(host.textContent).toContain("Tersimpan");

    await act(async () => {
      root.render(<AutoSaveIndicator status="error" />);
    });
    expect(host.textContent).toContain("Gagal menyimpan");
    expect(host.textContent).not.toContain("Tersimpan");

    await act(async () => {
      root.render(<AutoSaveIndicator status="saving" />);
    });
    expect(host.textContent).toContain("Menyimpan...");
    expect(host.textContent).not.toContain("Tersimpan");
  });

  it("PublicInteractiveGraph disables internal GraphCanvas chrome and shifts zoom dock when a node is selected", async () => {
    const note = makeNote({
      id: "note-1",
      slug: "catatan-satu",
      title: "Catatan Satu",
      content: "Isi catatan publik",
      frontmatter: { local_node_id: "note-1" },
    });

    await act(async () => {
      root.render(
        <PublicInteractiveGraph
          graphData={{
            nodes: [{ id: "note-1", name: "Catatan Satu", content: "", type: "file", parentId: null, depth: 0, tags: [] }],
            links: [],
          }}
          publishedNotes={[note]}
          onOpenArticle={() => {}}
          vaultName="Vault Publik"
        />,
      );
    });

    expect(capturedGraphCanvasProps.showUtilityDock).toBe(false);
    expect(capturedGraphCanvasProps.showContextualToolbar).toBe(false);

    const zoomDock = host.querySelector('[data-testid="public-graph-zoom-dock"]');
    expect(zoomDock).not.toBeNull();
    expect(zoomDock?.querySelector('button[aria-label="Perbesar graf"]')).not.toBeNull();
    expect(zoomDock?.querySelector('button[aria-label="Perkecil graf"]')).not.toBeNull();
    expect(zoomDock?.className).toContain("right-4");

    const triggerBtn = host.querySelector<HTMLButtonElement>('[data-testid="mock-select-node-btn"]');
    await act(async () => {
      triggerBtn!.click();
    });

    expect(zoomDock?.className).toContain("md:right-[23.5rem]");
  });

  it("PublicFolderOverview renders folder content, computes nested subfolder item counts, and uses semantic buttons", async () => {
    const folderNote = makeNote({
      id: "folder-root",
      slug: "folder-root",
      title: "Folder Riset",
      content: "Ringkasan pembuka untuk direktori publik ini.",
      frontmatter: { local_node_id: "local-root", type: "folder", is_folder: true },
    });
    const subFolder = makeNote({
      id: "folder-sub",
      slug: "sub-bagian",
      title: "Subbagian A",
      frontmatter: {
        local_node_id: "local-sub",
        type: "folder",
        is_folder: true,
        parentId: "local-root",
      },
    });
    const nestedChild = makeNote({
      id: "child-1",
      slug: "catatan-dalam",
      title: "Catatan Dalam Sub",
      frontmatter: { local_node_id: "local-child", type: "file", parentId: "local-sub" },
    });

    const onSelectNode = vi.fn();

    await act(async () => {
      root.render(
        <MemoryRouter>
          <PublicFolderOverview
            folderNote={folderNote}
            allNotes={[folderNote, subFolder, nestedChild]}
            onSelectNode={onSelectNode}
            username="scholar"
            vaultSlug="riset"
          />
        </MemoryRouter>,
      );
    });

    expect(host.textContent).toContain("Ringkasan pembuka untuk direktori publik ini.");
    expect(host.textContent).toContain("1 item di dalam");

    const subButton = Array.from(host.querySelectorAll<HTMLButtonElement>('button[type="button"]')).find(
      (btn) => btn.textContent?.includes("Subbagian A"),
    );
    expect(subButton).toBeDefined();

    await act(async () => {
      subButton!.click();
    });
    expect(onSelectNode).toHaveBeenCalledWith(subFolder);
  });

  it("WorkspaceExplorerTreeNode sets data-node-id, keyboard treeitem semantics, and opens files on single-click or Enter", async () => {
    const fileNode: ExplorerNode = {
      id: "file-node-1",
      name: "Catatanku.md",
      content: "",
      type: "file",
      parentId: null,
      depth: 0,
      tags: [],
    };
    const onNodeSelect = vi.fn();
    const onNodeOpen = vi.fn();

    const controller: ExplorerController = {
      openFile: vi.fn(),
      expandedFolders: new Set<string>(),
      toggleFolder: vi.fn(),
      hoverSyncEnabled: false,
      focusSyncEnabled: false,
      setExplorerHoveredNodeId: vi.fn(),
      clearExplorerHoveredNode: vi.fn(),
      requestGraphFocus: vi.fn(),
      draggedNode: null,
      dragOverNode: null,
      renamingNodeId: null,
      setRenamingNodeId: vi.fn(),
      publishingFolder: null,
      setPublishingFolder: vi.fn(),
      selectedPathSet: new Set<string>(),
      rootNodes: [fileNode],
      rootActiveIndex: -1,
      getChildren: () => [],
      registerItemRef: vi.fn(),
      handleDragStart: vi.fn(),
      handleDragOver: vi.fn(),
      handleDragLeave: vi.fn(),
      handleDrop: vi.fn(),
      handleDropOnRoot: vi.fn(),
      handleRename: vi.fn(),
      handleAddNodeUnder: vi.fn(async () => {}),
    };

    await act(async () => {
      root.render(
        <WorkspaceExplorerTreeNode
          node={fileNode}
          selectedNodeId={null}
          controller={controller}
          onNodeSelect={onNodeSelect}
          onNodeOpen={onNodeOpen}
        />,
      );
    });

    const row = host.querySelector<HTMLDivElement>('[data-node-id="file-node-1"]');
    expect(row).not.toBeNull();
    expect(row!.getAttribute("role")).toBe("treeitem");
    expect(row!.tabIndex).toBe(0);

    await act(async () => {
      row!.click();
    });
    expect(onNodeSelect).toHaveBeenCalledWith(fileNode);
    expect(onNodeOpen).toHaveBeenCalledWith(fileNode);

    await act(async () => {
      row!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    expect(onNodeOpen).toHaveBeenCalledTimes(2);
  });

  it("useUnlinkedMentions detects same-length content changes via FNV-1a hash and removes worker listeners on unmount", async () => {
    vi.useFakeTimers();

    const postMessageSpy = vi.fn();
    const addListenerSpy = vi.fn();
    const removeListenerSpy = vi.fn();
    const listeners = new Set<EventListenerOrEventListenerObject>();

    class MockWorker {
      addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
        addListenerSpy(type, listener);
        if (type === "message") listeners.add(listener);
      }
      removeEventListener(type: string, listener: EventListenerOrEventListenerObject) {
        removeListenerSpy(type, listener);
        if (type === "message") listeners.delete(listener);
      }
      postMessage(msg: unknown) {
        postMessageSpy(msg);
      }
      terminate() {}
    }

    const originalWorker = globalThis.Worker;
    vi.stubGlobal("Worker", MockWorker);

    function Harness({ nodes, targetId }: { nodes: Node[]; targetId: string }) {
      const hits = useUnlinkedMentions(nodes, targetId);
      return <span data-testid="mentions-count">{hits.length}</span>;
    }

    try {
      const target: Node = {
        id: "n-target",
        name: "Quantum",
        content: "",
        type: "file",
        parentId: null,
        depth: 0,
        tags: [],
      };
      const docA: Node = {
        id: "n-doc",
        name: "Notes",
        content: "Alpha target",
        type: "file",
        parentId: null,
        depth: 0,
        tags: [],
      };

      await act(async () => {
        root.render(<Harness nodes={[target, docA]} targetId="n-target" />);
      });
      await act(async () => {
        vi.advanceTimersByTime(200);
      });
      expect(postMessageSpy).toHaveBeenCalledTimes(1);

      // Exact same length ("Alpha target".length === "Bravo target".length === 12)
      const docB: Node = { ...docA, content: "Bravo target" };
      await act(async () => {
        root.render(<Harness nodes={[target, docB]} targetId="n-target" />);
      });
      await act(async () => {
        vi.advanceTimersByTime(200);
      });
      expect(postMessageSpy).toHaveBeenCalledTimes(2);
      expect(addListenerSpy).toHaveBeenCalledTimes(2);

      // Unmount while listener #2 is still waiting
      await act(async () => {
        root.unmount();
      });
      expect(removeListenerSpy).toHaveBeenCalled();
      expect(listeners.size).toBe(0);
    } finally {
      vi.stubGlobal("Worker", originalWorker);
      root = createRoot(host);
    }
  });

  it("ContextualToolbar clamps coordinates inside container bounds and confirms delete before firing onDelete", async () => {
    const onDelete = vi.fn();
    const node: Node = {
      id: "n-1",
      name: "Topik Uji",
      content: "",
      type: "file",
      parentId: null,
      depth: 1,
      tags: [],
    };

    await act(async () => {
      root.render(
        <ContextualToolbar
          x={9999}
          y={9999}
          containerWidth={400}
          containerHeight={300}
          canvasMode="mindmap"
          isFocused={false}
          onAddSub={() => {}}
          onToggleFocus={() => {}}
          onZoomToSelection={() => {}}
          onDelete={onDelete}
          node={node}
          graphConfig={useGraphStore.getState().config}
          boundaries={[]}
          summaries={[]}
          onSetStructure={() => {}}
          onSetNodeStyleOverride={() => {}}
          onPromoteColorToBranch={() => {}}
          onSetBranchColorOverride={() => {}}
          onUpsertBoundary={() => {}}
          onRemoveBoundary={() => {}}
          onUpsertSummary={() => {}}
          onRemoveSummary={() => {}}
        />,
      );
    });

    const toolbar = host.firstElementChild as HTMLDivElement | null;
    expect(toolbar).not.toBeNull();
    expect(parseFloat(toolbar!.style.left)).toBeLessThan(400);
    expect(parseFloat(toolbar!.style.top)).toBeLessThanOrEqual(300);

    const deleteBtn = host.querySelector<HTMLButtonElement>('button[aria-label="Hapus Node"]');
    expect(deleteBtn).not.toBeNull();

    await act(async () => {
      deleteBtn!.click();
    });
    expect(onDelete).not.toHaveBeenCalled();

    const confirmBtn = Array.from(document.body.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Ya, Hapus"),
    ) as HTMLButtonElement | undefined;
    expect(confirmBtn).toBeDefined();

    await act(async () => {
      confirmBtn!.click();
    });
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("CommandPalette restricts Ctrl+P shortcut on /explore and allows it on /editor", async () => {
    setFeatureEnabled("command-palette", true);

    await act(async () => {
      root.render(<CommandPalette />);
    });

    window.history.pushState({}, "", "/explore");
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "p", ctrlKey: true, bubbles: true }));
    });
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();

    window.history.pushState({}, "", "/editor");
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "p", ctrlKey: true, bubbles: true }));
    });
    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
  });

  it("index.html sets lang='id' and allows pinch-to-zoom on mobile viewports", () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
    expect(html).toContain('<html lang="id"');
    expect(html).not.toContain("maximum-scale=1");
    expect(html).not.toContain("user-scalable=no");
  });
});
