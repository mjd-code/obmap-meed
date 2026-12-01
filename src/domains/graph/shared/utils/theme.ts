/** Resolves graph config and unified `--sidra-*` semantic tokens into concrete canvas colors, once per render pass. */

import { colorWithOpacity, isDarkSurface, resolveColor } from '@/global/utils/color-utils';
import type { GraphConfigState } from '@/domains/graph/shared/stores/useGraphStore';
import type { RenderNode } from '@/domains/graph/shared/utils/graph.types';
import {
  resolveLevelColor,
  type HierarchyColorConfig,
} from '@/domains/graph/shared/utils/hierarchyColors';

export interface SemanticCanvasTokens {
  bgCanvas: string;
  surface: string;
  accent: string;
  edgeDefault: string;
  nodeFile: string;
  nodeFolder: string;
  textPrimary: string;
  nodeEvergreen: string;
  nodeLocked: string;
  edgeCitation: string;
  glow: string;
  labelBg: string;
}

/** Reads live `--sidra-*` CSS custom properties injected by `useThemeStore`. */
export function resolveSemanticCanvasTokens(): SemanticCanvasTokens {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      bgCanvas: resolveColor('hsl(var(--background))'),
      surface: resolveColor('hsl(var(--card))'),
      accent: resolveColor('hsl(var(--accent))'),
      edgeDefault: resolveColor('hsl(var(--primary))'),
      nodeFile: resolveColor('hsl(var(--file-node))'),
      nodeFolder: resolveColor('hsl(var(--folder-node))'),
      textPrimary: resolveColor('hsl(var(--foreground))'),
      nodeEvergreen: resolveColor('hsl(152 69% 50%)'),
      nodeLocked: resolveColor('hsl(38 92% 58%)'),
      edgeCitation: resolveColor('hsl(205 90% 62%)'),
      glow: resolveColor('hsl(var(--node-glow))'),
      labelBg: resolveColor('hsl(var(--card))'),
    };
  }

  const cs = getComputedStyle(document.documentElement);
  const readVar = (canonicalName: string, fallbackExpr: string) => {
    const raw = cs.getPropertyValue(canonicalName).trim();
    return resolveColor(raw || fallbackExpr);
  };

  return {
    bgCanvas: readVar('--sidra-bg-canvas', 'hsl(var(--canvas-bg))'),
    surface: readVar('--sidra-surface', 'hsl(var(--card))'),
    accent: readVar('--sidra-accent', 'hsl(var(--accent))'),
    edgeDefault: readVar('--sidra-edge-default', 'hsl(var(--primary))'),
    nodeFile: readVar('--sidra-graph-node-file', 'hsl(var(--file-node))'),
    nodeFolder: readVar('--sidra-graph-node-folder', 'hsl(var(--folder-node))'),
    textPrimary: readVar('--sidra-text-primary', 'hsl(var(--foreground))'),
    nodeEvergreen: readVar('--sidra-graph-node-evergreen', 'hsl(152 69% 50%)'),
    nodeLocked: readVar('--sidra-graph-node-locked', 'hsl(38 92% 58%)'),
    edgeCitation: readVar('--sidra-graph-edge-citation', 'hsl(205 90% 62%)'),
    glow: readVar('--sidra-graph-glow', 'hsl(var(--node-glow))'),
    labelBg: readVar('--sidra-graph-label-bg', 'hsl(var(--card))'),
  };
}

export interface GraphTheme {
  isDark: boolean;
  folder: string;
  file: string;
  selected: string;
  label: string;
  labelBackground: string;
  labelBackgroundEnabled: boolean;
  link: string;
  linkOpacity: number;
  decoration: string;
  card: string;
  cardBorder: string;
  canvasBackground: string;
  nodeOpacity: number;
  autoColorBy: GraphConfigState['nodes']['autoColorBy'];
  labelSize: number;
  hierarchy: HierarchyColorConfig;
}

export function buildTheme(config: GraphConfigState): GraphTheme {
  const semantic = resolveSemanticCanvasTokens();
  const hasLightClass =
    typeof document !== 'undefined' && document.documentElement.classList.contains('light');
  const hasDarkClass =
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const isDark = hasLightClass
    ? false
    : hasDarkClass
      ? true
      : isDarkSurface(semantic.bgCanvas);

  const rawLabelColor = config.nodes.labelColor?.trim() ?? '';
  const useSemanticLabelColor =
    !rawLabelColor || (!isDark && rawLabelColor === 'hsl(0, 0%, 100%)');

  const rawLabelBgColor = config.nodes.labelBackgroundColor?.trim() ?? '';
  const useSemanticLabelBg =
    !rawLabelBgColor || (!isDark && rawLabelBgColor === 'hsl(0, 0%, 0%)');

  const surfaceCard = semantic.labelBg || semantic.surface;

  return {
    isDark,
    folder: config.nodes.folderColor ? resolveColor(config.nodes.folderColor) : semantic.nodeFolder,
    file: config.nodes.fileColor ? resolveColor(config.nodes.fileColor) : semantic.nodeFile,
    selected: config.nodes.selectedColor ? resolveColor(config.nodes.selectedColor) : semantic.accent,
    label: useSemanticLabelColor ? semantic.textPrimary : resolveColor(rawLabelColor),
    labelBackground: useSemanticLabelBg ? surfaceCard : resolveColor(rawLabelBgColor),
    labelBackgroundEnabled: config.nodes.labelBackground,
    link: config.links.color ? resolveColor(config.links.color) : semantic.edgeDefault,
    linkOpacity: config.links.opacity,
    decoration: config.links.color ? resolveColor(config.links.color) : semantic.edgeDefault,
    card: surfaceCard,
    cardBorder: resolveColor('hsl(var(--border))'),
    canvasBackground: semantic.bgCanvas,
    nodeOpacity: config.nodes.opacity,
    autoColorBy: config.nodes.autoColorBy,
    labelSize: config.nodes.labelSize,
    hierarchy: config.hierarchy,
  };
}

export function accentFor(
  node: RenderNode,
  theme: GraphTheme,
  selected: boolean,
  overrideColor?: string
): string {
  if (selected) return theme.selected;
  if (overrideColor) return overrideColor;
  if (node.styleOverride?.borderColor) return node.styleOverride.borderColor;
  if (node.branchColor) return node.branchColor;

  // Branch Color Inheritance: Turunan mewarisi warna cabang dari preset hierarchy
  if (theme.autoColorBy === 'branch' && theme.hierarchy?.levelColors?.length) {
    const branchId = node.branchId ?? node.id;
    const hash = branchId
      .split('')
      .reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const colorIndex = hash % theme.hierarchy.levelColors.length;
    return theme.hierarchy.levelColors[colorIndex];
  }

  // Hierarchy colouring wins over autoColorBy, but keeps the selected accent.
  if (theme.hierarchy?.enabled) return resolveLevelColor(node.depth, theme.hierarchy);
  if (theme.autoColorBy === 'depth') return `hsl(${(node.depth * 40) % 360}, 70%, 55%)`;
  if (theme.autoColorBy === 'tags' && node.tags.length) {
    const hash = node.tags[0]
      .split('')
      .reduce((sum, char) => sum + char.charCodeAt(0), 0);
    return `hsl(${hash % 360}, 70%, 55%)`;
  }
  return node.type === 'folder' ? theme.folder : theme.file;
}

export const dim = (color: string, amount: number) => colorWithOpacity(color, amount);
