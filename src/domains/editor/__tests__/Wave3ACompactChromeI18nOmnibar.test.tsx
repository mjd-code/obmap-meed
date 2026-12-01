import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/global/ui/tooltip";
import { HelpHint } from "@/global/components/HelpHint";
import { en, id } from "@/global/i18n";
import { useNodeStore } from "@/global/stores";
import { setActiveEditor } from "@/global/utils/activeEditor";
import type { EditorApi } from "@/global/types/editor.types";
import { EditorModeContractBar } from "@/domains/editor/components/EditorModeContractBar";
import { MarkdownView } from "@/domains/editor/components/EditorMarkdownView";
import { PropertiesPanel } from "@/domains/editor/components/EditorPropertiesPanel";
import { resolveWikilinkPreview } from "@/domains/editor/shared/utils/hoverPreviewResolver";
import { CollabSharePublishTab } from "@/domains/collaboration/components/CollabSharePublishTab";
import { CommandPalette } from "@/domains/settings/components/SettingsCommandPalette";
import { SettingsDeepExplorerConfigSection } from "@/domains/settings/components/SettingsDeepExplorerConfigSection";
import { SettingsExtensionHostPanel } from "@/domains/settings/components/SettingsExtensionHostPanel";
import { SettingsWorkspacePresetSection } from "@/domains/settings/components/SettingsWorkspacePresetSection";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import { setFeatureEnabled } from "@/domains/settings/shared/utils/featureToggles";
import { Tabs } from "@/global/ui/tabs";
import { WorkspaceHeaderProfileMenu } from "@/domains/workspace/components/WorkspaceHeaderProfileMenu";

function createMockEditorApi(): EditorApi {
  return {
    getValue: vi.fn(() => "Body text"),
    setValue: vi.fn(),
    getSelection: vi.fn(() => ""),
    replaceSelection: vi.fn(),
    replaceRange: vi.fn(),
    getCursor: vi.fn(() => ({ line: 1, col: 0, offset: 0 })),
    setCursor: vi.fn(),
    getLine: vi.fn(() => ""),
    lineCount: vi.fn(() => 1),
    posToOffset: vi.fn(() => 0),
    offsetToPos: vi.fn(() => ({ line: 1, col: 0, offset: 0 })),
    focus: vi.fn(),
    toggleWrap: vi.fn(),
    toggleLinePrefix: vi.fn(),
    insertBlock: vi.fn(),
    wordCount: vi.fn(() => 2),
    undo: vi.fn(() => true),
    redo: vi.fn(() => true),
    canUndo: vi.fn(() => true),
    canRedo: vi.fn(() => true),
  };
}

describe("Wave 3A (v0.3.2): Typed i18n, HelpHint, Compact Chrome, Hover Preview & Universal Omnibar", () => {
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
    if (typeof Element !== "undefined" && !Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = () => {};
    }
  });

  beforeEach(() => {
    localStorage.clear();
    useNodeStore.getState().reset();
    useSidraConfigStore.getState().resetStore();
    useUserPreferencesStore.getState().resetPreferences();
    setFeatureEnabled("command-palette", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    setActiveEditor(null);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
      root.unmount();
    });
    container.remove();
  });

  it("AC-3 (templates-and-i18n.md): maintains 100% EN/ID dictionary key parity with English default and live 1-click toggle", async () => {
    const enKeys = Object.keys(en).sort();
    const idKeys = Object.keys(id).sort();
    expect(enKeys).toEqual(idKeys);
    expect(enKeys.length).toBeGreaterThanOrEqual(45);
    expect(useUserPreferencesStore.getState().preferences.locale).toBe("en");

    await act(async () => {
      root.render(
        <WorkspaceHeaderProfileMenu
          open={true}
          onOpenChange={() => {}}
          displayName="Aria Scholar"
          initials="AS"
          handle="aria"
          isAuthenticated={false}
          isEditorScope={true}
          onOpenSettingsHub={() => {}}
          onOpenFullSettings={() => {}}
          onOpenVaults={() => {}}
          onAuthAction={() => {}}
        />,
      );
    });

    expect(document.body.textContent).toContain("Interface Language");
    expect(document.body.textContent).toContain("Vault Collection");

    const idBtn = document.body.querySelector<HTMLButtonElement>('[data-testid="locale-btn-id"]');
    expect(idBtn).not.toBeNull();
    await act(async () => {
      idBtn!.click();
    });

    expect(useUserPreferencesStore.getState().preferences.locale).toBe("id");
    expect(document.documentElement.lang).toBe("id");
    expect(document.body.textContent).toContain("Bahasa Antarmuka");
    expect(document.body.textContent).toContain("Koleksi Vault");
  });

  it("AC-4 (templates-and-i18n.md): renders keyboard- & click-accessible <HelpHint /> on conceptual controls", async () => {
    await act(async () => {
      root.render(
        <TooltipProvider>
          <div>
            <HelpHint topic="workspace-mode" />
            <SettingsWorkspacePresetSection />
            <SettingsDeepExplorerConfigSection />
            <SettingsExtensionHostPanel />
            <Tabs value="publish">
              <CollabSharePublishTab
                noteRecord={null}
                isPublished={false}
                isInReview={false}
                hasDiff={false}
                publicUrl=""
                isCopied={false}
                processing={false}
                canPublish={true}
                canManageVisibility={true}
                isReadOnly={false}
                canEdit={true}
                onCopyLink={() => {}}
                onOpenPublicUrl={() => {}}
                onStartPublish={() => {}}
                onUnpublish={() => {}}
                onInspectPublishedDiff={() => {}}
                onStartReview={() => {}}
              />
            </Tabs>
          </div>
        </TooltipProvider>,
      );
    });

    for (const topic of [
      "workspace-mode",
      "canvas-layout",
      "explorer-group-by",
      "study-conditioning",
      "visibility-reach",
      "safe-mode",
    ]) {
      expect(container.querySelector(`[data-help-hint-topic="${topic}"]`)).not.toBeNull();
    }

    const trigger = container.querySelector<HTMLButtonElement>('[data-testid="help-hint-workspace-mode"]');
    expect(trigger).not.toBeNull();
    await act(async () => {
      trigger!.click();
    });
    const content = document.body.querySelector('[data-testid="help-hint-content-workspace-mode"]');
    expect(content).not.toBeNull();
    expect(content!.textContent).toContain("Workspace Mode");

    await act(async () => {
      trigger!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
  });

  it("AC-5 (editor.md): collapses EditorPropertiesPanel & EditorModeContractBar to 1-line summary in Minimal Interface Profile and toggles manually", async () => {
    const doc = [
      "---",
      "title: Quantum Knowledge Graphs",
      "epistemic_status: budding",
      "claim_type: claim",
      "tags:",
      "  - atlas",
      "---",
      "",
      "# Section One",
      "Claim body.",
    ].join("\n");

    useSidraConfigStore.getState().stagePreset("core-atlas");
    useSidraConfigStore.getState().confirmApplyPreset();

    await act(async () => {
      root.render(
        <div>
          <PropertiesPanel value={doc} onChange={() => {}} />
          <EditorModeContractBar value={doc} onChange={() => {}} backlinksCount={0} />
        </div>,
      );
    });

    // Collapsed PropertiesPanel shows 1-line compact summary chips
    const propSummary = container.querySelector('[data-testid="properties-compact-summary"]');
    expect(propSummary).not.toBeNull();
    expect(propSummary!.textContent).toContain("Quantum Knowledge Graphs");

    // Balanced default leaves EditorModeContractBar expanded initially
    const bar = container.querySelector('[data-testid="editor-mode-contract-bar"]');
    expect(bar?.getAttribute("data-compact-mode")).toBe("false");
    expect(container.querySelector('[data-testid="atlas-orphan-hint"]')).not.toBeNull();

    // Switching Scope A Interface Profile to Minimal auto-collapses bar to 1-line summary
    await act(async () => {
      useUserPreferencesStore.getState().setInterfaceProfile("minimal");
    });
    expect(bar?.getAttribute("data-compact-mode")).toBe("true");
    expect(container.querySelector('[data-testid="atlas-orphan-hint"]')).toBeNull();

    // Manual toggle re-expands details without mutating YAML or workspace mode
    const toggleBtn = container.querySelector<HTMLButtonElement>('[data-testid="mode-contract-collapse-toggle"]');
    expect(toggleBtn).not.toBeNull();
    await act(async () => {
      toggleBtn!.click();
    });
    expect(bar?.getAttribute("data-compact-mode")).toBe("false");
  });

  it("AC-5 (editor.md): shows Hover Preview Card on [[wikilinks]] and [^footnotes] without forced navigation", async () => {
    const onWikilinkClick = vi.fn();
    useNodeStore.getState().setNodes([
      {
        id: "n-target",
        name: "Epistemic Framing",
        type: "file",
        parentId: null,
        depth: 0,
        tags: ["philosophy"],
        content: "---\ntitle: Epistemic Framing\n---\n\nStructured claims require traceable evidence lines.\n",
      },
    ]);

    const markdown = [
      "Read [[Epistemic Framing]] and compare [[@mentor/core/source]] [^note1].",
      "",
      "[^note1]: Empirical footnote citation detail.",
    ].join("\n");

    await act(async () => {
      root.render(
        <MarkdownView
          value={markdown}
          onChange={() => {}}
          mode="reading"
          onWikilinkClick={onWikilinkClick}
        />,
      );
    });

    const wikilinkEl = container.querySelector<HTMLElement>('.wikilink[data-target="Epistemic Framing"]');
    expect(wikilinkEl).not.toBeNull();
    await act(async () => {
      wikilinkEl!.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    });

    let card = container.querySelector('[data-testid="editor-hover-preview-card"]');
    expect(card).not.toBeNull();
    expect(card!.getAttribute("data-preview-kind")).toBe("wikilink");
    expect(card!.textContent).toContain("Epistemic Framing");
    expect(card!.textContent).toContain("Structured claims require traceable evidence lines.");
    expect(onWikilinkClick).not.toHaveBeenCalled();

    const footnoteEl = container.querySelector<HTMLElement>('[data-footnote-label="note1"]');
    expect(footnoteEl).not.toBeNull();
    await act(async () => {
      footnoteEl!.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    });

    card = container.querySelector('[data-testid="editor-hover-preview-card"]');
    expect(card).not.toBeNull();
    expect(card!.getAttribute("data-preview-kind")).toBe("footnote");
    expect(card!.textContent).toContain("Empirical footnote citation detail.");

    const cross = resolveWikilinkPreview("@mentor/core/source", []);
    expect(cross.isCrossVault).toBe(true);
    expect(cross.title).toBe("@mentor/core/source");
  });

  it("AC-6 (editor.md): opens Universal Omnibar with Ctrl+K and executes Profile, EN/ID, Mode, Capture, Template, & Cross-Vault Cite", async () => {
    const mockEditor = createMockEditorApi();
    setActiveEditor(mockEditor);
    useNodeStore.getState().setNodes([
      {
        id: "n-1",
        name: "Argument Claim One",
        type: "file",
        parentId: null,
        depth: 0,
        tags: ["research"],
        content: "# Argument Claim One\nContent",
      },
    ]);

    await act(async () => {
      root.render(
        <MemoryRouter>
          <CommandPalette />
        </MemoryRouter>,
      );
    });

    const openViaCtrlK = async () => {
      await act(async () => {
        window.dispatchEvent(
          new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }),
        );
      });
    };

    // 1. Open on Ctrl+K and switch Interface Profile -> Minimal
    await openViaCtrlK();
    const minimalItem = document.body.querySelector<HTMLElement>('[data-omnibar-action="switch-profile-minimal"]');
    expect(minimalItem).not.toBeNull();
    await act(async () => {
      minimalItem!.click();
    });
    expect(useUserPreferencesStore.getState().preferences.interfaceProfile).toBe("minimal");
    expect(document.documentElement.dataset.interfaceProfile).toBe("minimal");

    // 2. Toggle Language EN -> ID
    await openViaCtrlK();
    const langItem = document.body.querySelector<HTMLElement>('[data-omnibar-action="switch-language"]');
    expect(langItem).not.toBeNull();
    await act(async () => {
      langItem!.click();
    });
    expect(useUserPreferencesStore.getState().preferences.locale).toBe("id");

    // 3. Switch Workspace Mode -> Studio
    await openViaCtrlK();
    const studioItem = document.body.querySelector<HTMLElement>('[data-omnibar-action="switch-mode-studio"]');
    expect(studioItem).not.toBeNull();
    await act(async () => {
      studioItem!.click();
    });
    expect(useSidraConfigStore.getState().config.mode.primary_mode).toBe("studio");

    // 4. Insert Cross-Vault Cite into active editor
    await openViaCtrlK();
    const citeItem = document.body.querySelector<HTMLElement>('[data-omnibar-action="cite-n-1"]');
    expect(citeItem).not.toBeNull();
    await act(async () => {
      citeItem!.click();
    });
    expect(mockEditor.replaceSelection).toHaveBeenCalledWith(
      expect.stringMatching(/^\[\[@[^/]+\/[^/]+\/argument-claim-one\]\]$/),
    );

    // 5. Quick Capture + New Note from Template create notes
    await openViaCtrlK();
    const captureItem = document.body.querySelector<HTMLElement>('[data-omnibar-action="quick-capture"]');
    expect(captureItem).not.toBeNull();
    await act(async () => {
      captureItem!.click();
    });
    expect(useNodeStore.getState().nodes.length).toBe(2);

    await openViaCtrlK();
    const tplItem = document.body.querySelector<HTMLElement>('[data-omnibar-action="create-template-argument-claim"]');
    expect(tplItem).not.toBeNull();
    await act(async () => {
      tplItem!.click();
    });
    expect(useNodeStore.getState().nodes.length).toBe(3);
  });
});
