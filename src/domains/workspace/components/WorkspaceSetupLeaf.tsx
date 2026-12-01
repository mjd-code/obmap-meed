import type { LeafViewProps } from "@/domains/workspace/components/WorkspaceViewRegistry";
import { WorkspaceSetupView } from "@/domains/settings/components/WorkspaceSetupView";

/** Standalone interactive Workspace Setup leaf (`view.type === 'workspace-setup'`). */
export default function WorkspaceSetupLeaf({ leaf }: LeafViewProps) {
  return (
    <div className="h-full min-h-0 flex flex-col bg-background" data-leaf-id={leaf.id}>
      <WorkspaceSetupView mode="workspace_tab" />
    </div>
  );
}
