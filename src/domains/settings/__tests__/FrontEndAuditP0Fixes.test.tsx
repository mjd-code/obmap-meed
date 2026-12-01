import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/global/ui/tooltip";
import {
  rehypeSanitizeSafe,
  transformMarkdownSyntaxOutsideCode,
} from "@/global/utils/rehypeSanitizeSafe";
import { tokenizeAndSanitizeCss } from "@/domains/settings/shared/utils/cssTokenizerSanitizer";
import { PublicMarkdownReader } from "@/domains/community/components/PublicReaderMarkdownReader";
import { MarkdownRenderer } from "@/domains/graph/components/GraphMarkdownRenderer";
import { DiffViewer } from "@/domains/collaboration/components/CollabDiffViewer";
import { InteractiveTable } from "@/domains/editor/components/EditorInteractiveTable";
import { useSchemaStore } from "@/domains/settings/shared/stores/useSchemaStore";
import { AcademyEditorStudyDock } from "@/domains/workspace/components/AcademyEditorStudyDock";
import { useAcademyTreeStore } from "@/domains/workspace/shared/stores/useAcademyTreeStore";
import { useNodeStore } from "@/global/stores";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import type { AcademyTreeNode } from "@/domains/workspace/shared/utils/academyVaultParser";

describe("Front-End Audit P0 Critical Fixes", () => {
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
  });

  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await act(async () => {
      root.unmount();
    });
    host.remove();
  });

  it("rehypeSanitizeSafe strips scripts, event handlers, and unsafe URLs while PublicMarkdownReader preserves <p> tags", async () => {
    const plugin = rehypeSanitizeSafe();
    const hastTree = {
      type: "root",
      children: [
        { type: "element", tagName: "script", properties: {}, children: [] },
        {
          type: "element",
          tagName: "img",
          properties: { src: "javascript:alert(1)", onerror: "alert(2)", alt: "pic" },
          children: [],
        },
        {
          type: "element",
          tagName: "a",
          properties: { href: "https://sidra.app", onclick: "steal()" },
          children: [{ type: "text", value: "safe" }],
        },
      ],
    };
    plugin(hastTree);
    expect(hastTree.children).toHaveLength(2);
    expect(hastTree.children[0].properties).toEqual({ alt: "pic" });
    expect(hastTree.children[1].properties).toEqual({ href: "https://sidra.app" });

    const rendered = transformMarkdownSyntaxOutsideCode(
      "Text `[[code]]` and [[target]]",
      (seg) => seg.replace(/\[\[(\w+)\]\]/g, "<link:$1>"),
    );
    expect(rendered).toBe("Text `[[code]]` and <link:target>");

    const published = new Map([["catatan-utama", "Catatan Utama"]]);
    const content = [
      "Paragraf pertama dengan [[Catatan Utama]] dan [[@ali/fisika/kuantum]].",
      "",
      'Kode: `[[code]]` dan warna `#ff0000` <script>window.__xss=1</script> <img src="x" onerror="alert(1)" /> <a href="javascript:alert(1)">bad</a>',
    ].join("\n");

    await act(async () => {
      root.render(
        <MemoryRouter>
          <TooltipProvider>
            <PublicMarkdownReader
              content={content}
              username="budi"
              vaultSlug="riset"
              publishedSlugMap={published}
            />
          </TooltipProvider>
        </MemoryRouter>,
      );
    });

    expect(host.querySelectorAll("p").length).toBeGreaterThanOrEqual(2);
    expect(host.querySelector("script")).toBeNull();
    expect(host.innerHTML).not.toContain("onerror");
    expect(host.innerHTML).not.toContain("javascript:");
    const links = Array.from(host.querySelectorAll("a")).map((a) => a.getAttribute("href"));
    expect(links).toContain("/budi/riset/catatan-utama");
    expect(links).toContain("/ali/fisika/kuantum");
  });

  it("MarkdownRenderer skips hashtags/wikilinks inside code and ignores hex colors like #ff0000", async () => {
    const content = "Topik #riset warna #ff0000 serta `[[code]] #dalamkode` dan [[Tautan]].";
    await act(async () => {
      root.render(<MarkdownRenderer content={content} />);
    });

    const tags = Array.from(host.querySelectorAll(".hashtag")).map((el) =>
      el.getAttribute("data-tag"),
    );
    expect(tags).toEqual(["riset"]);
    const wikilinks = Array.from(host.querySelectorAll(".wikilink")).map((el) =>
      el.getAttribute("data-target"),
    );
    expect(wikilinks).toEqual(["Tautan"]);
  });

  it("tokenizeAndSanitizeCss blocks unicode backslash url() bypasses and image-set()", () => {
    const escaped = tokenizeAndSanitizeCss(`.x { background: \\75\\72\\6c(https://evil.tld/x.png); }`);
    expect(escaped.rejectedRules.length).toBeGreaterThan(0);
    expect(escaped.sanitizedCss).toBe("");

    const imgSet = tokenizeAndSanitizeCss(`.y { background-image: image-set("https://evil.tld" 1x); color: red; }`);
    expect(imgSet.rejectedRules.some((r) => r.includes("image-set"))).toBe(true);
    expect(imgSet.sanitizedCss).toContain("color: red;");
  });

  it("CollabDiffViewer uses LCS alignment so prepending 1 line marks only 1 addition", async () => {
    await act(async () => {
      root.render(
        <DiffViewer
          originalContent={"Baris A\nBaris B\nBaris C"}
          modifiedContent={"Baris Baru\nBaris A\nBaris B\nBaris C"}
        />,
      );
    });

    expect(host.textContent).toContain("+1 Baris");
    expect(host.textContent).toContain("-0 Baris");
  });

  it("InteractiveTable never places a <div> directly inside <tr>", async () => {
    await act(async () => {
      root.render(
        <InteractiveTable
          tableData={{
            columns: [{ id: "c1", name: "Col", alignment: "left", wrap: true }],
            rows: [["Cell text"]],
          }}
        />,
      );
    });

    const directChildTags = Array.from(host.querySelectorAll("tbody tr > *")).map((el) => el.tagName);
    expect(directChildTags).not.toContain("DIV");
    const cellTrigger = host.querySelector<HTMLElement>('[data-table-cell="0-0"]');
    expect(cellTrigger).not.toBeNull();
    await act(async () => {
      cellTrigger!.click();
    });
    expect(host.querySelector("tbody textarea")).not.toBeNull();
  });

  it("useSchemaStore.updatePropertyAtIndex updates keys without overwriting colliding rows", () => {
    useSchemaStore.getState().resetSchema();
    useSchemaStore.getState().addProperty({ key: "alpha" });
    useSchemaStore.getState().addProperty({ key: "beta" });

    const before = useSchemaStore.getState().schema.properties;
    const betaIndex = before.findIndex((p) => p.key === "beta");
    expect(betaIndex).toBeGreaterThan(-1);

    // Rename beta -> alpha temporarily while typing; original alpha row must stay intact
    useSchemaStore.getState().updatePropertyAtIndex(betaIndex, { key: "alpha", type: "number" });
    useSchemaStore.getState().updatePropertyAtIndex(betaIndex, { key: "beta_renamed" });

    const after = useSchemaStore.getState().schema.properties;
    expect(after.some((p) => p.key === "alpha" && p.type === "text")).toBe(true);
    expect(after[betaIndex].key).toBe("beta_renamed");
    expect(after[betaIndex].type).toBe("number");
  });

  it("AcademyEditorStudyDock resets quiz selection across node changes and advances directly on mastered nodes", async () => {
    const mkNode = (
      id: string,
      code: string,
      opts: Partial<AcademyTreeNode> = {},
    ): AcademyTreeNode => ({
      id,
      parentId: null,
      title: `Materi ${code}`,
      code,
      semester: 1,
      courseCode: "IF101",
      courseFolderId: "course-if101",
      semesterFolderId: "semester-1",
      weekNumber: 1,
      level: "rps",
      initialStatus: "mastered",
      prerequisites: [],
      blockingPrerequisiteIds: [],
      firstUnmasteredPrereqId: null,
      nextNodeId: null,
      prevNodeId: null,
      duration: "30m",
      summary: `Materi ${code}`,
      rules: { template: "rps", requiredYaml: [], maxFiles: 1, crud: "read", timeWindow: "30m", zenMode: false },
      quizQuestion: `Pertanyaan ${code}?`,
      quizOptions: ["Pilihan 1", "Pilihan 2"],
      correctOptionIndex: 0,
      studentSubNodes: [],
      ...opts,
    });

    const n1 = mkNode("n1", "RPS 01", { nextNodeId: "n2" });
    const n2 = mkNode("n2", "RPS 02", { prevNodeId: "n1" });

    useNodeStore.setState({
      nodes: [
        { id: "n1", name: "RPS 01", content: "", type: "file", parentId: null, depth: 0, tags: [] },
        { id: "n2", name: "RPS 02", content: "", type: "file", parentId: null, depth: 0, tags: [] },
      ],
      selectedNode: null,
    });
    useAcademyTreeStore.setState({
      nodes: [n1, n2],
      statuses: { n1: "mastered", n2: "available" },
      selectedNodeId: "n1",
    });
    useSidraConfigStore.getState().patchAcademy({ conditioning_mode: "full_guided_gate" });

    const completeSpy = vi.fn(() => ({ passed: true, unlockedNodeId: null, nextNodeId: "n2" }));
    useAcademyTreeStore.setState({ completeAndAdvanceToNext: completeSpy as never });

    await act(async () => {
      root.render(<AcademyEditorStudyDock nodeId="n1" position="footer" />);
    });

    // Click option 1 (index 1) on n1
    const opt1 = host.querySelector<HTMLButtonElement>('[data-study-quiz-option="1"]');
    expect(opt1).not.toBeNull();
    await act(async () => {
      opt1!.click();
    });
    expect(opt1!.className).toContain("border-primary");

    // Click mastered CTA -> navigates directly to n2 without calling quiz validator
    const cta = host.querySelector<HTMLButtonElement>('[data-testid="academy-complete-and-next-btn"]');
    expect(cta?.textContent).toContain("Lanjut ke RPS 02");
    await act(async () => {
      cta!.click();
    });
    expect(completeSpy).not.toHaveBeenCalled();
    expect(useNodeStore.getState().selectedNode?.id).toBe("n2");

    // Switch nodeId prop to n2 -> selectedQuizIdx must reset back to 0
    await act(async () => {
      root.render(<AcademyEditorStudyDock nodeId="n2" position="footer" />);
    });
    const resetOpt0 = host.querySelector<HTMLButtonElement>('[data-study-quiz-option="0"]');
    const resetOpt1 = host.querySelector<HTMLButtonElement>('[data-study-quiz-option="1"]');
    expect(resetOpt0?.className.split(/\s+/)).toContain("border-primary");
    expect(resetOpt1?.className.split(/\s+/)).not.toContain("border-primary");
  });
});
