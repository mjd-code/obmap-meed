// src/domains/collaboration/components/ShareSidebarPanel.tsx
import React from 'react';
import { SharePopoverContent } from '@/domains/collaboration/components/SharePopoverContent';

export const ShareSidebarPanel: React.FC = () => {
  return (
    <div
      className="h-full flex flex-col bg-sidebar text-sidebar-foreground"
      data-testid="share-sidebar-panel"
    >
      <div className="flex-1 min-h-0 overflow-y-auto">
        <SharePopoverContent mode="popover" showScopeToggle={true} />
      </div>
    </div>
  );
};
