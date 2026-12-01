import { describe, it, expect, beforeEach } from "vitest";
import {
  validateExtensionManifest,
  checkCoreAbsorptionEligibility,
  Component,
  toDisposable,
  SidraPlugin,
  createScopedAppFacade,
  PermissionError,
  HotkeysEngine,
  normalizeHotkeyCombo,
  ExtensionHost,
  CORE_PLUGIN_MANIFESTS,
  SANDBOX_IFRAME_CSP,
  validateDeclarativeUiTree,
  ALLOWED_SANDBOX_RPC_METHODS,
  SandboxHostSession,
  createInMemorySandboxTransport,
  type ExtensionManifest,
} from "@sidra/sdk";
import { sidraAssetsDB } from "@/domains/vault/shared/api/SidraAssetsDB";
import { unifiedConfigEngine } from "@/domains/settings/shared/api/UnifiedConfigEngine";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";

const VALID_MANIFEST: ExtensionManifest = {
  id: "community-graph-metrics",
  name: "Graph Metrics",
  version: "1.2.0",
  kind: "plugin",
  sdkVersion: "^1.0.0",
  trustTier: "sandboxed",
  license: "MIT",
  author: "Sidra Community",
  permissions: ["vault:read", "metadata:read"],
  contributes: {
    commands: [{ id: "metrics:show", title: "Show Metrics", defaultHotkey: "Mod-Shift-M" }],
    ribbon: [],
    sidebarDocks: [],
    views: [],
    statusBar: [],
    paneActions: [],
    topBar: [],
    settings: [],
    solvers: [],
    themes: [],
    snippets: [],
  },
  attribution: {
    repository: "https://example.com/sidra-metrics",
    originalAuthor: "Sidra Community",
  },
};

describe("@sidra/sdk Facades, Permissions, Hotkeys, Lifecycle & Tier 1 Sandbox", () => {
  beforeEach(() => {
    useUserPreferencesStore.getState().resetPreferences();
  });

  it("validates manifests and evaluates Core Absorption SPDX + attribution eligibility", () => {
    const valid = validateExtensionManifest(VALID_MANIFEST);
    expect(valid.valid).toBe(true);
    if (valid.valid) {
      expect(checkCoreAbsorptionEligibility(valid.manifest)).toEqual({
        eligible: true,
        reasons: [],
      });
    }

    const gplManifest = { ...VALID_MANIFEST, license: "GPL-3.0" };
    const ineligible = checkCoreAbsorptionEligibility(gplManifest);
    expect(ineligible.eligible).toBe(false);
    expect(ineligible.reasons.some((r) => r.includes("GPL-3.0"))).toBe(true);

    const invalid = validateExtensionManifest({ id: "INVALID ID!", version: "nope" });
    expect(invalid.valid).toBe(false);
    if (invalid.valid === false) expect(invalid.errors.length).toBeGreaterThan(0);
  });

  it("manages Component child load/unload lifecycle and idempotent toDisposable", () => {
    let disposeCalls = 0;
    const events: string[] = [];

    class ChildComp extends Component {
      onload() { events.push("child:load"); }
      onunload() { events.push("child:unload"); }
    }
    class RootComp extends Component {
      onload() { events.push("root:load"); }
      onunload() { events.push("root:unload"); }
    }

    const d = toDisposable(() => {
      disposeCalls += 1;
    });
    d.dispose();
    d.dispose();
    expect(disposeCalls).toBe(1);

    const root = new RootComp();
    root.register(() => events.push("cleanup:custom"));
    root.addChild(new ChildComp());
    root.load();
    root.unload();

    expect(events).toEqual([
      "child:load",
      "root:load",
      "root:unload",
      "child:unload",
      "cleanup:custom",
    ]);
  });

  it("enforces PermissionBroker in createScopedAppFacade and isolates app.storage to Scope C plugin_kv", () => {
    const cleanups: Array<() => void> = [];
    const readOnlyFacade = createScopedAppFacade(VALID_MANIFEST, (fn) => cleanups.push(fn));

    expect(readOnlyFacade.hasPermission("vault:read")).toBe(true);
    expect(readOnlyFacade.hasPermission("vault:write")).toBe(false);
    expect(() => readOnlyFacade.vault.listNodes()).not.toThrow();
    expect(() => readOnlyFacade.vault.createNote("Blocked", "Body")).toThrow(PermissionError);

    const vaultId = unifiedConfigEngine.getActiveVaultId();
    readOnlyFacade.storage.set("cacheKey", { count: 7 });
    expect(readOnlyFacade.storage.get("cacheKey")).toEqual({ count: 7 });
    expect(sidraAssetsDB.getPluginKvSync(vaultId, VALID_MANIFEST.id)).toMatchObject({
      cacheKey: { count: 7 },
    });
    // Must never pollute Scope B manifest recommended_extensions or unrelated fields
    expect((unifiedConfigEngine.getActiveManifest() as unknown as Record<string, unknown>).plugin_kv).toBeUndefined();

    readOnlyFacade.storage.remove("cacheKey");
    expect(readOnlyFacade.storage.get("cacheKey")).toBeUndefined();
  });

  it("normalizes hotkey combos, updates overrides in Scope A, and ignores non-mod input typing", () => {
    expect(normalizeHotkeyCombo("shift+cmd+k")).toBe("Meta-Shift-K");
    expect(normalizeHotkeyCombo("shift+mod+b")).toBe("Mod-Shift-B");

    const engine = new HotkeysEngine();
    engine.setHotkey("test:cmd", "alt+k");
    expect(engine.getEffectiveHotkey("test:cmd")).toBe("Alt-K");

    const input = document.createElement("input");
    const ev = new KeyboardEvent("keydown", { key: "k", bubbles: true });
    Object.defineProperty(ev, "target", { value: input });
    expect(engine.handleKeyDown(ev)).toBe(false);

    engine.resetAllHotkeys();
    expect(engine.getEffectiveHotkey("test:cmd")).toBe("");
  });

  it("runs ExtensionHost lifecycle, crash quarantine, Safe Mode suspension & CORE_PLUGIN_MANIFESTS checks", async () => {
    expect(CORE_PLUGIN_MANIFESTS.length).toBeGreaterThanOrEqual(4);
    expect(CORE_PLUGIN_MANIFESTS.every((m) => m.trustTier === "core")).toBe(true);

    const host = new ExtensionHost();
    let unloaded = false;
    class SamplePlugin extends SidraPlugin {
      onload() {
        this.registerEvent(this.app.events.on("vault:switch", () => {}));
      }
      onunload() {
        unloaded = true;
      }
    }
    await host.registerPlugin(VALID_MANIFEST, (app, manifest) => new SamplePlugin(app, manifest));

    expect(host.isPluginActive(VALID_MANIFEST.id)).toBe(true);

    // Safe mode suspends non-core plugins automatically
    await host.setSafeMode(true);
    expect(host.getRecord(VALID_MANIFEST.id)?.status).toBe("safe-mode-suspended");
    await host.setSafeMode(false);
    expect(host.isPluginActive(VALID_MANIFEST.id)).toBe(true);

    // Crashing factory enters quarantine
    const crashManifest = { ...VALID_MANIFEST, id: "crash-plugin" };
    await host.registerPlugin(crashManifest, () => {
      throw new Error("Boom in onload");
    });
    const crashed = host.getRecord("crash-plugin");
    expect(crashed?.status).toBe("quarantined");
    expect(crashed?.crashCount).toBe(1);

    host.disablePlugin(VALID_MANIFEST.id);
    expect(unloaded).toBe(true);
    expect(host.isPluginActive(VALID_MANIFEST.id)).toBe(false);
    expect(host.unregisterPlugin(VALID_MANIFEST.id)).toBe(true);
  });

  it("enforces Tier 1 Sandbox CSP, Declarative UI limits, allowlisted Worker RPC & cleanup", async () => {
    expect(SANDBOX_IFRAME_CSP).toContain("default-src 'none'");
    expect(SANDBOX_IFRAME_CSP).not.toContain("'unsafe-eval'");
    expect(ALLOWED_SANDBOX_RPC_METHODS.has("metadata.getBacklinks")).toBe(true);

    const uiOk = validateDeclarativeUiTree({
      kind: "card",
      title: "Metrics",
      children: [{ kind: "stat", label: "Words", value: "128" }],
    });
    expect(uiOk.valid).toBe(true);

    // Excessively deep tree (> maxDepth=2) must fail validation
    const uiDeep = validateDeclarativeUiTree(
      {
        kind: "stack",
        children: [{ kind: "card", children: [{ kind: "text", content: "too deep" }] }],
      },
      2,
    );
    expect(uiDeep.valid).toBe(false);

    const facade = createScopedAppFacade(VALID_MANIFEST, () => {});
    const actionsReceived: string[] = [];
    let rpcResultFromWorker: unknown = null;
    let blockedError = "";

    const transport = createInMemorySandboxTransport(async (ctx) => {
      ctx.onAction((msg) => {
        actionsReceived.push(`${msg.surfaceId}:${msg.actionId}`);
      });
      ctx.render("panel-1", {
        kind: "card",
        title: "Worker Panel",
        children: [{ kind: "button", actionId: "refresh", label: "Refresh" }],
      });
      rpcResultFromWorker = await ctx.rpc("vault.getActiveVaultId");
      try {
        await ctx.rpc("dangerous.eval");
      } catch (err) {
        blockedError = err instanceof Error ? err.message : String(err);
      }
    });

    const session = new SandboxHostSession(facade, transport);
    await new Promise((r) => setTimeout(r, 25));

    expect(rpcResultFromWorker).toBe(facade.vault.getActiveVaultId());
    expect(blockedError).toContain("ERR_RPC_METHOD_NOT_ALLOWED");
    expect(session.getSurfaceTree("panel-1")).toMatchObject({ kind: "card", title: "Worker Panel" });

    session.dispatchAction("panel-1", "refresh");
    await new Promise((r) => setTimeout(r, 15));
    expect(actionsReceived).toEqual(["panel-1:refresh"]);

    session.dispose();
    expect(session.isDisposed()).toBe(true);
    expect(session.getSurfaceTree("panel-1")).toBeNull();
  });
});
