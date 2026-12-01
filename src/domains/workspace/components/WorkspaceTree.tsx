/** Renders the workspace tree: splits become resizable panel groups. */

import { Fragment, useCallback, useEffect, useRef } from "react";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/global/ui/resizable";
import { WorkspaceGroup } from "@/domains/workspace/components/WorkspaceGroup";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import type { WorkspaceNode } from "@/domains/workspace/shared/utils/workspace.types";

export function WorkspaceTree({ node }: { node: WorkspaceNode }) {
  const activeGroupId = useWorkspaceStore((s) => s.activeGroupId);
  const setSizes = useWorkspaceStore((s) => s.setSizes);
  const layoutTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (layoutTimerRef.current) {
        window.clearTimeout(layoutTimerRef.current);
      }
    };
  }, []);

  const handleLayout = useCallback(
    (sizes: number[]) => {
      if (layoutTimerRef.current) {
        window.clearTimeout(layoutTimerRef.current);
      }
      layoutTimerRef.current = window.setTimeout(() => {
        setSizes(node.id, sizes);
      }, 150);
    },
    [node.id, setSizes],
  );

  if (node.kind === "group") {
    return <WorkspaceGroup group={node} isActive={node.id === activeGroupId} />;
  }

  return (
    <ResizablePanelGroup
      direction={node.direction}
      onLayout={handleLayout}
    >
      {node.children.map((child, index) => (
        <Fragment key={child.id}>
          {index > 0 && <ResizableHandle withHandle />}
          <ResizablePanel
            id={child.id}
            order={index}
            defaultSize={node.sizes[index] ?? 100 / node.children.length}
            minSize={15}
          >
            <WorkspaceTree node={child} />
          </ResizablePanel>
        </Fragment>
      ))}
    </ResizablePanelGroup>
  );
}
