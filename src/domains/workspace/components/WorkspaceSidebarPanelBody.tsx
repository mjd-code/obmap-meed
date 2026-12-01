import type React from 'react';
import {
  ChevronsUpDown,
  FilePlus,
  FileText,
  FolderPlus,
  Image as ImageIcon,
  Mic,
  SortAsc,
  Upload,
} from 'lucide-react';
import { Button } from '@/global/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/global/ui/dropdown-menu';
import { ScrollArea } from '@/global/ui/scroll-area';
import { FileExplorerTree } from '@/domains/workspace/components/WorkspaceFileExplorerTree';
import { VcsSidebarPanel } from '@/domains/vcs/components/VcsSidebarPanel';
import { WorkspaceSettingsNav } from '@/domains/workspace/components/WorkspaceSettingsNav';
import { WorkspaceSidebarQuickActions } from '@/domains/workspace/components/WorkspaceSidebarQuickActions';
import { DockBacklinksPanel, DockOutlinePanel } from '@/domains/workspace/components/WorkspaceDockPanels';
import type { RegisteredDockPanelDescriptor } from '@/domains/workspace/shared/api/WorkspaceChromeRegistries';
import type { SidebarPanelProps, useWorkspaceSidebarController } from '@/domains/workspace/shared/hooks/useWorkspaceSidebarController';
import { ShareSidebarPanel } from '@/domains/collaboration/components/ShareSidebarPanel';


interface WorkspaceSidebarPanelBodyProps {
  activeTool: string;
  panelTitle: string;
  activeDesc?: RegisteredDockPanelDescriptor;
  nodes: NonNullable<SidebarPanelProps['nodes']>;
  selectedNode: NonNullable<SidebarPanelProps['selectedNode']> | null;
  onNodeSelect: NonNullable<SidebarPanelProps['onNodeSelect']>;
  onNodeOpen?: SidebarPanelProps['onNodeOpen'];
  onNodeMove?: SidebarPanelProps['onNodeMove'];
  onNodeDelete?: SidebarPanelProps['onNodeDelete'];
  onNodeUpdate?: SidebarPanelProps['onNodeUpdate'];
  onAddNode?: SidebarPanelProps['onAddNode'];
  currentVaultId: string | null;
  controller: ReturnType<typeof useWorkspaceSidebarController>;
  vaultFooterNode: React.ReactNode;
}

export function WorkspaceSidebarPanelBody({
  activeTool,
  panelTitle,
  activeDesc,
  nodes,
  selectedNode,
  onNodeSelect,
  onNodeOpen,
  onNodeMove,
  onNodeDelete,
  onNodeUpdate,
  onAddNode,
  currentVaultId,
  controller,
  vaultFooterNode,
}: WorkspaceSidebarPanelBodyProps) {
  if (activeTool === 'files') {
    return (
      <div className="h-full flex flex-col">
        <div className="px-2 py-2 border-b border-sidebar-border flex items-center justify-center gap-1 shrink-0">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onAddNode?.('folder')} title="Add Folder">
            <FolderPlus className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onAddNode?.('file')} title="Add File">
            <FilePlus className="w-4 h-4" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7" title="Unggah Media / PDF" aria-label="Unggah Media / PDF">
                <Upload className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuItem onClick={() => controller.triggerUpload('image/*')}>
                <ImageIcon className="w-4 h-4 mr-2 text-success" /> Unggah Gambar
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => controller.triggerUpload('audio/*')}>
                <Mic className="w-4 h-4 mr-2 text-accent" /> Unggah Suara / Audio
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => controller.triggerUpload('.pdf,application/pdf')}>
                <FileText className="w-4 h-4 mr-2 text-danger" /> Unggah PDF
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => controller.triggerUpload('image/*,audio/*,video/*,.pdf,.epub')}>
                <Upload className="w-4 h-4 mr-2 text-primary" /> Unggah Semua Berkas...
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <input ref={controller.fileUploadInputRef} type="file" multiple accept={controller.uploadAcceptFilter} className="hidden" onChange={controller.handleFileUploadChange} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7" title="Urutkan" aria-label="Urutkan"><SortAsc className="w-4 h-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => controller.setSortBy('name')}>Urutkan berdasarkan Nama {controller.sortBy === 'name' && '✓'}</DropdownMenuItem>
              <DropdownMenuItem onClick={() => controller.setSortBy('type')}>Urutkan berdasarkan Tipe {controller.sortBy === 'type' && '✓'}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={controller.expandedFolders.size > 0 ? controller.collapseAll : controller.expandAll} title={controller.expandedFolders.size > 0 ? 'Tutup Semua Folder' : 'Buka Semua Folder'} aria-label={controller.expandedFolders.size > 0 ? 'Tutup Semua Folder' : 'Buka Semua Folder'}>
            <ChevronsUpDown className="w-4 h-4" />
          </Button>
        </div>
        <ScrollArea className="flex-1 [&>[data-radix-scroll-area-viewport]>div]:!block [&>[data-radix-scroll-area-viewport]>div]:!w-full [&>[data-radix-scroll-area-viewport]>div]:!min-w-0 [&>[data-radix-scroll-area-viewport]>div]:!max-w-full">
          <FileExplorerTree
            nodes={nodes} selectedNode={selectedNode} onNodeSelect={onNodeSelect}
            onNodeOpen={onNodeOpen} onNodeMove={onNodeMove} onNodeDelete={onNodeDelete}
            onNodeUpdate={onNodeUpdate} currentVaultId={currentVaultId} sortBy={controller.sortBy}
          />
        </ScrollArea>
        {vaultFooterNode}
      </div>
    );
  }

  if (activeTool === 'share') {
    return (
      <div className="h-full flex flex-col">
        <div className="flex-1 min-h-0 overflow-y-auto">
          <ShareSidebarPanel />
        </div>
        {vaultFooterNode}
      </div>
    );
  }

  if (activeTool === 'vcs') {
    return (
      <div className="h-full flex flex-col">
        <div className="flex-1 min-h-0 overflow-hidden"><VcsSidebarPanel /></div>
        {vaultFooterNode}
      </div>
    );
  }

  if (activeTool === 'settings') {
    return (
      <div className="h-full flex flex-col">
        <div className="flex-1 min-h-0 overflow-hidden">
          <WorkspaceSettingsNav
            settingsSearch={controller.settingsSearch}
            onSettingsSearchChange={controller.setSettingsSearch}
            catalogSelection={controller.settingsSelection}
            onSelectCatalogItem={controller.selectSettingsCatalogItem}
          />
        </div>
        {vaultFooterNode}
      </div>
    );
  }

  if (activeTool === 'backlinks') {
    return (
      <div className="h-full flex flex-col">
        <div className="flex-1 min-h-0 overflow-auto">
          <DockBacklinksPanel nodes={nodes} selectedNode={selectedNode} onNodeSelect={onNodeSelect} onNodeOpen={onNodeOpen} />
        </div>
        {vaultFooterNode}
      </div>
    );
  }

  if (activeTool === 'outline') {
    return (
      <div className="h-full flex flex-col">
        <div className="flex-1 min-h-0 overflow-hidden"><DockOutlinePanel selectedNode={selectedNode} /></div>
        {vaultFooterNode}
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 min-h-0 overflow-auto">
        {activeDesc?.render ? activeDesc.render() : <div className="p-4 sidra-text-xs text-muted-foreground">Panel "{panelTitle}" tidak tersedia.</div>}
      </div>
      {vaultFooterNode}
    </div>
  );
}
