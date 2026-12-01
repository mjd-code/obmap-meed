import { forwardRef, type MutableRefObject } from 'react';
import ForceGraph2D, { type ForceGraphMethods } from 'react-force-graph-2d';
import type { Node, Link, MindmapLayoutMode, RenderLink, RenderNode } from '@/domains/graph/shared/utils/graph.types';
import type { GraphConfigState } from '@/domains/graph/shared/stores/useGraphStore';
import { useGraphCanvasController } from '@/domains/graph/shared/hooks/useGraphCanvasController';
import { GraphCanvasUtilityDock } from '@/domains/graph/components/GraphCanvasUtilityDock';
import { GraphContextualToolbarOverlay } from '@/domains/graph/components/GraphContextualToolbarOverlay';
import { useTranslation } from '@/global/i18n';

type ForceGraphDagMode = 'td' | 'bu' | 'lr' | 'rl' | 'radialout' | 'radialin';

export interface GraphCanvasProps {
  graphData: { nodes: Node[]; links: Link[] };
  selectedNode: Node | null;
  onNodeSelect: (node: Node | null) => void;
  onNodeOpen?: (node: Node) => void;
  graphConfig: GraphConfigState;
  onNodeMove?: (nodeId: string, newParentId: string | null) => Promise<void> | void;
  onNodeDelete?: (nodeId: string) => Promise<void> | void;
  onAddSubNode?: (parentId: string, type: 'file' | 'folder') => Promise<void> | void;
  onUpdateNodeContent?: (node: Node, nextContent: string) => Promise<void> | void;
  search: string;
  minDepth: number;
  maxDepth: number;
  contentFilter: string;
  tagFilter: string;
  isActive?: boolean;
  showUtilityDock?: boolean;
  showContextualToolbar?: boolean;
}

export interface GraphCanvasHandle {
  smartZoom: (action: 'fit' | 'selection' | 'reset') => void;
  refresh?: () => void;
}

export const GraphCanvas = forwardRef<GraphCanvasHandle, GraphCanvasProps>(
  function GraphCanvas(props, ref) {
    const { t } = useTranslation();
    const {
      containerRef,
      graphRef,
      size,
      displayData,
      theme,
      visibleDepths,
      atmosphere,
      dragReparent,
      gestureBridge,
      isPhysicsActive,
      isTransitioning,
      relationshipDegradedInfo,
      minZoomLimit,
      canvasMode,
      subtreeLayoutOverrides,
      branchColorOverrides,
      nodeStyleOverrides,
      boundaries,
      summaries,
      focusedRootId,
      actions,
    } = useGraphCanvasController(props, ref);

    const handleCanvasKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.target !== event.currentTarget) return;
      if (event.key === 'Escape') {
        props.onNodeSelect(null);
        gestureBridge.setIsToolbarVisible(false);
      } else if (event.key === '0') {
        gestureBridge.smartZoom('fit');
      } else if (event.key === '=') {
        gestureBridge.smartZoom('selection');
      }
    };

    return (
      <div
        ref={containerRef}
        tabIndex={0}
        role="region"
        aria-label="Kanvas Graf Pengetahuan"
        onKeyDown={handleCanvasKeyDown}
        className="relative w-full h-full select-none overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        onTouchStart={gestureBridge.handleTouchStart}
        onTouchMove={gestureBridge.handleTouchMove}
        onTouchEnd={gestureBridge.cancelLongPress}
        onTouchCancel={gestureBridge.cancelLongPress}
      >
        <ForceGraph2D
          ref={graphRef as MutableRefObject<ForceGraphMethods | undefined>}
          graphData={displayData}
          width={size.width}
          height={size.height}
          backgroundColor={theme.canvasBackground}
          minZoom={minZoomLimit}
          maxZoom={8}
          nodeRelSize={props.graphConfig.nodes.relSize}
          nodeCanvasObject={(node, ctx, globalScale) =>
            actions.paintNode(node as RenderNode, ctx, globalScale)
          }
          nodeCanvasObjectMode={actions.nodeCanvasObjectMode}
          nodePointerAreaPaint={(node, color, ctx, globalScale) =>
            actions.paintPointer(node as RenderNode, color, ctx, globalScale)
          }
          linkCanvasObject={(link, ctx, globalScale) =>
            actions.paintLink(link as RenderLink, ctx, globalScale)
          }
          linkCanvasObjectMode={() => 'replace'}
          onRenderFramePost={gestureBridge.updateToolbarPosition}
          onZoom={gestureBridge.updateToolbarPosition}
          onZoomEnd={actions.handleZoomEnd}
          onNodeClick={gestureBridge.handleClick}
          onNodeRightClick={gestureBridge.handleNodeRightClick}
          onNodeHover={(node) => actions.handleHover((node as RenderNode | null) ?? null)}
          enableNodeDrag={true}
          enablePanInteraction={true}
          onNodeDrag={dragReparent.handleNodeDrag}
          onNodeDragEnd={dragReparent.handleNodeDragEnd}
          dagMode={
            isPhysicsActive && props.graphConfig.forces.dagMode !== 'null'
              ? (props.graphConfig.forces.dagMode as ForceGraphDagMode)
              : undefined
          }
          dagLevelDistance={props.graphConfig.forces.dagLevelDistance}
          warmupTicks={
            isPhysicsActive
              ? displayData.nodes.length >= 150
                ? Math.min(props.graphConfig.forces.warmupTicks, 40)
                : props.graphConfig.forces.warmupTicks
              : 0
          }
          cooldownTicks={
            isPhysicsActive
              ? displayData.nodes.length >= 150
                ? Math.min(props.graphConfig.forces.cooldownTicks, 80)
                : props.graphConfig.forces.cooldownTicks
              : 0
          }
          cooldownTime={
            isPhysicsActive
              ? displayData.nodes.length >= 150
                ? Math.min(props.graphConfig.forces.cooldownTime, 3500)
                : props.graphConfig.forces.cooldownTime
              : 0
          }
          d3AlphaDecay={
            isPhysicsActive && displayData.nodes.length >= 150
              ? Math.max(props.graphConfig.forces.alphaDecay, 0.045)
              : props.graphConfig.forces.alphaDecay
          }
          d3VelocityDecay={
            isPhysicsActive && displayData.nodes.length >= 150
              ? Math.max(props.graphConfig.forces.velocityDecay, 0.4)
              : props.graphConfig.forces.velocityDecay
          }
          onEngineTick={actions.handleEngineTick}
          onEngineStop={actions.handleEngineStop}
          onBackgroundClick={gestureBridge.handleBackgroundClick}
          onBackgroundRightClick={gestureBridge.handleBackgroundRightClick}
          autoPauseRedraw={props.isActive === false || (atmosphere.autoPauseRedraw && !isTransitioning)}
          onRenderFramePre={actions.renderDecorations}
        />

        {relationshipDegradedInfo.degraded && (
          <div
            data-testid="canvas-dense-routing-indicator"
            title={t('canvas.denseRoutingBadgeTitle')}
            className="pointer-events-auto absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-background/85 px-2.5 py-1 sidra-text-2xs font-medium text-muted-foreground shadow-sm backdrop-blur-sm"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            <span>
              {t('canvas.denseRoutingBadge', {
                edges: relationshipDegradedInfo.edgeCount,
              })}
            </span>
          </div>
        )}

        {props.showUtilityDock !== false && (
          <GraphCanvasUtilityDock
            depths={visibleDepths}
            hierarchy={props.graphConfig.hierarchy}
            nodes={displayData.nodes}
            links={displayData.links}
            graphRef={graphRef}
            viewportWidth={size.width}
            viewportHeight={size.height}
            folderColor={theme.folder}
            fileColor={theme.file}
            linkColor={theme.link}
            selectedNodeId={props.selectedNode?.id ?? null}
            onSmartZoom={gestureBridge.smartZoom}
          />
        )}

        {props.showContextualToolbar !== false && (
          <GraphContextualToolbarOverlay
            isVisible={gestureBridge.isToolbarVisible}
            selectedNode={props.selectedNode}
            toolbarCoords={gestureBridge.toolbarCoords}
            containerWidth={size.width}
            containerHeight={size.height}
            canvasMode={canvasMode}
          graphConfig={props.graphConfig}
          currentNodeStyle={nodeStyleOverrides?.[props.selectedNode?.id ?? '']}
          currentBranchColor={branchColorOverrides?.[props.selectedNode?.id ?? '']}
          boundaries={boundaries}
          summaries={summaries}
          currentOverride={subtreeLayoutOverrides?.[props.selectedNode?.id ?? '']}
          isFocused={focusedRootId === props.selectedNode?.id}
          onSetStructure={(mode: MindmapLayoutMode | null) => {
            if (props.selectedNode) {
              actions.setSubtreeLayoutOverride(props.selectedNode.id, mode);
            }
          }}
          onSetNodeStyleOverride={actions.setNodeStyleOverride}
          onPromoteColorToBranch={actions.promoteColorToBranch}
          onSetBranchColorOverride={actions.setBranchColorOverride}
          onUpsertBoundary={actions.upsertBoundary}
          onRemoveBoundary={actions.removeBoundary}
          onUpsertSummary={actions.upsertSummary}
          onRemoveSummary={actions.removeSummary}
          onAddSubNode={props.onAddSubNode}
          onAddBoundary={(node) => {
            const ids = new Set<string>([node.id]);
            let added = true;
            while (added) {
              added = false;
              for (const candidate of props.graphData.nodes) {
                if (candidate.parentId && ids.has(candidate.parentId) && !ids.has(candidate.id)) {
                  ids.add(candidate.id);
                  added = true;
                }
              }
            }
            actions.upsertBoundary({
              id: `boundary-${node.id}`,
              title: node.name,
              nodeIds: Array.from(ids),
              shape: 'rounded',
              padding: 16,
            });
          }}
          onAddSummary={(node) => {
            if (!node.parentId) return;
            actions.upsertSummary({
              id: `sumgrp-${node.id}`,
              parentId: node.parentId,
              rangeNodeIds: [node.id, node.id],
              summaryNodeId: `summary-${node.id}`,
              braceStyle: 'curly',
              label: `Ringkasan ${node.name}`,
            });
          }}
          onUpdateNodeContent={props.onUpdateNodeContent}
          onNodeDelete={props.onNodeDelete}
          onToggleFocus={() => {
            if (props.selectedNode) {
              actions.setFocusedRoot(
                focusedRootId === props.selectedNode.id ? null : props.selectedNode.id,
              );
            }
          }}
          onZoomToSelection={() => gestureBridge.smartZoom('selection')}
          onClose={() => gestureBridge.setIsToolbarVisible(false)}
        />
        )}
      </div>
    );
  },
);