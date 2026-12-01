import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ProtectedRoute } from "@/domains/auth/components/AuthProtectedRoute";
import {
  enableLocalGuestSession,
  isLocalGuestSessionActive,
  loadOnboardingRecord,
  loadSandboxDraft,
  resetLocalGuestStateForTesting,
  saveSandboxDraft,
} from "@/domains/auth/shared/utils/localGuestSession";
import { ONBOARDING_PERSONAS } from "@/domains/auth/shared/utils/onboardingPersonas";
import { unifiedConfigEngine } from "@/domains/settings/shared/api/configIndex";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { importPendingSandboxDraftIfNeeded } from "@/domains/workspace/shared/hooks/useVaultLifecycle";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import Landing from "@/pages/Landing";
import { LandingOnboardingModal } from "@/pages/LandingOnboardingModal";

const STABLE_AUTH = vi.hoisted(() => ({
  user: null,
  session: null,
  profile: null,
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

function setTextareaValue(textarea: HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
  setter?.call(textarea, value);
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

function ensureMatchMediaStub() {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

async function waitForSelector<T extends Element>(
  parent: ParentNode,
  selector: string,
  timeoutMs = 2500,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const el = parent.querySelector<T>(selector);
    if (el) return el;
    await act(async () => {
      await new Promise((r) => setTimeout(r, 25));
    });
  }
  const finalEl = parent.querySelector<T>(selector);
  if (!finalEl) {
    throw new Error(`Timed out waiting for selector: ${selector}`);
  }
  return finalEl;
}

describe("Wave 3C (v0.4.0): <65KB Landing Live Sandbox, Local-First Immediate Start & 5-Persona Intent Onboarding", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    ensureMatchMediaStub();
    if (typeof globalThis.ResizeObserver === "undefined") {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  beforeEach(() => {
    ensureMatchMediaStub();
    localStorage.clear();
    resetLocalGuestStateForTesting();
    unifiedConfigEngine.resetForTesting();
    useWorkspaceStore.setState({ activeGroupId: null, openTabs: [], activeTabId: null } as never);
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

  it("AC-1: renders In-Memory Live Sandbox on Landing (/), syncs [[wikilinks]] & 4 modes live with 0 network calls", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/auth" element={<div data-testid="auth-route" />} />
            <Route path="/editor" element={<div data-testid="editor-route" />} />
          </Routes>
        </MemoryRouter>,
      );
    });

    // Wait for lazy <LandingLiveSandbox /> Suspense resolution cleanly
    const sandboxRoot = await waitForSelector<HTMLElement>(
      container,
      '[data-testid="landing-live-sandbox"]',
    );

    // English-first default on / + live EN <-> ID toggle
    expect(container.textContent).toContain("Map Ideas, Claims & Mastery");
    expect(container.querySelector('[data-testid="landing-start-local-btn"]')).not.toBeNull();
    expect(sandboxRoot).not.toBeNull();

    // Edit note in memory -> live emergent node + tag + localStorage draft + 0 fetch calls
    const editor = container.querySelector<HTMLTextAreaElement>('[data-testid="sandbox-note-editor"]');
    expect(editor).not.toBeNull();
    await act(async () => {
      setTextareaValue(
        editor!,
        "# Core Thesis\n\nExplore [[Neural Plasticity]] with [[Supporting Evidence]].\n\n#neuroscience",
      );
    });

    const newNode = container.querySelector('[data-sandbox-node="Neural Plasticity"]');
    expect(newNode).not.toBeNull();
    expect(newNode?.getAttribute("data-sandbox-node-kind")).toBe("emergent");
    expect(container.querySelector('[data-sandbox-tag="neuroscience"]')).not.toBeNull();
    expect(loadSandboxDraft()?.content).toContain("[[Neural Plasticity]]");
    expect(fetchSpy).not.toHaveBeenCalled();

    // Switch through all 4 modes cleanly
    for (const mode of ["freeform", "atlas", "studio", "study"] as const) {
      const modeBtn = container.querySelector<HTMLButtonElement>(`[data-sandbox-mode-btn="${mode}"]`);
      expect(modeBtn).not.toBeNull();
      await act(async () => {
        modeBtn!.click();
      });
      expect(
        container.querySelector('[data-testid="sandbox-graph-preview"]')?.getAttribute("data-sandbox-active-mode"),
      ).toBe(mode);
    }

    // Study mode progress toggles cleanly without modifying Markdown
    const contentBeforeStudyToggle = editor!.value;
    const studyBtn = container.querySelector<HTMLButtonElement>('[data-sandbox-study-unit="sandbox-evidence"]');
    expect(studyBtn).not.toBeNull();
    await act(async () => {
      studyBtn!.click();
    });
    expect(studyBtn?.getAttribute("aria-pressed")).toBe("true");
    expect(editor!.value).toBe(contentBeforeStudyToggle);

    // Live EN -> ID switch works on Landing
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="landing-locale-id"]')?.click();
    });
    expect(container.textContent).toContain("Petakan Gagasan, Klaim & Penguasaan Ilmu");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("AC-2: allows unauthenticated access to allowLocalGuest routes (/editor) only when localGuestSession is active while keeping /profile gated", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter key="auth-gate" initialEntries={["/editor"]}>
          <Routes>
            <Route path="/auth" element={<div data-testid="auth-redirected">Auth</div>} />
            <Route
              path="/editor"
              element={
                <ProtectedRoute allowLocalGuest>
                  <div data-testid="local-editor-child">Workspace Ready</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>,
      );
    });

    // Without guest mode -> redirected to /auth
    expect(container.querySelector('[data-testid="auth-redirected"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="local-editor-child"]')).toBeNull();

    // With Local Vault guest mode -> allowed on /editor, STILL blocked on non-guest routes like /profile
    enableLocalGuestSession();
    await act(async () => {
      root.render(
        <MemoryRouter key="guest-editor" initialEntries={["/editor"]}>
          <Routes>
            <Route path="/auth" element={<div data-testid="auth-redirected">Auth</div>} />
            <Route
              path="/editor"
              element={
                <ProtectedRoute allowLocalGuest>
                  <div data-testid="local-editor-child">Workspace Ready</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>,
      );
    });
    expect(container.querySelector('[data-testid="local-editor-child"]')).not.toBeNull();

    await act(async () => {
      root.render(
        <MemoryRouter key="profile-gate" initialEntries={["/profile"]}>
          <Routes>
            <Route path="/auth" element={<div data-testid="profile-auth-redirected">Auth</div>} />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <div data-testid="profile-child">Profile</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>,
      );
    });
    expect(container.querySelector('[data-testid="profile-auth-redirected"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="profile-child"]')).toBeNull();
  });

  it("AC-3: renders 5 non-technical personas in <90s Intent Onboarding and creates Local Vault + Interface Profile + carries over Sandbox draft", async () => {
    saveSandboxDraft({
      title: "My Sandbox Thesis",
      content: "# My Sandbox Thesis\n\nSaved from landing sandbox [[Reference Note]].",
      mode: "atlas",
    });

    expect(ONBOARDING_PERSONAS.map((p) => [p.id, p.interfaceProfile, p.workspaceMode])).toEqual([
      ["writer", "minimal", "studio"],
      ["researcher", "balanced", "atlas"],
      ["teacher", "balanced", "study"],
      ["self_learner", "minimal", "study"],
      ["pkm_power_user", "pro", "freeform"],
    ]);

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route
              path="/"
              element={
                <LandingOnboardingModal
                  open={true}
                  onOpenChange={() => {}}
                  initialPersonaId="self_learner"
                />
              }
            />
            <Route path="/editor" element={<div data-testid="onboarded-editor">Launched!</div>} />
          </Routes>
        </MemoryRouter>,
      );
    });

    const dialog = document.body.querySelector('[data-testid="intent-onboarding-dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog!.querySelectorAll("[data-onboarding-persona]")).toHaveLength(5);
    // Zero internal developer jargon in onboarding UI
    expect(dialog!.textContent).not.toMatch(/\b(Zod|DAG|Solver|Config v4|RLS)\b/i);

    // Self-Learner exposes Study / Freeform choice
    const freeformChoice = dialog!.querySelector<HTMLButtonElement>('[data-testid="self-learner-mode-freeform"]');
    expect(freeformChoice).not.toBeNull();
    await act(async () => {
      freeformChoice!.click();
    });

    // Pick Researcher (Balanced + Atlas), launch Local Vault without account
    const researcherCard = dialog!.querySelector<HTMLButtonElement>('[data-onboarding-persona="researcher"]');
    expect(researcherCard).not.toBeNull();
    await act(async () => {
      researcherCard!.click();
    });

    const launchBtn = dialog!.querySelector<HTMLButtonElement>('[data-testid="onboarding-launch-btn"]');
    expect(launchBtn).not.toBeNull();
    await act(async () => {
      launchBtn!.click();
    });
    await waitForSelector(container, '[data-testid="onboarded-editor"]');

    expect(isLocalGuestSessionActive()).toBe(true);
    expect(useUserPreferencesStore.getState().preferences.interfaceProfile).toBe("balanced");
    expect(useSidraConfigStore.getState().manifest.mode.primary_mode).toBe("atlas");
    expect(loadOnboardingRecord()?.personaId).toBe("researcher");
    expect(container.querySelector('[data-testid="onboarded-editor"]')).not.toBeNull();

    const activeVault = getVaultManager().getActiveVault();
    expect(activeVault).not.toBeNull();
    expect(activeVault!.cloudSync).toBe(false);
    const notes = activeVault!.graphService.getGraphData().nodes;
    expect(notes.some((n) => n.name === "My Sandbox Thesis")).toBe(true);
    expect(notes.some((n) => n.name === "Bukti Pendukung")).toBe(true);
  });

  it("AC-4: preserves Local Vault and unimported Sandbox drafts cleanly when signing in later", async () => {
    const vm = getVaultManager();
    await vm.initialize();
    const localVaultId = await vm.createCloudVault("Offline Study Notes", false);
    const existingVault = vm.getVault(localVaultId)!;
    existingVault.graphService.setNode({
      id: "local-note-1",
      name: "Pre-Login Study Note",
      content: "# Study Note\n\nExisting local knowledge.",
      type: "file",
      parentId: null,
      depth: 0,
      tags: ["local"],
    });
    existingVault.graphService.finalizeGraph();

    saveSandboxDraft({
      title: "Draft Written Before Login",
      content: "# Draft Written Before Login\n\nStill preserved after sign-in.",
      mode: "studio",
    });

    const imported = await importPendingSandboxDraftIfNeeded(vm);
    expect(imported).toBe(true);
    expect(loadSandboxDraft()?.importedIntoVaultId).toBe(localVaultId);

    const nodes = vm.getVault(localVaultId)!.graphService.getGraphData().nodes;
    expect(nodes.some((n) => n.name === "Pre-Login Study Note")).toBe(true);
    expect(nodes.some((n) => n.name === "Draft Written Before Login")).toBe(true);

    // Calling again after login is idempotent (no duplicates created)
    const secondPass = await importPendingSandboxDraftIfNeeded(vm);
    expect(secondPass).toBe(false);
    expect(nodes.filter((n) => n.name === "Draft Written Before Login")).toHaveLength(1);
  });
});
