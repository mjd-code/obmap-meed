import type { LeafViewProps } from "@/domains/workspace/components/WorkspaceViewRegistry";
import { DeepExplorerPanel } from "@/domains/workspace/components/DeepExplorerPanel";

/** Standalone Workspace Leaf hosting Explorer Views (`Table`, `Cards`, `Tree`) & Academy Tree (`ADR-0025`). */
export default function WorkspaceDeepExplorerLeaf({ leaf }: LeafViewProps) {
  return (
    <div className="h-full min-h-0 flex flex-col" data-leaf-id={leaf.id}>
      <DeepExplorerPanel surface="workspace_tab" leafId={leaf.id} />
    </div>
  );
}
