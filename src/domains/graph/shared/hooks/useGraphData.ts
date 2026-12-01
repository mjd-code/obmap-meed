/**
 * Hook khusus kalkulasi graph data & auto-links untuk GraphCanvas.
 * Hanya me-recompute data graf saat diperlukan oleh tab graf yang sedang aktif.
 */
import { useMemo, useEffect } from "react";
import { useNodeStore, useGraphStore, type GraphData } from "@/global/stores";
import { useIndexedNodes, useMetadataVersion } from "@/domains/metadata/shared/hooks/useMetadataCache";
import { metadataCache } from "@/domains/metadata/shared/api/MetadataCache";
import { useAutoLinks } from "@/domains/graph/shared/hooks/useAutoLinks";
import { useFeatureEnabled } from "@/domains/settings/shared/hooks/useFeatureEnabled";
import type { GraphConfigState } from "@/domains/graph/shared/stores/useGraphStore";

export function useGraphData(graphConfig: GraphConfigState): GraphData {
  const nodes = useNodeStore((s) => s.nodes);
  const indexedNodes = useIndexedNodes(nodes);
  const metadataVersion = useMetadataVersion();
  const autoLinksEnabled = useFeatureEnabled("auto-links");

  const resolvedLinks = useMemo(
    () => metadataCache.resolvedLinks,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [metadataVersion, indexedNodes],
  );

  const autoLinks = useAutoLinks(
    indexedNodes,
    {
      hierarchy: autoLinksEnabled && graphConfig.topology.showHierarchy,
      tags: autoLinksEnabled && graphConfig.topology.showTags,
      backlinks: autoLinksEnabled && graphConfig.topology.showBacklinks,
      tagThreshold: graphConfig.topology.tagThreshold,
    },
    resolvedLinks,
  );

  const computeStats = useGraphStore((s) => s.computeStats);

  const visibleData = useMemo<GraphData>(() => {
    const hideOrphans = Boolean(graphConfig.topology.hideOrphanNodes);
    const mappedLinks = autoLinks.map((link) => ({
      source: link.source,
      target: link.target,
      type: link.type,
    }));

    if (!hideOrphans || indexedNodes.length === 0) {
      return {
        nodes: indexedNodes,
        links: mappedLinks,
      };
    }

    const allLinkIds = new Set<string>();
    const semanticConnected = new Set<string>();
    for (const link of autoLinks) {
      allLinkIds.add(link.source);
      allLinkIds.add(link.target);
      if (link.type !== "hierarchy") {
        semanticConnected.add(link.source);
        semanticConnected.add(link.target);
      }
    }

    const byId = new Map(indexedNodes.map((n) => [n.id, n]));
    const activeConnected =
      semanticConnected.size > 0 ? semanticConnected : allLinkIds;
    const keepIds = new Set<string>();

    for (const n of indexedNodes) {
      if (n.type === "folder") continue;
      if (activeConnected.has(n.id)) {
        keepIds.add(n.id);
        let parentId = n.parentId;
        const guard = new Set<string>();
        while (parentId && !guard.has(parentId)) {
          guard.add(parentId);
          keepIds.add(parentId);
          parentId = byId.get(parentId)?.parentId ?? null;
        }
      }
    }

    // Jika hanya ada folder kosong yang memiliki child di allLinkIds namun belum ada file terhubung
    const filteredNodes = indexedNodes.filter((n) => keepIds.has(n.id));
    const filteredSet = new Set(filteredNodes.map((n) => n.id));
    return {
      nodes: filteredNodes,
      links: mappedLinks.filter((l) => filteredSet.has(l.source) && filteredSet.has(l.target)),
    };
  }, [autoLinks, graphConfig.topology.hideOrphanNodes, indexedNodes]);

  useEffect(() => {
    computeStats(visibleData.nodes, visibleData.links);
  }, [visibleData, computeStats]);

  return visibleData;
}