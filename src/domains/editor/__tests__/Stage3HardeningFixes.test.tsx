import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthContextType } from "@/domains/auth/shared/hooks/authContext";
import { CommandPalette } from "@/domains/settings/components/SettingsCommandPalette";
import { useThemeStore } from "@/domains/settings/shared/stores/useThemeStore";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import {
  defaultGraphConfig,
  mergeGraphConfig,
  useGraphStore,
} from "@/domains/graph/shared/stores/useGraphStore";
import { buildTheme } from "@/domains/graph/shared/utils/theme";
import { drawNode } from "@/domains/graph/shared/utils/drawNode";
import { drawLink } from "@/domains/graph/shared/utils/drawLink";
import { contrastRatio, isDarkSurface } from "@/global/utils/color-engine";
import { WorkspaceShell } from "@/domains/workspace/WorkspaceOrchestrator";
import "@/domains/workspace/components/WorkspaceMarkdownLeaf";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import { useNodeStore, useUIStore, useVaultStore } from "@/global/stores";
import { setMobileEditorEditing } from "@/global/hooks/useVisualViewport";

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

function createCanvasSpyCtx() {
  const fillStyles: string[] = [];
  const strokeStyles: string[] = [];
  const ctx = {
    canvas: { width: 800, height: 600 },
    font: "",
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    globalAlpha: 1,
    shadowColor: "",
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    textAlign: "left",
    textBaseline: "alphabetic",
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    bezierCurveTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    arcTo: vi.fn(),
    rect: vi.fn(),
    roundRect: vi.fn(),
    fill: vi.fn(() => {
      fillStyles.push(String(ctx.fillStyle));
    }),
    stroke: vi.fn(() => {
      strokeStyles.push(String(ctx.strokeStyle));
    }),
    fillText: vi.fn(),
    setLineDash: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 6.5 })),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
  } as unknown as CanvasRenderingContext2D;
  return { ctx, fillStyles, strokeStyles };
}

describe("Tahap 3: First-click edit toggle, Light Mode Canvas, Mobile IME & Command Palette", () => {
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
    if (typeof globalThis.Path2D === "undefined") {
      globalThis.Path2D = class {} as unknown as typeof Path2D;
    }
    Element.prototype.scrollIntoView = vi.fn();
  });

  beforeEach(() => {
    localStorage.clear();
    useThemeStore.getState().resetTheme();
    useSidraConfigStore.getState().resetStore();
    useUIStore.getState().reset();
    useGraphStore.getState().resetConfig();
    useVaultStore.getState().reset();
    useWorkspaceStore.getState().loadVaultLayout(null);
    setMobileEditorEditing(false);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    setMobileEditorEditing(false);
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it("1. Clicking document-mode-edit inside WorkspaceShell with unpinned sidebars open switches reading -> live on the FIRST click", async () => {
    const indexNode = {
      id: "index-md",
      name: "Index",
      type: "file" as const,
      parentId: null,
      depth: 0,
      tags: [],
      content: "# Index\n\nWelcome to your knowledge base.",
    };
    useNodeStore.setState({ nodes: [indexNode], selectedNode: indexNode });
    useWorkspaceStore.getState().openFile(indexNode.id, indexNode.name);
    // Open unpinned right sidebar (simulates default ModeContract dock open on mount)
    useUIStore.getState().setRightSidebarPinned(false);
    useUIStore.getState().setRightSidebarOpen(true);

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/editor"]}>
          <AuthContext.Provider value={MOCK_AUTH}>
            <WorkspaceShell />
          </AuthContext.Provider>
        </MemoryRouter>,
      );
    });

    // Wait for lazy MarkdownLeaf chunk & Suspense boundary resolution
    for (let i = 0; i < 40; i += 1) {
      if (container.querySelector('[data-testid="document-mode-edit"]')) break;
      await act(async () => {
        await new Promise((r) => setTimeout(r, 50));
      });
    }

    const wb = container.querySelector<HTMLElement>('[data-testid="document-workbench"]');
    const editBtn = container.querySelector<HTMLButtonElement>('[data-testid="document-mode-edit"]');
    expect(wb?.getAttribute("data-document-mode")).toBe("reading");
    expect(editBtn).not.toBeNull();

    await act(async () => {
      editBtn!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
      editBtn!.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true }));
      editBtn!.click();
    });

    expect(wb?.getAttribute("data-document-mode")).toBe("live");
  });

  it("2. Daylight Paper (Light Mode) renders bright Canvas cards with dark high-contrast text even with legacy config", () => {
    useThemeStore.getState().setPreset("daylight-paper");

    const migrated = mergeGraphConfig({
      version: 2,
      nodes: {
        ...defaultGraphConfig.nodes,
        labelColor: "hsl(0, 0%, 100%)",
        labelBackgroundColor: "hsl(0, 0%, 0%)",
      },
    });
    expect(migrated.version).toBe(3);
    expect(migrated.nodes.labelColor).toBe("");
    expect(migrated.nodes.labelBackgroundColor).toBe("");

    // Even if unmigrated legacy values are passed directly to buildTheme, light mode stays bright
    const theme = buildTheme({
      ...migrated,
      nodes: {
        ...migrated.nodes,
        labelColor: "hsl(0, 0%, 100%)",
        labelBackgroundColor: "hsl(0, 0%, 0%)",
      },
    });
    expect(theme.isDark).toBe(false);
    expect(isDarkSurface(theme.labelBackground)).toBe(false);
    expect(isDarkSurface(theme.label)).toBe(true);
    expect(contrastRatio(theme.label, theme.labelBackground)).toBeGreaterThanOrEqual(4.5);

    const nodeSpy = createCanvasSpyCtx();
    const sampleNode = {
      id: "n1",
      name: "Daylight Card",
      type: "file" as const,
      parentId: null,
      depth: 0,
      tags: [],
      content: "Body",
      childCount: 0,
      x: 100,
      y: 100,
    };
    drawNode(nodeSpy.ctx, sampleNode, {
      theme,
      zoom: 1,
      selected: false,
      hovered: false,
      dimmed: false,
      collapsed: false,
      isRoot: true,
      showLabels: true,
      labelThreshold: 0.5,
      preserveDetail: false,
      config: migrated.nodes,
    });
    expect(nodeSpy.fillStyles.length).toBeGreaterThan(0);
    expect(isDarkSurface(nodeSpy.fillStyles[0])).toBe(false);

    const linkSpy = createCanvasSpyCtx();
    drawLink(linkSpy.ctx, sampleNode, { ...sampleNode, id: "n2", x: 300, y: 120 }, {
      mode: "mindmap",
      theme: { ...theme, labelBackground: "" },
      color: "#0f766e",
      width: 2,
      opacity: 0.8,
      dash: [],
      dimmed: false,
      showArrow: true,
      arrowLength: 8,
      arrowRelPos: 1,
      curvature: 0.25,
      curveRotation: 0,
      particles: 0,
      particleWidth: 3,
      particleColor: "#0f766e",
      particleProgress: 0,
      zoom: 1,
      preserveDetail: false,
      metricOf: () => ({ width: 120, height: 34 }),
      relationshipLabel: "supports",
    });
    expect(linkSpy.fillStyles.some((c) => !isDarkSurface(c))).toBe(true);
  });

  it("3. Mobile (<640px) IME compact mode hides bottom TabBar & StatusBar while keeping MobileEditAccessoryBar", async () => {
    Object.defineProperty(window, "innerWidth", { value: 375, configurable: true, writable: true });
    Object.defineProperty(window, "innerHeight", { value: 667, configurable: true, writable: true });
    const mockVv = new EventTarget() as VisualViewport & EventTarget;
    Object.defineProperties(mockVv, {
      height: { value: 380, configurable: true },
      width: { value: 375, configurable: true },
      scale: { value: 1, configurable: true },
    });
    Object.defineProperty(window, "visualViewport", {
      value: mockVv,
      configurable: true,
      writable: true,
    });

    const inactiveReadNode = {
      id: "mob-inactive-read",
      name: "Inactive Reading Note",
      type: "file" as const,
      parentId: null,
      depth: 0,
      tags: [],
      content: "# Inactive Note\n\nStill in reading mode.",
    };
    const noteNode = {
      id: "mob-note",
      name: "Mobile Note",
      type: "file" as const,
      parentId: null,
      depth: 0,
      tags: [],
      content: "Hello mobile",
    };
    useNodeStore.setState({ nodes: [inactiveReadNode, noteNode], selectedNode: noteNode });
    useWorkspaceStore.getState().openFile(inactiveReadNode.id, inactiveReadNode.name);
    useWorkspaceStore.getState().openFile(noteNode.id, noteNode.name);
    const activeLeaf = useWorkspaceStore.getState().getActiveLeaf()!;
    useWorkspaceStore.getState().setLeafMode(activeLeaf.id, "live");

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/editor"]}>
          <AuthContext.Provider value={MOCK_AUTH}>
            <WorkspaceShell />
          </AuthContext.Provider>
        </MemoryRouter>,
      );
    });

    for (let i = 0; i < 40; i += 1) {
      if (container.querySelector('[data-testid="mobile-edit-accessory-bar"]')) break;
      await act(async () => {
        await new Promise((r) => setTimeout(r, 50));
      });
    }

    expect(document.documentElement.getAttribute("data-mobile-ime-open")).toBe("true");
    expect(container.querySelector('[data-testid="mobile-edit-accessory-bar"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="workspace-tab-bar"]')).toBeNull();
    expect(container.querySelector('[data-statusbar-position="bottom"]')).toBeNull();
  });

  it("4. CommandPalette search input applies pr-10 so placeholder never overlaps the close X button", async () => {
    await act(async () => {
      root.render(<CommandPalette />);
    });
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }),
      );
    });

    const input = document.body.querySelector<HTMLInputElement>("[cmdk-input]");
    expect(input).not.toBeNull();
    expect(input?.className).toContain("pr-10");
  });
});
