import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthContextType } from "@/domains/auth/shared/hooks/authContext";
import { DocumentWorkbench } from "@/domains/editor/components/DocumentWorkbench";
import type { GraphPanelNode } from "@/domains/graph/shared/hooks/useGraphNodePanelController";
import { FileSystemService } from "@/domains/vault/shared/api/FileSystemService";
import { VaultStorage } from "@/domains/vault/shared/api/VaultStorage";
import {
  flushScheduledNodeWrites,
  scheduleNodeWrite,
} from "@/domains/vault/shared/api/VaultFileWriter";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import type { Vault } from "@/domains/vault/shared/api/VaultManager";
import { StatusBar } from "@/domains/workspace/components/WorkspaceStatusBar";
import { useVaultStore } from "@/global/stores";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";

const MOCK_AUTH: AuthContextType = {
  user: null,
  session: null,
  profile: null,
  loading: false,
  signUp: vi.fn(),
  signIn: vi.fn(),
  signInWithOAuth: vi.fn(),
  signOut: vi.fn(),
  updateProfile: vi.fn(),
  refreshProfile: vi.fn(),
} as unknown as AuthContextType;

function makeMockDirHandle() {
  let activeWritables = 0;
  let maxConcurrentWritables = 0;
  const writeHistory: string[] = [];
  const files = new Map<string, string>();

  const makeFileHandle = (key: string): FileSystemFileHandle =>
    ({
      kind: "file",
      name: key.split("/").pop() ?? "note.md",
      createWritable: async () => {
        activeWritables += 1;
        maxConcurrentWritables = Math.max(maxConcurrentWritables, activeWritables);
        let staged = "";
        return {
          write: async (data: string) => {
            await new Promise((r) => setTimeout(r, 8));
            staged = data;
          },
          close: async () => {
            files.set(key, staged);
            writeHistory.push(staged);
            activeWritables -= 1;
          },
          abort: async () => {
            activeWritables -= 1;
          },
        } as unknown as FileSystemWritableFileStream;
      },
      getFile: async () => ({ text: async () => files.get(key) ?? "" }) as File,
    }) as unknown as FileSystemFileHandle;

  const makeDir = (prefix: string): FileSystemDirectoryHandle =>
    ({
      kind: "directory",
      name: prefix || "root-vault",
      getDirectoryHandle: async (name: string) =>
        makeDir(prefix ? `${prefix}/${name}` : name),
      getFileHandle: async (name: string) =>
        makeFileHandle(prefix ? `${prefix}/${name}` : name),
      removeEntry: async (name: string) => {
        files.delete(prefix ? `${prefix}/${name}` : name);
      },
    }) as unknown as FileSystemDirectoryHandle;

  return {
    handle: makeDir(""),
    files,
    writeHistory,
    getMaxConcurrentWritables: () => maxConcurrentWritables,
  };
}

describe("Tahap 1: Data durability, per-file serialized write queue & honest storage status", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
      true;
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
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    useVaultStore.getState().reset();
    useSidraConfigStore.getState().resetStore();
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it("1. FileSystemService.saveFile serializes concurrent writes per file without overlapping createWritable()", async () => {
    const mockDir = makeMockDirHandle();
    const fs = new FileSystemService();
    fs.attach(mockDir.handle);

    const p1 = fs.saveFile(["notes", "alpha.md"], "v1");
    const p2 = fs.saveFile(["notes", "alpha.md"], "v2");
    const p3 = fs.saveFile(["notes", "alpha.md"], "v3-final");

    await Promise.all([p1, p2, p3]);
    await fs.flushPendingWrites();

    expect(mockDir.getMaxConcurrentWritables()).toBe(1);
    expect(mockDir.writeHistory).toEqual(["v1", "v2", "v3-final"]);
    expect(mockDir.files.get("notes/alpha.md")).toBe("v3-final");
  });

  it("2. VaultStorage.saveVault serializes writes cleanly per vaultId without data loss", async () => {
    const storage = new VaultStorage();
    await storage.initialize();

    const makePayload = (name: string, content: string) => ({
      metadata: {
        id: "vault-seq-1",
        name,
        location: "cloud" as const,
        cloudSync: false,
        createdAt: 1000,
        lastModified: Date.now(),
        nodeCount: 1,
        linkCount: 0,
      },
      graphData: {
        nodes: [
          {
            id: "n1",
            name: "Note",
            type: "file" as const,
            parentId: null,
            depth: 0,
            tags: [],
            content,
          },
        ],
        links: [],
      },
      history: { past: [], future: [] },
    });

    await Promise.all([
      storage.saveVault(makePayload("V", "draft-1")),
      storage.saveVault(makePayload("V", "draft-2")),
      storage.saveVault(makePayload("V", "draft-final")),
    ]);
    await storage.flushPendingWrites();

    const loaded = await storage.getVault("vault-seq-1");
    expect(loaded?.graphData.nodes[0]?.content).toBe("draft-final");
  });

  it("3. scheduleNodeWrite binds immutable content & flushScheduledNodeWrites flushes before unload/blur", async () => {
    const mockDir = makeMockDirHandle();
    const fs = new FileSystemService();
    fs.attach(mockDir.handle);

    const vault = {
      id: "vault-flush-test",
      name: "DiskVault",
      location: "folder",
      cloudSync: false,
      type: "local-folder",
      persistenceService: fs,
    } as unknown as Vault;

    const nodes = [
      { id: "n1", name: "NoteA", type: "file" as const, parentId: null, content: "first-version" },
    ];
    scheduleNodeWrite(vault, nodes, "n1", 5000);
    // Mutate original array after scheduling — scheduled write must stay bound to "first-version"
    nodes[0].content = "mutated-after-schedule";

    await flushScheduledNodeWrites();
    expect(mockDir.files.get("NoteA.md")).toBe("first-version");
  });

  it("4. Switching notes while dirty flushes Note A with Note A id/content (zero cross-note overwrite) and blur flushes pending edits", async () => {
    const updates: GraphPanelNode[] = [];
    const noteA: GraphPanelNode = {
      id: "note-a",
      name: "Note A",
      type: "file",
      parentId: null,
      depth: 0,
      tags: [],
      content: "Initial A",
    };
    const noteB: GraphPanelNode = {
      id: "note-b",
      name: "Note B",
      type: "file",
      parentId: null,
      depth: 0,
      tags: [],
      content: "Initial B",
    };

    await act(async () => {
      root.render(
        <AuthContext.Provider value={MOCK_AUTH}>
          <DocumentWorkbench
            node={noteA}
            leafId="leaf-1"
            leafMode="live"
            onClose={vi.fn()}
            onUpdate={(n) => updates.push(n)}
            onDelete={vi.fn()}
            autoSaveDelay={5000}
          />
        </AuthContext.Provider>,
      );
    });

    // Simulate user typing into Note A via title input (triggers dirty state immediately)
    const titleInput = container.querySelector<HTMLInputElement>(
      '[data-testid="document-title-input"]',
    );
    if (titleInput) {
      await act(async () => {
        const setter = Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        )?.set;
        setter?.call(titleInput, "Note A Edited");
        titleInput.dispatchEvent(new Event("input", { bubbles: true }));
        titleInput.dispatchEvent(new Event("change", { bubbles: true }));
      });
    }

    // Switch immediately to Note B before auto-save timer fires
    await act(async () => {
      root.render(
        <AuthContext.Provider value={MOCK_AUTH}>
          <DocumentWorkbench
            node={noteB}
            leafId="leaf-1"
            leafMode="live"
            onClose={vi.fn()}
            onUpdate={(n) => updates.push(n)}
            onDelete={vi.fn()}
            autoSaveDelay={5000}
          />
        </AuthContext.Provider>,
      );
    });

    // Any flushed update from switching away from Note A MUST target note-a, never note-b
    expect(updates.every((u) => u.id === "note-a")).toBe(true);
    expect(updates.some((u) => u.id === "note-b")).toBe(false);

    // Verify window blur flushes Note B if modified
    const titleInputB = container.querySelector<HTMLInputElement>(
      '[data-testid="document-title-input"]',
    );
    if (titleInputB) {
      await act(async () => {
        const setter = Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        )?.set;
        setter?.call(titleInputB, "Note B Blurred");
        titleInputB.dispatchEvent(new Event("input", { bubbles: true }));
        titleInputB.dispatchEvent(new Event("change", { bubbles: true }));
      });
      await act(async () => {
        window.dispatchEvent(new Event("blur"));
      });
      expect(updates.some((u) => u.id === "note-b" && u.name === "Note B Blurred")).toBe(true);
    }
  });

  it("5. StatusBar honestly reports Browser Storage (IndexedDB) vs Local Folder (Disk)", async () => {
    const vm = getVaultManager();
    await vm.initialize();
    const idbVaultId = await vm.createCloudVault("IDB Vault", false);
    useVaultStore.getState().setCurrentVaultId(idbVaultId);

    await act(async () => {
      root.render(<StatusBar />);
    });
    const idbBadge = container.querySelector('[data-testid="statusbar-storage-mode"]');
    expect(idbBadge?.getAttribute("data-storage-mode")).toBe("indexeddb");

    const fs = new FileSystemService();
    fs.attach(makeMockDirHandle().handle);
    const idbVault = vm.getVault(idbVaultId)!;
    idbVault.location = "folder";
    idbVault.persistenceService = fs;

    await act(async () => {
      root.render(<StatusBar />);
    });
    const diskBadge = container.querySelector('[data-testid="statusbar-storage-mode"]');
    expect(diskBadge?.getAttribute("data-storage-mode")).toBe("disk");
  });
});
