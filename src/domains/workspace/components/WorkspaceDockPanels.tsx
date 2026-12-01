/**
 * Built-in composable dock panels (`Backlinks` and `Document Outline`) for Left/Right Docks (ADR-0021).
 */

import { useEffect, useState } from 'react';
import { BacklinksView } from '@/domains/metadata/components/MetadataBacklinksView';
import { parseHeadings } from '@/domains/editor/shared/utils/headingTree';
import { ScrollArea } from '@/global/ui/scroll-area';
import { linkMentionAction } from '@/domains/workspace/shared/api/workspaceActions';
import { useWorkspaceStore } from '@/domains/workspace/shared/stores/useWorkspaceStore';
import type { SidebarNode } from '@/domains/workspace/shared/hooks/useWorkspaceSidebarController';
import { useTranslation } from '@/global/i18n';
import { cn } from '@/global/utils';
import { Hash } from 'lucide-react';

export function DockBacklinksPanel({
  nodes,
  selectedNode,
  onNodeSelect,
  onNodeOpen,
}: {
  nodes: SidebarNode[];
  selectedNode: SidebarNode | null;
  onNodeSelect?: (node: SidebarNode) => void;
  onNodeOpen?: (node: SidebarNode) => void;
}) {
  const { t } = useTranslation();
  const active = nodes.find((n) => n.id === selectedNode?.id && n.type !== 'folder') ?? null;

  if (!active) {
    return (
      <div className="p-4 sidra-text-xs text-muted-foreground">
        {t('editor.backlinksSelectDoc')}
      </div>
    );
  }

  return (
    <BacklinksView
      node={active as never}
      nodes={nodes as never}
      onLinkMention={(sourceId, targetName) => linkMentionAction(sourceId, targetName)}
      onOpenNode={(nodeId) => {
        const target = nodes.find((n) => n.id === nodeId);
        if (target) {
          onNodeSelect?.(target);
          if (onNodeOpen) onNodeOpen(target);
          else useWorkspaceStore.getState().openView({ type: 'markdown', nodeId: target.id, title: target.name });
        }
      }}
    />
  );
}

export function DockOutlinePanel({ selectedNode }: { selectedNode: SidebarNode | null }) {
  const { t } = useTranslation();
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(null);
  const headings = selectedNode?.content ? parseHeadings(selectedNode.content) : [];

  useEffect(() => {
    const handler = (e: Event) => {
      const id = (e as CustomEvent<{ id?: string | null }>).detail?.id ?? null;
      setActiveHeadingId(id);
    };
    window.addEventListener('sidra-active-heading', handler);
    return () => window.removeEventListener('sidra-active-heading', handler);
  }, []);

  if (!selectedNode || selectedNode.type === 'folder') {
    return (
      <div className="p-4 sidra-text-xs text-muted-foreground">
        {t('editor.outlineSelectDoc')}
      </div>
    );
  }

  if (headings.length === 0) {
    return (
      <div className="p-4 sidra-text-xs text-muted-foreground">
        {t('editor.outlineEmpty')}
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="p-2 space-y-0.5" data-testid="dock-outline-list">
        {headings.map((h) => {
          const isActive = h.id === activeHeadingId;
          return (
            <button
              key={h.id}
              type="button"
              onClick={() => {
                window.dispatchEvent(new CustomEvent('sidra-jump-heading', { detail: { line: h.line, id: h.id } }));
              }}
              style={{ paddingLeft: `${Math.max(8, (h.level - 1) * 12 + 8)}px` }}
              className={cn(
                'w-full flex items-center gap-1.5 rounded px-2 py-1 text-left sidra-text-xs transition-colors',
                isActive
                  ? 'bg-primary/12 text-primary font-medium'
                  : 'text-sidebar-foreground hover:bg-sidebar-accent',
              )}
            >
              <Hash className="h-3 w-3 shrink-0 text-muted-foreground" />
              <span className="truncate">{h.label}</span>
            </button>
          );
        })}
      </div>
    </ScrollArea>
  );
}
