import { describe, it, expect, beforeEach, vi } from "vitest";

const { idbBackingStore } = vi.hoisted(() => {
  const store = new Map<string, unknown>();

  const makeReq = <T,>(run: () => T): IDBRequest<T> => {
    const req = {
      result: undefined as unknown as T,
      error: null as DOMException | null,
      onsuccess: null as ((ev: Event) => void) | null,
      onerror: null as ((ev: Event) => void) | null,
    };
    queueMicrotask(() => {
      try {
        req.result = run();
        req.onsuccess?.(new Event("success"));
      } catch (err) {
        req.error = err as DOMException;
        req.onerror?.(new Event("error"));
      }
    });
    return req as unknown as IDBRequest<T>;
  };

  const fakeObjectStore = {
    put: (val: { id: string }) => makeReq(() => { store.set(val.id, val); return val.id; }),
    getAll: () => makeReq(() => Array.from(store.values())),
    get: (id: string) => makeReq(() => store.get(id)),
    delete: (id: string) => makeReq(() => { store.delete(id); return undefined; }),
    count: () => makeReq(() => store.size),
    clear: () => makeReq(() => { store.clear(); return undefined; }),
  };

  const fakeDb = {
    objectStoreNames: { contains: () => true },
    createObjectStore: () => fakeObjectStore,
    transaction: () => ({
      objectStore: () => fakeObjectStore,
    }),
  };

  const fakeIndexedDb = {
    open: () => {
      const req = {
        result: fakeDb,
        error: null,
        onupgradeneeded: null as (() => void) | null,
        onsuccess: null as (() => void) | null,
        onerror: null as (() => void) | null,
      };
      queueMicrotask(() => {
        req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    },
  };

  Object.defineProperty(globalThis, "indexedDB", {
    value: fakeIndexedDb,
    writable: true,
    configurable: true,
  });

  return { idbBackingStore: store };
});

import { syncQueue, type QueuedVaultPush } from "@/domains/sync/shared/api/syncQueue";
import { useOfflineStore } from "@/domains/sync/shared/stores/useOfflineStore";
import { SyncEngine } from "@/domains/sync/shared/api/SyncEngine";
import type { VaultManager } from "@/domains/vault/shared/api/VaultManager";

describe("Sync domain: syncQueue, useOfflineStore & SyncEngine", () => {
  beforeEach(async () => {
    idbBackingStore.clear();
    localStorage.clear();
    useOfflineStore.setState({
      isOnline: true,
      isServiceWorkerReady: false,
      cacheStatus: "unknown",
      canWorkOffline: false,
    });
  });

  it("syncQueue stores, lists, counts, removes, and isolates entries across account switches", async () => {
    const push: QueuedVaultPush = {
      id: "vault-1",
      cloudId: "cloud-1",
      name: "Research Vault",
      graph_data: { nodes: [{ id: "n1" }], links: [] },
      graph_config: {},
      backup_config: {},
      baseUpdatedAt: "2026-01-01T00:00:00Z",
      queuedAt: Date.now(),
      retries: 0,
      userId: "user-a",
    };

    await syncQueue.ensureUserScope("user-a");
    await syncQueue.put(push);

    expect(await syncQueue.count()).toBe(1);
    expect((await syncQueue.get("vault-1"))?.name).toBe("Research Vault");
    expect(await syncQueue.all()).toHaveLength(1);

    // Switching accounts clears previous account's offline queue cleanly
    await syncQueue.ensureUserScope("user-b");
    expect(await syncQueue.count()).toBe(0);

    await syncQueue.put({ ...push, id: "vault-2", userId: "user-b" });
    await syncQueue.remove("vault-2");
    expect(await syncQueue.count()).toBe(0);

    await syncQueue.put({ ...push, id: "vault-3", userId: "user-b" });
    await syncQueue.clear();
    expect(await syncQueue.count()).toBe(0);
  });

  it("useOfflineStore computes canWorkOffline and reacts to window online/offline listeners", () => {
    useOfflineStore.getState().setServiceWorkerReady(true);
    expect(useOfflineStore.getState().canWorkOffline).toBe(false);

    useOfflineStore.getState().setCacheStatus("ready");
    expect(useOfflineStore.getState().canWorkOffline).toBe(true);

    const stop = useOfflineStore.getState().initialize();
    window.dispatchEvent(new Event("offline"));
    expect(useOfflineStore.getState().isOnline).toBe(false);

    window.dispatchEvent(new Event("online"));
    expect(useOfflineStore.getState().isOnline).toBe(true);
    stop();
  });

  it("SyncEngine tracks dirty notes and preserves dirty edits as conflict copies during applyRemoteSnapshot", async () => {
    const engine = new SyncEngine();
    const statuses: string[] = [];
    const pendingCounts: number[] = [];
    const unsubStatus = engine.onStatusChange((s) => statuses.push(s));
    const unsubPending = engine.onPendingChange((n) => pendingCounts.push(n));

    engine.markDirty("v-1", "note-a");
    expect(engine.isDirty("v-1", "note-a")).toBe(true);
    expect(engine.getDirty("v-1")).toEqual(["note-a"]);

    const storedNodes = new Map<string, Record<string, unknown>>([
      ["note-a", { id: "note-a", name: "Draft Idea", content: "Local edited body" }],
      ["note-b", { id: "note-b", name: "Clean Note", content: "Stale body" }],
    ]);
    let storedLinks: unknown[] = [];

    const mockManager = {
      getVault: (id: string) =>
        id === "v-1"
          ? {
              id: "v-1",
              name: "Test Vault",
              cloudSync: true,
              graphService: {
                getGraphData: () => ({
                  nodes: Array.from(storedNodes.values()),
                  links: storedLinks,
                }),
                clearGraph: () => storedNodes.clear(),
                setNode: (n: { id: string }) => storedNodes.set(n.id, n),
                setLinks: (links: unknown[]) => { storedLinks = links; },
              },
            }
          : undefined,
    } as unknown as VaultManager;

    const conflicts = engine.applyRemoteSnapshot(
      mockManager,
      "v-1",
      {
        nodes: [
          { id: "note-a", name: "Draft Idea", content: "Remote body v2" },
          { id: "note-b", name: "Clean Note", content: "Remote clean v2" },
        ],
        links: [],
      },
      { cloudId: "cloud-v1", remoteUpdatedAt: "2026-02-01T10:00:00Z" },
    );

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toContain("Draft Idea (conflict ");
    // Both remote note-a AND conflict copy preserve local edit inside graph
    const values = Array.from(storedNodes.values());
    expect(values.find((n) => n.id === "note-a")?.content).toBe("Remote body v2");
    expect(values.find((n) => String(n.name).includes("(conflict "))?.content).toBe("Local edited body");
    expect(values.find((n) => n.id === "note-b")?.content).toBe("Remote clean v2");

    await engine.clearQueue();
    expect(engine.getPendingCount()).toBe(0);
    expect(statuses).toEqual([]);
    expect(pendingCounts.length).toBeGreaterThanOrEqual(1);
    expect(pendingCounts.every((c) => c === 0)).toBe(true);

    engine.clearDirty("v-1");
    expect(engine.getDirty("v-1")).toEqual([]);
    unsubStatus();
    unsubPending();
  });
});
