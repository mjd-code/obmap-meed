import { describe, it, expect, beforeEach } from "vitest";
import type { Node } from "@/global/types/graph.types";
import { AhoCorasick } from "@/domains/metadata/shared/utils/aho-corasick";
import { ContentParser } from "@/domains/metadata/shared/utils/content-parser";
import { metadataCache } from "@/domains/metadata/shared/api/MetadataCache";

describe("Metadata domain: AhoCorasick, ContentParser & MetadataCache", () => {
  beforeEach(() => {
    metadataCache.clear();
  });

  it("AhoCorasick matches whole words case-insensitively without substring false positives", () => {
    const ac = new AhoCorasick(["Graph", "Knowledge OS", "note"]);
    const text = "This Knowledge OS renders a graphical graph and a short Note.";
    const matches = ac.search(text).map((m) => ({
      patternIndex: m.patternIndex,
      matched: text.slice(m.start, m.end),
    }));

    expect(matches).toEqual([
      { patternIndex: 1, matched: "Knowledge OS" },
      { patternIndex: 0, matched: "graph" },
      { patternIndex: 2, matched: "Note" },
    ]);
  });

  it("ContentParser extracts wikilinks, deduplicated hashtags, and YAML frontmatter", () => {
    const parser = new ContentParser();
    const md = [
      "---",
      "title: Sidra Epistemology",
      "tags: [philosophy, graph]",
      "score: 42",
      "archived: null",
      "---",
      "See [[First Principles|First]] and [[Graph Theory]]. #graph #notes #graph",
    ].join("\n");

    const parsed = parser.parse(md);
    expect(parsed.frontmatter).toEqual({
      title: "Sidra Epistemology",
      tags: ["philosophy", "graph"],
      score: 42,
      archived: null,
    });
    expect(parsed.wikilinks).toEqual(["First Principles", "Graph Theory"]);
    expect(parsed.tags).toEqual(["philosophy", "graph"]);
    expect(parser.extractTags("See #graph #notes #graph")).toEqual(["graph", "notes"]);
  });

  it("metadataCache indexes backlinks/tags incrementally and preserves cache when unchanged", () => {
    let listenerCalls = 0;
    const unsub = metadataCache.subscribe(() => {
      listenerCalls += 1;
    });

    const nodes: Node[] = [
      { id: "folder-1", name: "Notes", content: "", type: "folder", parentId: null, depth: 0, tags: [] },
      {
        id: "n1",
        name: "Origin",
        content: "---\ntags: [epistemology]\n---\n# Core\nLinks to [[Destination]] and [[Missing]]. #logic",
        type: "file",
        parentId: "folder-1",
        depth: 1,
        tags: [],
      },
      {
        id: "n2",
        name: "Destination",
        content: "## Summary\nTargeted by origin note. #logic",
        type: "file",
        parentId: "folder-1",
        depth: 1,
        tags: [],
      },
    ];

    const first = metadataCache.index(nodes);
    const v1 = metadataCache.getVersion();
    expect(listenerCalls).toBe(1);

    // Calling index again with identical node references & contents is a zero-work no-op
    const second = metadataCache.index(first);
    expect(second).toBe(first);
    expect(metadataCache.getVersion()).toBe(v1);
    expect(listenerCalls).toBe(1);

    const n1Cache = metadataCache.getFileCache("n1");
    expect(n1Cache?.links).toEqual(["Destination", "Missing"]);
    expect(n1Cache?.tags).toEqual(["epistemology", "logic"]);
    expect(n1Cache?.headings).toEqual([{ heading: "Core", level: 1, line: 1 }]);

    expect(metadataCache.getBacklinks("n2")).toEqual([
      { nodeId: "n1", nodeName: "Origin", count: 1 },
    ]);
    expect(metadataCache.getAllTags()).toEqual(["epistemology", "logic"]);
    expect(metadataCache.getTags().get("logic")).toBe(2);

    // Removing n1 clears its backlinks & decrements tags
    metadataCache.index([nodes[0], first[2]]);
    expect(metadataCache.getBacklinks("n2")).toEqual([]);
    expect(metadataCache.getFileCache("n1")).toBeNull();
    expect(metadataCache.getAllTags()).toEqual(["logic"]);

    unsub();
    metadataCache.clear();
    expect(metadataCache.getAllTags()).toEqual([]);
  });
});
