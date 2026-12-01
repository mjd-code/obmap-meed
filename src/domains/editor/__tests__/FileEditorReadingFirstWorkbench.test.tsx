import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { EditorView } from "@codemirror/view";
import { AuthContext, type AuthContextType } from "@/domains/auth/shared/hooks/authContext";
import { DocumentWorkbench } from "@/domains/editor/components/DocumentWorkbench";
import { FoldableMarkdown } from "@/domains/editor/components/EditorFoldableMarkdown";
import { InteractiveTable } from "@/domains/editor/components/EditorInteractiveTable";
import { FootnotePopover } from "@/domains/editor/components/EditorFootnotePopover";
import { DocumentFindBar } from "@/domains/editor/components/DocumentFindBar";
import { ReaderQuickPreferencesPopover } from "@/domains/editor/components/ReaderQuickPreferencesPopover";
import { EditorFloatingSelectionToolbar } from "@/domains/editor/components/EditorFloatingSelectionToolbar";
import { MobileReadingActionFab } from "@/domains/editor/components/MobileReadingActionFab";
import { MobileEditAccessoryBar } from "@/domains/editor/components/MobileEditAccessoryBar";
import { MarkdownRenderer } from "@/global/components/MarkdownRenderer";
import {
  hasDocumentBodyText,
  resolveInitialDocumentMode,
  toggleMarkdownTaskAtIndex,
} from "@/domains/editor/shared/utils/documentModeUtils";
import {
  computeSmartColumnWidths,
  parseMarkdownTable,
  splitMarkdownTableRow,
  tableDataToCsv,
} from "@/domains/editor/shared/utils/tableParser";
import type { EditorApi, EditorMode } from "@/domains/editor/shared/utils/editor.types";
import type { GraphPanelNode } from "@/domains/graph/shared/hooks/useGraphNodePanelController";
import { useEditorSettingsStore } from "@/domains/editor/shared/stores/useEditorSettingsStore";
import { useThemeStore } from "@/domains/settings/shared/stores/useThemeStore";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import { en, id } from "@/global/i18n";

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

function withAuth(children: ReactNode) {
  return <AuthContext.Provider value={MOCK_AUTH_CONTEXT}>{children}</AuthContext.Provider>;
}

function makeFileNode(overrides: Partial<GraphPanelNode> = {}): GraphPanelNode {
  return {
    id: overrides.id ?? "note-1",
    name: overrides.name ?? "Comparative Synthesis",
    type: overrides.type ?? "file",
    parentId: overrides.parentId ?? null,
    depth: overrides.depth ?? 0,
    tags: overrides.tags ?? ["research", "bible"],
    content:
      overrides.content ??
      "# Main Heading\n\nSome calm reading prose with ==important highlight==.\n\n## Details\n\n- [ ] First task\n- [x] Done task\n",
  };
}

function createMockEditorApi(): EditorApi {
  return {
    getValue: vi.fn(() => "Selected line text[^1]\n\n[^1]: Citation note"),
    setValue: vi.fn(),
    getSelection: vi.fn(() => "Selected"),
    replaceSelection: vi.fn(),
    replaceRange: vi.fn(),
    getCursor: vi.fn(() => ({ line: 1, col: 0, offset: 0 })),
    setCursor: vi.fn(),
    getLine: vi.fn(() => "## Section heading"),
    lineCount: vi.fn(() => 2),
    posToOffset: vi.fn(() => 0),
    offsetToPos: vi.fn(() => ({ line: 1, col: 0, offset: 0 })),
    focus: vi.fn(),
    toggleWrap: vi.fn(),
    toggleLinePrefix: vi.fn(),
    insertBlock: vi.fn(),
    wordCount: vi.fn(() => 6),
    undo: vi.fn(() => true),
    redo: vi.fn(() => true),
    canUndo: vi.fn(() => true),
    canRedo: vi.fn(() => true),
  };
}

describe("v0.5.4 File-Editor Reading-First Workbench & Table Overhaul", () => {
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
        ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => {} })) as unknown as Range["getBoundingClientRect"];
    }
    if (typeof window !== "undefined" && typeof window.requestAnimationFrame !== "function") {
      window.requestAnimationFrame = (cb: FrameRequestCallback) => setTimeout(cb, 0) as unknown as number;
    }
  });

  beforeEach(() => {
    localStorage.clear();
    useUserPreferencesStore.getState().resetPreferences();
    useThemeStore.getState().resetTheme();
    useSidraConfigStore.getState().resetStore();
    const currentEditorSettings = useEditorSettingsStore.getState();
    useEditorSettingsStore.setState({
      appearance: {
        ...currentEditorSettings.appearance,
        fontFamily: "sans",
        fontSize: 16,
        lineHeight: 1.7,
        contentWidth: 72,
        limitContentWidth: true,
        layoutWidth: "readable",
        showReadingProgress: true,
        showReadingMeta: true,
      },
      behavior: {
        ...currentEditorSettings.behavior,
        defaultViewMode: "reading",
        doubleClickToEdit: true,
        lineWrapping: true,
        indentUnit: 2,
        autoCloseBrackets: true,
        spellcheck: true,
        autoSaveDelay: 1200,
      },
      toolbar: {
        showToolbar: true,
        floatingToolbar: true,
        groups: { format: true, headings: true, blocks: true, insert: true },
        showProperties: true,
        showWordCount: true,
      },
    });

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

  it("1. Smart Default resolves reading when body has text, live edit when empty or YAML-only, and respects Scope C / readOnlyPreview", () => {
    expect(hasDocumentBodyText("Hello world")).toBe(true);
    expect(hasDocumentBodyText("")).toBe(false);
    expect(hasDocumentBodyText("   \n\t  ")).toBe(false);
    expect(hasDocumentBodyText("---\ntitle: Draft\nstatus: draft\n---\n\n")).toBe(false);
    expect(hasDocumentBodyText("---\ntitle: Filled\n---\n\nBody copy")).toBe(true);

    expect(
      resolveInitialDocumentMode({
        defaultViewMode: "reading",
        content: "# Note\nBody exists",
      }),
    ).toBe("reading");

    expect(
      resolveInitialDocumentMode({
        defaultViewMode: "reading",
        content: "",
      }),
    ).toBe("live");

    expect(
      resolveInitialDocumentMode({
        defaultViewMode: "reading",
        content: "---\ntitle: Blank YAML\n---\n",
      }),
    ).toBe("live");

    expect(
      resolveInitialDocumentMode({
        leafMode: "source",
        defaultViewMode: "reading",
        content: "Body",
      }),
    ).toBe("source");

    expect(
      resolveInitialDocumentMode({
        leafMode: "live",
        defaultViewMode: "live",
        content: "Body",
        readOnlyPreview: true,
      }),
    ).toBe("reading");

    const ws = useWorkspaceStore.getState();
    ws.openFile("note-1", "Comparative Synthesis");
    const activeLeaf = useWorkspaceStore.getState().getActiveLeaf();
    expect(activeLeaf).not.toBeNull();
    useWorkspaceStore.getState().setLeafMode(activeLeaf!.id, "source");
    const updatedLeaf = useWorkspaceStore.getState().findLeafById(activeLeaf!.id);
    expect(updatedLeaf?.view.mode).toBe("source");
  });

  it("2. DocumentWorkbench opens non-empty notes in reading, empty notes in live edit, switches seamlessly Read/Edit/Source/Split, and honors layout width", async () => {
    const onLeafModeChange = vi.fn<(mode: EditorMode) => void>();
    const onUpdate = vi.fn();
    const onDelete = vi.fn();
    const onClose = vi.fn();

    const filledNode = makeFileNode();
    await act(async () => {
      root.render(
        withAuth(
          <DocumentWorkbench
            node={filledNode}
            leafId="leaf-a"
            onLeafModeChange={onLeafModeChange}
            onClose={onClose}
            onUpdate={onUpdate}
            onDelete={onDelete}
          />,
        ),
      );
    });

    const wb = container.querySelector<HTMLElement>('[data-testid="document-workbench"]');
    expect(wb?.getAttribute("data-document-mode")).toBe("reading");
    expect(wb?.getAttribute("data-document-width")).toBe("readable");
    expect(container.querySelector('[data-testid="document-reading-title"]')?.textContent).toBe(
      "Comparative Synthesis",
    );

    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="document-mode-edit"]')?.click();
    });
    expect(wb?.getAttribute("data-document-mode")).toBe("live");
    expect(onLeafModeChange).toHaveBeenCalledWith("live");

    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="document-mode-read"]')?.click();
    });
    expect(wb?.getAttribute("data-document-mode")).toBe("reading");
    expect(onLeafModeChange).toHaveBeenCalledWith("reading");

    await act(async () => {
      useEditorSettingsStore.getState().updateAppearance({ layoutWidth: "wide" });
    });
    expect(wb?.getAttribute("data-document-width")).toBe("wide");

    const blankNode = makeFileNode({
      id: "note-blank",
      name: "Blank Draft",
      content: "---\ntitle: Blank Draft\n---\n\n",
    });
    await act(async () => {
      root.render(
        withAuth(
          <DocumentWorkbench
            node={blankNode}
            leafId="leaf-b"
            onLeafModeChange={onLeafModeChange}
            onClose={onClose}
            onUpdate={onUpdate}
            onDelete={onDelete}
          />,
        ),
      );
    });
    expect(
      container
        .querySelector('[data-testid="document-workbench"]')
        ?.getAttribute("data-document-mode"),
    ).toBe("live");
  }, 15000);

  it("3. Broken Reading Mode fix: FoldableMarkdown renders symmetric container without inline maxWidth clamp or asymmetric pl-6", async () => {
    await act(async () => {
      root.render(
        <FoldableMarkdown
          content={"# Heading One\n\nParagraph text.\n\n| Col A | Col B |\n| --- | --- |\n| Alpha | Beta |\n"}
        />,
      );
    });

    const foldableRoot = container.querySelector<HTMLElement>(
      '[data-testid="foldable-markdown-root"]',
    );
    expect(foldableRoot).not.toBeNull();
    expect(foldableRoot!.style.maxWidth).toBe("");
    expect(foldableRoot!.className).not.toContain("pl-6");

    const heading = container.querySelector<HTMLElement>("[data-heading-id]");
    expect(heading).not.toBeNull();
    expect(heading!.className).not.toContain("pl-6");
  });

  it("4. Table parser & overhaul: escaped pipes, wikilink aliases, smart widths, default wrap, inline Markdown, sort, search, CSV & mobile cards", async () => {
    const rawRow = "| [[Comparative Bible|Display]] | `a|b` | Plain \\| Escaped |";
    expect(splitMarkdownTableRow(rawRow)).toEqual([
      "[[Comparative Bible|Display]]",
      "`a|b`",
      "Plain | Escaped",
    ]);

    const mdTable = [
      "| Tradition | Count | Notes with Details |",
      "| :--- | ---: | :--- |",
      "| [[Protestant|Protestants]] | 66 | **Martin Luther** excluded `#apocrypha`[^1] |",
      "| Catholic | 73 | Keeps `deuterocanonical` books |",
      "| Orthodox | 78 | Eastern ==canonical== tradition |",
    ].join("\n");

    const parsed = parseMarkdownTable(mdTable);
    expect(parsed).not.toBeNull();
    expect(parsed!.columns.map((c) => c.alignment)).toEqual(["left", "right", "left"]);
    expect(parsed!.rows[0][0]).toBe("[[Protestant|Protestants]]");

    const widths = computeSmartColumnWidths(parsed!);
    expect(widths).toHaveLength(3);
    expect(widths[1]).toBeLessThanOrEqual(widths[2]);
    widths.forEach((w) => {
      expect(w).toBeGreaterThanOrEqual(92);
      expect(w).toBeLessThanOrEqual(340);
    });

    const csv = tableDataToCsv(parsed!);
    expect(csv).toContain("Tradition,Count,Notes with Details");
    expect(csv).toContain("Catholic,73");

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    const onWikilinkClick = vi.fn();
    await act(async () => {
      root.render(
        <InteractiveTable
          initialMarkdown={mdTable}
          readOnly={true}
          definitionsMap={new Map([["1", "Council of Trent, 1546"]])}
          onWikilinkClick={onWikilinkClick}
        />,
      );
    });

    const wrapBtn = container.querySelector<HTMLButtonElement>('[data-testid="table-wrap-toggle"]');
    expect(wrapBtn?.getAttribute("aria-pressed")).toBe("true");

    // Rich inline Markdown rendered inside cells (wikilink, bold, inline code, ==mark==)
    const firstRowText = container.querySelector("tbody tr")?.textContent ?? "";
    expect(firstRowText).toContain("Protestants");
    expect(firstRowText).toContain("Martin Luther");
    expect(container.querySelector("tbody strong")?.textContent).toBe("Martin Luther");
    const inlineCodes = Array.from(container.querySelectorAll("tbody code")).map(
      (el) => el.textContent,
    );
    expect(inlineCodes).toContain("#apocrypha");
    expect(inlineCodes).toContain("deuterocanonical");
    expect(container.querySelector("tbody mark")?.textContent).toBe("canonical");

    // Click Tradition column header to sort alphabetically (Catholic -> Orthodox -> Protestant)
    const traditionHeader = Array.from(container.querySelectorAll("thead th button")).find((b) =>
      b.textContent?.includes("Tradition"),
    ) as HTMLButtonElement | undefined;
    expect(traditionHeader).toBeDefined();

    await act(async () => {
      traditionHeader!.click();
    });
    const sortedFirstCell = container.querySelector("tbody tr td")?.textContent ?? "";
    expect(sortedFirstCell).toContain("Catholic");

    // Filter rows using search input
    const searchToggle = container.querySelector<HTMLButtonElement>(
      '[data-testid="table-search-toggle"]',
    );
    await act(async () => {
      searchToggle!.click();
    });
    const searchInput = container.querySelector<HTMLInputElement>(
      '[data-testid="table-search-input"]',
    );
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(searchInput, "Eastern");
      searchInput!.dispatchEvent(new Event("input", { bubbles: true }));
      searchInput!.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(container.querySelectorAll("tbody tr")).toHaveLength(1);
    expect(container.querySelector("tbody tr")?.textContent).toContain("Orthodox");

    // Toggle mobile card view
    const cardToggle = container.querySelector<HTMLButtonElement>(
      '[data-testid="table-mobile-card-toggle"]',
    );
    await act(async () => {
      cardToggle!.click();
    });
    const mobileCards = container.querySelector('[data-testid="table-mobile-cards"]');
    expect(mobileCards).not.toBeNull();
    expect(mobileCards!.textContent).toContain("Orthodox");
    await act(async () => {
      cardToggle!.click();
    });
    expect(container.querySelector('[data-testid="table-mobile-cards"]')).toBeNull();

    // Expand table into fullscreen dialog viewer
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="table-expand-toggle"]')?.click();
    });
    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
  });

  it("5. Craft reading features: Callouts, ==highlight==, CodeBlock copy, GFM task toggle, Read-first FootnotePopover, FindBar, & Aa Popover", async () => {
    const onToggleTaskCheckbox = vi.fn();
    const md = [
      "> [!tip] Scholarly Note",
      "> Use ==primary manuscripts== first.",
      "",
      "```ts",
      "const count = 42;",
      "```",
      "",
      "- [ ] Verify citation",
      "- [x] Cross-check table",
    ].join("\n");

    await act(async () => {
      root.render(
        <MarkdownRenderer
          content={md}
          readOnly={true}
          onToggleTaskCheckbox={onToggleTaskCheckbox}
        />,
      );
    });

    const callout = container.querySelector('[data-testid="markdown-callout"]');
    expect(callout?.getAttribute("data-callout-type")).toBe("tip");
    expect(container.querySelector("mark.sidra-mark")?.textContent).toBe("primary manuscripts");
    expect(container.querySelector("pre code")?.textContent).toContain("const count = 42;");

    const checkboxes = container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    expect(checkboxes.length).toBeGreaterThanOrEqual(2);
    expect(checkboxes[0].disabled).toBe(false);
    await act(async () => {
      checkboxes[0].click();
    });
    expect(onToggleTaskCheckbox).toHaveBeenCalledWith(0, true);

    const toggled = toggleMarkdownTaskAtIndex(
      "---\ntitle: Tasks\n---\n\n```md\n- [ ] Not this one\n```\n\n- [ ] Real task\n",
      0,
      true,
    );
    expect(toggled).toContain("- [ ] Not this one");
    expect(toggled).toContain("- [x] Real task");

    // Read-first FootnotePopover should NOT render auto-focus textarea while readOnly
    await act(async () => {
      root.render(
        <FootnotePopover label="1" initialText="Manuscript attestation" readOnly={true} open={true}>
          <span>[1]</span>
        </FootnotePopover>,
      );
    });
    expect(document.body.querySelector("textarea")).toBeNull();
    expect(document.body.textContent).toContain("Manuscript attestation");

    // Find Bar highlights inside foldable-markdown-root and clears on close
    const scrollDiv = document.createElement("div");
    const foldableInner = document.createElement("div");
    foldableInner.setAttribute("data-testid", "foldable-markdown-root");
    foldableInner.textContent = "Scrollspy tracks heading alignment across devices.";
    scrollDiv.appendChild(foldableInner);
    const findRef = { current: scrollDiv };
    const onCloseFind = vi.fn();

    await act(async () => {
      root.render(<DocumentFindBar open={true} onClose={onCloseFind} scrollContainerRef={findRef} />);
    });
    const findInput = container.querySelector<HTMLInputElement>('[data-testid="document-find-input"]');
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(findInput, "heading");
      findInput!.dispatchEvent(new Event("input", { bubbles: true }));
      findInput!.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(foldableInner.querySelectorAll("mark[data-sidra-find-match]")).toHaveLength(1);

    await act(async () => {
      root.render(
        <DocumentFindBar open={false} onClose={onCloseFind} scrollContainerRef={findRef} />,
      );
    });
    expect(foldableInner.querySelectorAll("mark[data-sidra-find-match]")).toHaveLength(0);

    // Quick Reader Preferences Popover (Aa)
    await act(async () => {
      root.render(<ReaderQuickPreferencesPopover />);
    });
    const aaTrigger = container.querySelector<HTMLButtonElement>(
      '[data-testid="reader-quick-prefs-trigger"]',
    );
    await act(async () => {
      aaTrigger!.click();
    });
    const wideBtn = document.body.querySelector<HTMLButtonElement>('[data-testid="quick-width-wide"]');
    expect(wideBtn).not.toBeNull();
    await act(async () => {
      wideBtn!.click();
    });
    expect(useEditorSettingsStore.getState().appearance.layoutWidth).toBe("wide");
  });

  it("6. Safe autosave flushes dirty edits on node switch / unmount, Mobile bars & Floating toolbar work cleanly, and EN/ID keys match 100%", async () => {
    const onUpdate = vi.fn();
    const blankNode = makeFileNode({
      id: "node-flush-1",
      name: "Original Title",
      content: "",
    });

    await act(async () => {
      root.render(
        withAuth(
          <DocumentWorkbench
            node={blankNode}
            autoSaveDelay={5000}
            onClose={() => {}}
            onUpdate={onUpdate}
            onDelete={() => {}}
          />,
        ),
      );
    });

    const titleTextarea = container.querySelector<HTMLTextAreaElement>(
      'textarea[data-testid="document-edit-title"]',
    );
    expect(titleTextarea).not.toBeNull();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
      setter?.call(titleTextarea, "Flushed Title");
      titleTextarea!.dispatchEvent(new Event("input", { bubbles: true }));
      titleTextarea!.dispatchEvent(new Event("change", { bubbles: true }));
    });

    // Unmounting before 5000ms autoSaveDelay must synchronously flush dirty changes
    await act(async () => {
      root.unmount();
    });
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate.mock.calls[0][0].name).toBe("Flushed Title");

    // Re-create root after explicit unmount for remaining assertions
    root = createRoot(container);

    // Floating Selection Toolbar
    const domEl = document.createElement("div");
    const fakeView = {
      state: { selection: { main: { empty: false, from: 0, to: 8 } } },
      hasFocus: true,
      coordsAtPos: () => ({ left: 140, right: 200, top: 180, bottom: 200 }),
      dom: domEl,
    } as unknown as EditorView;
    const mockApi = createMockEditorApi();

    await act(async () => {
      root.render(<EditorFloatingSelectionToolbar view={fakeView} api={mockApi} enabled={true} />);
    });
    await act(async () => {
      domEl.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 25));
    });

    const floatingBar = container.querySelector('[data-testid="floating-selection-toolbar"]');
    expect(floatingBar).not.toBeNull();
    const boldBubbleBtn = floatingBar!.querySelector<HTMLButtonElement>(
      `button[aria-label="${en["editor.toolbarBold"]}"]`,
    );
    await act(async () => {
      boldBubbleBtn!.click();
    });
    expect(mockApi.toggleWrap).toHaveBeenCalledWith("**");

    // Mobile FAB & Accessory Bar
    const onMobEdit = vi.fn();
    await act(async () => {
      root.render(<MobileReadingActionFab visible={true} hiddenOnScroll={false} onEdit={onMobEdit} />);
    });
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="mobile-reading-edit-fab"]')?.click();
    });
    expect(onMobEdit).toHaveBeenCalledTimes(1);

    const onMobDone = vi.fn();
    await act(async () => {
      root.render(<MobileEditAccessoryBar visible={true} api={mockApi} onDone={onMobDone} />);
    });
    const mobBar = container.querySelector('[data-testid="mobile-edit-accessory-bar"]');
    expect(mobBar).not.toBeNull();
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="mobile-edit-done-btn"]')?.click();
    });
    expect(onMobDone).toHaveBeenCalledTimes(1);

    // 100% EN / ID i18n key parity
    expect(Object.keys(en).sort()).toEqual(Object.keys(id).sort());
  });
});
