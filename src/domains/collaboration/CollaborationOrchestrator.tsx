import React from 'react';
import { BulkPublishModal } from '@/domains/collaboration/components/CollabBulkPublishModal';
export { PublishSafetyGateModal } from '@/domains/collaboration/components/PublishSafetyGateModal';
export { SharePopover } from '@/domains/collaboration/components/SharePopover';
export { ShareModal } from '@/domains/collaboration/components/ShareModal';
import type { ExplorerNode } from '@/global/types/domainContracts';

export interface CollaborationOrchestratorProps {
  bulkPublishOpen?: boolean;
  onBulkPublishOpenChange?: (open: boolean) => void;
  folderNode?: ExplorerNode | null;
  allNodes?: ExplorerNode[];
  currentVaultId?: string | null;
  selectedNodeIds?: string[];
}

/**
 * CollaborationOrchestrator: Canonical collaboration & hierarchical publishing entry point.
 */
export const CollaborationOrchestrator: React.FC<CollaborationOrchestratorProps> = (props) => {
  return (
    <div className="collaboration-orchestrator flex items-center gap-2">
      {props.onBulkPublishOpenChange && props.allNodes && (
        <BulkPublishModal
          open={props.bulkPublishOpen ?? false}
          onOpenChange={props.onBulkPublishOpenChange}
          folderNode={props.folderNode ?? null}
          allNodes={props.allNodes}
          currentVaultId={props.currentVaultId ?? null}
          selectedNodeIds={props.selectedNodeIds}
        />
      )}
    </div>
  );
};
