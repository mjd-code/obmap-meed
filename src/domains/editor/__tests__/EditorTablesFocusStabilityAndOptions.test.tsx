import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import type { Session, User } from "@supabase/supabase-js";
import { InteractiveTable } from "@/domains/editor/components/EditorInteractiveTable";
import { MarkdownView } from "@/domains/editor/components/EditorMarkdownView";
import { ReaderQuickPreferencesPopover } from "@/domains/editor/components/ReaderQuickPreferencesPopover";
import { DocumentWorkbench } from "@/domains/editor/components/DocumentWorkbench";
import { createEditorExtensions } from "@/domains/editor/shared/utils/cmSetup";
import { useEditorSettingsStore } from "@/domains/editor/shared/stores/useEditorSettingsStore";
import { useThemeStore } from "@/domains/settings/shared/stores/useThemeStore";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { AuthProvider } from "@/domains/auth/components/AuthProvider";
import { AuthContext, type AuthContextType } from "@/domains/auth/shared/hooks/authContext";
import { ProtectedRoute } from "@/domains/auth/components/AuthProtectedRoute";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { SyncCoordinator } from "@/domains/sync/shared/api/SyncCoordinator";
import { vaultSyncService } from "@/domains/vault/shared/api/VaultSyncService";
import { useVaultLifecycle } from "@/domains/workspace/shared/hooks/useVaultLifecycle";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { supabase } from "@/global/api/supabaseClient";
import type { GraphPanelNode } from "@/domains/graph/shared/hooks/useGraphNodePanelController";

const MOCK_AUTH_CONTEXT: AuthContextType = {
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

function makeSession(userId: string, token: string): Session {
  const user: User = {
    id: userId,
    app_metadata: {},
    user_metadata: {},
    aud: "authenticated",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    email: `${userId}@example.com`,
  };
  return {
    access_token: token,
    refresh_token: `refresh-${token}`,
    expires_in: 3600,
    token_type: "bearer",
    user,
  };
}

describe("Editor Tables, Consistency, Focus Stability & Options", () => {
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
    if (typeof Element !== "undefined" && !Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = () => {};
    }
    if (typeof Range !== "undefined" && !Range.prototype.getClientRects) {
      Range.prototype.getClientRects = (() => []) as unknown as Range["getClientRects"];
      Range.prototype.getBoundingClientRect = (() =>
        ({
          left: 0,
          top: 0,
          right: 0,
          bottom: 0,
          width: 0,
          height: 0,
          x: 0,
          y: 0,
          toJSON: () => {},
        })) as unknown as Range["getBoundingClientRect"];
    }
  });

  beforeEach(() => {
    localStorage.clear();
    useUserPreferencesStore.getState().resetPreferences();
    useThemeStore.getState().resetTheme();
    useSidraConfigStore.getState().resetStore();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it("1. Removes cols slider and supports Obsidian Auto default + Manual drag resize + double-click auto-fit", async () => {
    const md = [
      "| Fitur | Katolik | Protestan |",
      "| --- | --- | --- |",
      "| Otoritas | **Institusi** & Tradisi | `Sola Scriptura` |",
    ].join("\n");

    await act(async () => {
      root.render(<InteractiveTable initialMarkdown={md} readOnly={false} />);
    });

    // No slider navigation controls remain
    expect(container.querySelector('[data-testid="table-slider-nav"]')).toBeNull();
    expect(container.querySelector('input[type="range"]')).toBeNull();

    // Auto mode active by default (`table-auto`), no autofit reset button shown
    const tableEl = container.querySelector<HTMLTableElement>("table");
    expect(tableEl?.getAttribute("data-table-sizing")).toBe("auto");
    expect(tableEl?.className).toContain("table-auto");
    expect(container.querySelector('[data-testid="table-autofit-btn"]')).toBeNull();

    // Word-safe wrapping class used instead of break-all
    const cellEl = container.querySelector('[data-table-cell="0-0"]');
    expect(cellEl?.className).toContain("[overflow-wrap:break-word]");

    // Drag column resize handle -> enters manual `table-fixed` mode + exposes Auto-fit button
    const handle = container.querySelector<HTMLElement>('[data-testid="table-col-resize-handle"]');
    expect(handle).not.toBeNull();
    await act(async () => {
      handle!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 120 }));
      window.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: 210 }));
      window.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: 210 }));
    });
    expect(tableEl?.getAttribute("data-table-sizing")).toBe("manual");
    expect(tableEl?.className).toContain("table-fixed");
    expect(container.querySelector('[data-testid="table-autofit-btn"]')).not.toBeNull();

    // Double-clicking resize handle resets cleanly to Auto mode
    await act(async () => {
      handle!.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    });
    expect(tableEl?.getAttribute("data-table-sizing")).toBe("auto");
    expect(tableEl?.className).toContain("table-auto");
  });

  it("2. Renders consistent InteractiveTable across Reading & Live modes (with inline click-to-edit) and raw Markdown only in Source mode", async () => {
    const md = [
      "| Fitur | Deskripsi |",
      "| --- | --- |",
      "| Otoritas | **Alkitab** & `Tradisi` |",
    ].join("\n");
    const onChange = vi.fn();

    // Reading mode renders InteractiveTable with rich cells
    await act(async () => {
      root.render(<MarkdownView value={md} onChange={onChange} mode="reading" />);
    });
    expect(container.querySelector('[data-testid="interactive-table-card"]')).not.toBeNull();
    expect(container.querySelector("tbody strong")?.textContent).toBe("Alkitab");

    // Live Edit mode mounts the SAME React InteractiveTable inside CodeMirror
    await act(async () => {
      root.render(<MarkdownView value={md} onChange={onChange} mode="live" />);
      await new Promise((r) => setTimeout(r, 80));
    });
    const liveCard = container.querySelector('.cm-table-widget-container [data-testid="interactive-table-card"]');
    expect(liveCard).not.toBeNull();
    expect(liveCard!.querySelector("tbody strong")?.textContent).toBe("Alkitab");
    expect(liveCard!.querySelector("tbody code")?.textContent).toBe("Tradisi");

    // Click cell to edit inline and commit back to CodeMirror doc
    const cellTrigger = liveCard!.querySelector<HTMLElement>('[data-table-cell="0-0"]');
    expect(cellTrigger).not.toBeNull();
    await act(async () => {
      cellTrigger!.click();
    });
    const cellInput = liveCard!.querySelector<HTMLTextAreaElement | HTMLInputElement>(
      '[data-testid="table-cell-input-0-0"]',
    );
    expect(cellInput).not.toBeNull();
    await act(async () => {
      const proto = cellInput instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
      setter?.call(cellInput, "Mandat");
      cellInput!.dispatchEvent(new Event("input", { bubbles: true }));
      cellInput!.dispatchEvent(new FocusEvent("blur", { bubbles: true }));
      cellInput!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(onChange).toHaveBeenCalled();
    expect(onChange.mock.calls.at(-1)?.[0]).toContain("Mandat");

    // Source mode hides widget and shows raw Markdown syntax
    await act(async () => {
      root.render(<MarkdownView value={md} onChange={onChange} mode="source" />);
      await new Promise((r) => setTimeout(r, 40));
    });
    expect(container.querySelector('[data-testid="interactive-table-card"]')).toBeNull();
    expect(container.querySelector(".cm-content")?.textContent).toContain("| Fitur | Deskripsi |");
  }, 15000);

  it("3. Eliminates buffering and reloads on tab/window focus for AuthProvider, ProtectedRoute, SyncCoordinator & useVaultLifecycle", async () => {
    let authCallback: ((event: string, session: Session | null) => void) | null = null;
    const initialSession = makeSession("user-1", "tok-initial");
    const profileQuerySpy = vi.fn().mockResolvedValue({
      data: {
        id: "prof-1",
        user_id: "user-1",
        username: "scholar",
        email: "user-1@example.com",
        display_name: "Scholar",
        avatar_url: null,
        bio: null,
        is_public: true,
        account_status: "approved",
        preferences: {},
        email_verified: true,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
      error: null,
    });

    vi.spyOn(supabase.auth, "getSession").mockResolvedValue({
      data: { session: initialSession },
      error: null,
    });
    vi.spyOn(supabase.auth, "onAuthStateChange").mockImplementation((cb) => {
      authCallback = cb as (event: string, session: Session | null) => void;
      return {
        data: { subscription: { id: "sub-1", callback: cb, unsubscribe: vi.fn() } },
      };
    });
    vi.spyOn(supabase, "from").mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({ eq: () => ({ maybeSingle: profileQuerySpy }) }),
        } as unknown as ReturnType<typeof supabase.from>;
      }
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({ maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) }),
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          }),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { current_stage: "stage_1_partner" },
            error: null,
          }),
        }),
      } as unknown as ReturnType<typeof supabase.from>;
    });

    let mountCount = 0;
    const seenUsers: Array<User | null> = [];
    function WorkspaceProbe() {
      const { user } = useAuth();
      useEffect(() => {
        mountCount += 1;
      }, []);
      useEffect(() => {
        seenUsers.push(user);
      }, [user]);
      return <div data-testid="workspace-probe">{user?.id}</div>;
    }

    await act(async () => {
      root.render(
        <MemoryRouter>
          <AuthProvider>
            <ProtectedRoute>
              <WorkspaceProbe />
            </ProtectedRoute>
          </AuthProvider>
        </MemoryRouter>,
      );
      await new Promise((r) => setTimeout(r, 40));
    });

    expect(mountCount).toBe(1);
    expect(profileQuerySpy).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-testid="workspace-probe"]')?.textContent).toBe("user-1");

    // Simulate browser tab / laptop app return: duplicate SIGNED_IN + TOKEN_REFRESHED for SAME user
    await act(async () => {
      authCallback?.("SIGNED_IN", makeSession("user-1", "tok-initial"));
      authCallback?.("TOKEN_REFRESHED", makeSession("user-1", "tok-refreshed-2"));
      await new Promise((r) => setTimeout(r, 40));
    });

    // Child MUST remain mounted (no spinner flash / unmount), user identity preserved, no profile refetch
    expect(mountCount).toBe(1);
    expect(profileQuerySpy).toHaveBeenCalledTimes(1);
    expect(new Set(seenUsers).size).toBe(1);

    // SyncCoordinator deduplicates repeated SIGNED_IN for same user until SIGNED_OUT
    vi.spyOn(supabase.auth, "getUser").mockResolvedValue({
      data: { user: initialSession.user },
      error: null,
    });
    const syncSpy = vi
      .spyOn(vaultSyncService, "syncFromCloud")
      .mockResolvedValue({ success: true, syncedVaults: 1 });
    const coord = new SyncCoordinator();
    coord.start();
    authCallback?.("SIGNED_IN", initialSession);
    authCallback?.("SIGNED_IN", makeSession("user-1", "tok-refreshed-3"));
    await new Promise((r) => setTimeout(r, 360));
    expect(syncSpy).toHaveBeenCalledTimes(1);

    authCallback?.("SIGNED_OUT", null);
    authCallback?.("SIGNED_IN", initialSession);
    await new Promise((r) => setTimeout(r, 360));
    expect(syncSpy).toHaveBeenCalledTimes(2);

    // useVaultLifecycle does NOT reload active vault when window receives focus
    const vm = getVaultManager();
    vi.spyOn(vm, "initialize").mockResolvedValue(undefined);
    const activeVaultSpy = vi.spyOn(vm, "getActiveVault").mockReturnValue(null);
    function LifecycleHarness() {
      useVaultLifecycle();
      return <div />;
    }
    await act(async () => {
      root.render(
        <AuthContext.Provider value={MOCK_AUTH_CONTEXT}>
          <LifecycleHarness />
        </AuthContext.Provider>,
      );
      await new Promise((r) => setTimeout(r, 20));
    });
    const callsAfterBoot = activeVaultSpy.mock.calls.length;
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(activeVaultSpy.mock.calls.length).toBe(callsAfterBoot);
  });

  it("4. Spacing option & ALL editor options visibly work across Reading & Edit modes", async () => {
    // CSS prose rules must inherit --sidra-prose-line-height (no hardcoded leading-relaxed / leading-7)
    const cssText = fs.readFileSync(path.resolve(process.cwd(), "src/index.css"), "utf8");
    expect(cssText).not.toMatch(/\.prose p\s*\{[^}]*leading-relaxed/);
    expect(cssText).not.toMatch(/\.prose li\s*\{[^}]*leading-relaxed/);
    expect(cssText).not.toMatch(/\.prose-container\s*\{[^}]*leading-7/);

    // Reader Quick Preferences Aa -> Spacing updates both ThemeStore (--sidra-prose-line-height) and EditorSettingsStore
    await act(async () => {
      root.render(<ReaderQuickPreferencesPopover />);
    });
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="reader-quick-prefs-trigger"]')?.click();
    });
    const relaxedBtn = Array.from(document.body.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Relaxed"),
    );
    expect(relaxedBtn).toBeDefined();
    await act(async () => {
      relaxedBtn!.click();
    });
    expect(useThemeStore.getState().appearance.typography.lineHeight).toBe(1.9);
    expect(useEditorSettingsStore.getState().appearance.lineHeight).toBe(1.9);
    expect(document.documentElement.style.getPropertyValue("--sidra-prose-line-height")).toBe("1.9");

    // Updating Editor Settings Store syncs back to --sidra-prose-* CSS tokens & layout width
    act(() => {
      useEditorSettingsStore.getState().updateAppearance({
        fontSize: 20,
        lineHeight: 2.1,
        contentWidth: 90,
        fontFamily: "serif",
        limitContentWidth: true,
      });
    });
    expect(document.documentElement.style.getPropertyValue("--sidra-prose-size")).toBe("20px");
    expect(document.documentElement.style.getPropertyValue("--sidra-prose-line-height")).toBe("2.1");
    expect(document.documentElement.style.getPropertyValue("--sidra-prose-max-width")).toBe("90ch");
    expect(document.documentElement.style.getPropertyValue("--sidra-font-prose")).toContain("Newsreader");

    // DocumentWorkbench respects readable var(--sidra-prose-max-width) and clears maxWidth on Wide
    const node: GraphPanelNode = {
      id: "doc-opt",
      name: "Typography Check",
      type: "file",
      parentId: null,
      depth: 0,
      content: "# Heading\n\nParagraph for spacing test.",
      tags: [],
    };
    await act(async () => {
      root.render(
        <AuthContext.Provider value={MOCK_AUTH_CONTEXT}>
          <DocumentWorkbench
            node={node}
            onClose={() => {}}
            onUpdate={() => {}}
            onDelete={() => {}}
          />
        </AuthContext.Provider>,
      );
    });
    const scrollInner = container.querySelector<HTMLElement>(
      '[data-testid="document-scroll-container"] > div',
    );
    expect(scrollInner?.style.maxWidth).toContain("--sidra-prose-max-width");

    await act(async () => {
      useEditorSettingsStore.getState().updateAppearance({ layoutWidth: "wide" });
    });
    expect(scrollInner?.style.maxWidth).toBe("");

    // Verify CM6 createEditorExtensions builds cleanly for toggled behavior/appearance/suggestions flags
    const [tabDisabledCount, tabEnabledCount] = [false, true].map((tabIndents) =>
      createEditorExtensions({
        mode: "live",
        settings: {
          appearance: {
            ...useEditorSettingsStore.getState().appearance,
            showLineNumbers: tabIndents,
          },
          behavior: {
            ...useEditorSettingsStore.getState().behavior,
            tabIndents,
            lineWrapping: tabIndents,
            spellcheck: tabIndents,
          },
          suggestions: {
            ...useEditorSettingsStore.getState().suggestions,
            properties: tabIndents,
          },
        },
        getSuggestSource: () => ({ files: [], tags: [] }),
        handlers: {},
        onChange: () => {},
      }).length,
    );
    expect(tabEnabledCount).toBeGreaterThan(tabDisabledCount);
  });
});
