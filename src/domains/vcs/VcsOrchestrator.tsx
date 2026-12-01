import React from 'react';
import { VcsSidebarPanel } from '@/domains/vcs/components/VcsSidebarPanel';
import { BranchSelector } from '@/domains/vcs/components/VcsBranchSelector';

/**
 * VcsOrchestrator: Entry point tunggal version control system & branching
 */
export const VcsOrchestrator: React.FC = () => {
  return (
    <div className="vcs-orchestrator w-full h-full">
      <VcsSidebarPanel />
    </div>
  );
};

export default VcsOrchestrator;
