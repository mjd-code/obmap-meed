import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { computeNotionNoteDiff, summarizeNoteDiff } from "@/domains/vcs/shared/utils/notionDiffEngine";
import {
  VcsMicroRevisionService,
  getNoteHistoryPolicy,
  saveNoteHistoryPolicy,
} from "@/domains/vcs/shared/api/VcsMicroRevisionService";
import { NoteHistoryDiffPreview } from "@/domains/vcs/components/NoteHistoryDiffPreview";
import { SidebarPanel } from "@/domains/workspace/components/WorkspaceSidebarPanel";
import { sidebarDockRegistry } from "@/domains/workspace/shared/api/WorkspaceChromeRegistries";
import { resolveSettingsSelection } from "@/domains/settings/shared/utils/settingsCatalog";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";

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

const tick = (ms = 20) => new Promise<void>((r) => setTimeout(r, ms));

describe("Notion-Style Page History, Diff Engine & SQL Migration", () => {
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
  });

  beforeEach(() => {
    VcsMicroRevisionService.clearMemoryFallbackForTests();
    window.localStorage.clear();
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
  });

  it("computes YAML frontmatter diffs, row-level Markdown table diffs, and word-level prose highlights", () => {
    const beforeMd = [
      "---",
      "title: Research Notes",
      "status: draft",
      "---",
      "",
      "The sidra tree grows slowly in dry soil.",
      "",
      "| Metric | Value | Owner |",
      "| --- | --- | --- |",
      "| Latency | 120ms | Ali |",
      "| Coverage | 82% | Sara |",
      "| Deprecated | old | Bob |",
    ].join("\n");

    const afterMd = [
      "---",
      "title: Research Notes",
      "status: published",
      "reviewed_by: mentor",
      "---",
      "",
      "The sidra tree grows rapidly in rich soil.",
      "",
      "| Metric | Value | Owner |",
      "| --- | --- | --- |",
      "| Latency | 45ms | Ali |",
      "| Coverage | 82% | Sara |",
      "| Uptime | 99.9% | Nadia |",
    ].join("\n");

    const diff = computeNotionNoteDiff(beforeMd, afterMd);

    expect(diff.yamlChanges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "status", before: "draft", after: "published", status: "changed" }),
        expect.objectContaining({ key: "reviewed_by", before: null, after: "mentor", status: "added" }),
      ]),
    );

    expect(diff.tables).toHaveLength(1);
    const table = diff.tables[0];
    expect(table.hasChanges).toBe(true);
    const latencyRow = table.rows.find((r) => r.keyLabel === "Latency");
    const coverageRow = table.rows.find((r) => r.keyLabel === "Coverage");
    const uptimeRow = table.rows.find((r) => r.keyLabel === "Uptime");
    const deprecatedRow = table.rows.find((r) => r.keyLabel === "Deprecated");

    expect(latencyRow?.status).toBe("modified");
    expect(latencyRow?.cells[1]).toEqual({ before: "120ms", after: "45ms", changed: true });
    expect(coverageRow?.status).toBe("unchanged");
    expect(uptimeRow?.status).toBe("added");
    expect(deprecatedRow?.status).toBe("removed");

    expect(diff.paragraphs).toHaveLength(1);
    expect(diff.paragraphs[0].status).toBe("modified");
    expect(diff.paragraphs[0].tokens.some((t) => t.type === "removed" && t.text.includes("slowly"))).toBe(true);
    expect(diff.paragraphs[0].tokens.some((t) => t.type === "added" && t.text.includes("rapidly"))).toBe(true);

    const summary = summarizeNoteDiff(beforeMd, afterMd);
    expect(summary.diffStats.propertyChanges).toBe(2);
    expect(summary.diffStats.tableRowChanges).toBe(3);
    expect(summary.summary).toContain("properties");
    expect(summary.summary).toContain("table rows");
  });

  it("groups rapid manual edits inside 5-minute window and keeps AI Agent edits distinct", async () => {
    const t0 = 1_700_000_000_000;
    const r1 = await VcsMicroRevisionService.saveGroupedRevision({
      vaultId: "vault-1",
      branchId: "main",
      noteId: "note-1",
      path: "Note 1.md",
      title: "Note 1",
      content: "Draft line 1",
      authorType: "user",
      authorName: "@alice",
      timestamp: t0,
    });

    const r2 = await VcsMicroRevisionService.saveGroupedRevision({
      vaultId: "vault-1",
      branchId: "main",
      noteId: "note-1",
      path: "Note 1.md",
      title: "Note 1",
      content: "Draft line 1\nDraft line 2",
      authorType: "user",
      authorName: "@alice",
      timestamp: t0 + 2 * 60_000,
    });
    expect(r2.id).toBe(r1.id);

    const rAi = await VcsMicroRevisionService.saveGroupedRevision({
      vaultId: "vault-1",
      branchId: "main",
      noteId: "note-1",
      path: "Note 1.md",
      title: "Note 1",
      content: "Draft line 1\nDraft line 2\nAI Summary",
      authorType: "ai_agent",
      authorName: "Sidra AI",
      timestamp: t0 + 3 * 60_000,
    });
    expect(rAi.id).not.toBe(r1.id);

    const rLater = await VcsMicroRevisionService.saveGroupedRevision({
      vaultId: "vault-1",
      branchId: "main",
      noteId: "note-1",
      path: "Note 1.md",
      title: "Note 1",
      content: "Draft line 1\nDraft line 2\nAI Summary\nFinal note",
      authorType: "user",
      authorName: "@alice",
      timestamp: t0 + 11 * 60_000,
    });
    expect(rLater.id).not.toBe(rAi.id);

    const all = await VcsMicroRevisionService.getNoteRevisions("vault-1", "note-1");
    expect(all).toHaveLength(3);
    expect(all[0].content).toContain("Final note");
    expect(all[1].authorType).toBe("ai_agent");
    expect(all[2].authorName).toBe("@alice");

    saveNoteHistoryPolicy("vault-1", { groupingWindowMin: 15, retentionDays: 30, trackAiSeparately: false });
    const policy = getNoteHistoryPolicy("vault-1");
    expect(policy.groupingWindowMin).toBe(15);
    expect(policy.retentionDays).toBe(30);
    expect(policy.trackAiSeparately).toBe(false);
  });

  it("renders inline NoteHistoryDiffPreview with Visual/Raw toggle and confirmation dialog before restore", async () => {
    const onClose = vi.fn();
    const onRestore = vi.fn();

    await act(async () => {
      root.render(
        <NoteHistoryDiffPreview
          preview={{
            revisionId: "rev-1",
            nodeId: "note-1",
            nodeName: "Architecture Plan",
            timestamp: Date.now() - 120_000,
            authorLabel: "Sidra AI",
            authorType: "ai_agent",
            label: "AI Refinement",
            changeSummary: "+2 lines",
            contentBefore: "---\nstatus: draft\n---\n\nOld paragraph text.\n\n| Key | Val |\n| --- | --- |\n| A | 1 |",
            contentCurrent: "---\nstatus: live\n---\n\nNew paragraph text.\n\n| Key | Val |\n| --- | --- |\n| A | 2 |",
            source: "local",
          }}
          onClose={onClose}
          onRestore={onRestore}
        />,
      );
      await tick();
    });

    expect(container.querySelector('[data-testid="note-history-diff-preview"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="history-visual-diff-surface"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="history-yaml-diff-card"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="history-table-diff-0"]')).not.toBeNull();

    // Switch to Raw Diff mode
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="history-diff-mode-raw"]')?.click();
      await tick();
    });
    expect(container.querySelector('[data-testid="history-visual-diff-surface"]')).toBeNull();

    // Switch back to Visual mode
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="history-diff-mode-visual"]')?.click();
      await tick();
    });
    expect(container.querySelector('[data-testid="history-visual-diff-surface"]')).not.toBeNull();

    // Clicking Restore opens confirmation dialog first
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="history-restore-version-btn"]')?.click();
      await tick();
    });
    expect(onRestore).not.toHaveBeenCalled();

    const confirmBtn = Array.from(document.body.querySelectorAll("button")).find((b) =>
      /Backup & Restore/i.test(b.textContent ?? ""),
    );
    expect(confirmBtn).toBeDefined();
    await act(async () => {
      confirmBtn!.click();
      await tick();
    });
    expect(onRestore).toHaveBeenCalledTimes(1);
  });

  it("includes chronological SQL migration for note_revisions, vcs_commits attribution, and published_works.site_config", () => {
    const migPath = path.resolve(
      process.cwd(),
      "supabase/migrations/20261124150000_notion_history_attribution_and_share_polish.sql",
    );
    expect(fs.existsSync(migPath)).toBe(true);
    const sql = fs.readFileSync(migPath, "utf8");
    expect(sql).toContain("CREATE TABLE IF NOT EXISTS public.note_revisions");
    expect(sql).toContain("author_type");
    expect(sql).toContain("author_label");
    expect(sql).toContain("change_summary");
    expect(sql).toContain("diff_stats");
    expect(sql).toContain("site_config");
    expect(sql).toContain("ENABLE ROW LEVEL SECURITY");
    expect(sql).toContain("GRANT SELECT, INSERT, UPDATE, DELETE ON public.note_revisions TO authenticated");
    expect(sql).toContain("GRANT ALL ON public.note_revisions TO service_role");
  });

  it("enforces Obsidian 2-row icon-tab sidebar header, Right Dock default for Version History, and vault_members redirect to vault_sharing", async () => {
    const cfg = useSidraConfigStore.getState().config;
    expect(sidebarDockRegistry.getPanelsForSide("left", cfg).map((p) => p.id)).toEqual(["files"]);
    expect(sidebarDockRegistry.getPanelsForSide("right", cfg).map((p) => p.id)).toEqual([
      "vcs",
      "backlinks",
      "outline",
      "settings",
    ]);
    expect(sidebarDockRegistry.getSideForPanel("vcs", cfg)).toBe("right");

    expect(resolveSettingsSelection("vault_members")).toEqual(
      expect.objectContaining({ subSettingId: "vault_sharing", sectionId: "give-access-form" }),
    );

    await act(async () => {
      root.render(
        <SidebarPanel
          side="right"
          activeTool="vcs"
          onClose={vi.fn()}
          onSelectDockPanel={vi.fn()}
        />,
      );
      await tick();
    });

    const iconRow = container.querySelector('[data-testid="sidebar-icon-row-right"]');
    const titleRow = container.querySelector('[data-testid="sidebar-title-row-right"]');
    expect(iconRow).not.toBeNull();
    expect(titleRow).not.toBeNull();
    expect(
      iconRow!.compareDocumentPosition(titleRow!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeGreaterThan(0);

    const tabs = iconRow!.querySelectorAll('[role="tab"]');
    expect(tabs.length).toBe(4);
    expect(tabs[0].getAttribute("data-dock-tab")).toBe("vcs");
    expect(tabs[0].getAttribute("aria-label")).toBe("Version History");
    expect(titleRow!.querySelector('[data-testid="sidebar-panel-title-right"]')?.textContent).toBe(
      "Version History",
    );
  });
});
