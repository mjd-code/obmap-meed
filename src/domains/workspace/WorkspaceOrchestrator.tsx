import { useEffect, useState } from "react";
import { cn } from "@/global/utils";
import { WorkspaceGlobalHeader } from "@/domains/workspace/components/WorkspaceGlobalHeader";
import { Ribbon } from "@/domains/workspace/components/WorkspaceRibbon";
import { WorkspaceRightSidebar } from "@/domains/workspace/components/WorkspaceRightSidebar";
import { StatusBar } from "@/domains/workspace/components/WorkspaceStatusBar";
import { WorkspaceTree } from "@/domains/workspace/components/WorkspaceTree";
import { WorkspaceGroup } from "@/domains/workspace/components/WorkspaceGroup";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import { useUIStore } from "@/global/stores";
import { useIsMobile } from "@/global/hooks/useMobile";
import { useVisualViewport } from "@/global/hooks/useVisualViewport";
import { PWAInstallPrompt } from "@/domains/sync/components/SyncPWAInstallPrompt";
import { useConfigSync } from "@/domains/settings/shared/api/configIndex";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import {
  sidebarDockRegistry,
  useChromeRegistryVersion,
} from "@/domains/workspace/shared/api/WorkspaceChromeRegistries";
import { AppPreloaderScreen } from "@/app/preloader/AppPreloaderScreen";
import { useVaultLifecycle } from "@/domains/workspace/shared/hooks/useVaultLifecycle";
import { getWorkspaceModeContract } from "@/domains/workspace/shared/utils/workspaceModeContracts";
import { ShareModal } from "@/domains/collaboration/CollaborationOrchestrator";
import { SidraLoader } from "@/global/components/SidraLoader";
import { hotkeysEngine } from "@sidra/sdk";

export function WorkspaceShell() {
  useVisualViewport();
  const { hydrated } = useConfigSync();
  const isMobile = useIsMobile();
  const config = useSidraConfigStore((s) => s.config);
  const modeContract = getWorkspaceModeContract(config.mode.primary_mode);
  useChromeRegistryVersion();

  const root = useWorkspaceStore((s) => s.root);
  const activeGroup = useWorkspaceStore((s) => s.getActiveGroup());
  const activeTool = useUIStore((s) => s.activeTool);
  const rightSidebarOpen = useUIStore((s) => s.rightSidebarOpen);

  const ribbonPos = config.appearance.chrome.desktop.ribbon_position;
  const statusBarPos = isMobile
    ? config.appearance.chrome.mobile.status_bar_position
    : config.appearance.chrome.desktop.status_bar_position;
  const isLeftOpen =
    activeTool !== null &&
    !sidebarDockRegistry.getPanelsForSide("right", config).some((p) => p.id === activeTool);

  useEffect(() => hotkeysEngine.attachWindowListener(), []);

  useEffect(() => {
    useUIStore.getState().setActiveRightTool(modeContract.defaultRightDock);
  }, [modeContract.defaultRightDock]);

  useEffect(() => {
    if (!isLeftOpen && !rightSidebarOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        useUIStore.getState().closeUnpinnedSidebars();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isLeftOpen, rightSidebarOpen]);

  if (!hydrated) {
    return (
      <div className="h-[100dvh] w-full flex items-center justify-center bg-background">
        <SidraLoader size={96} />
      </div>
    );
  }

  return (
    <div
      data-shell-ribbon-position={ribbonPos}
      data-shell-statusbar-position={statusBarPos}
      data-workspace-mode={modeContract.id}
      data-workspace-surface={modeContract.defaultSurface}
      className="relative h-[100dvh] w-full flex flex-col overflow-hidden bg-background"
      style={{ height: "var(--sidra-viewport-h, 100dvh)" }}
    >
      <WorkspaceGlobalHeader />

      {statusBarPos === "top" && <StatusBar />}
      {ribbonPos === "top" && <Ribbon renderPart="ribbon-only" />}

      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {ribbonPos === "left" ? (
          <Ribbon renderPart="all" />
        ) : (
          <Ribbon renderPart="left-dock-only" />
        )}
        <div
          onClick={() => useUIStore.getState().closeUnpinnedSidebars()}
          className={cn(
            "flex-1 min-w-0 h-full min-h-0 transition-[margin] duration-200 ease-out",
            "max-md:w-full max-md:flex-none max-md:shrink-0",
          )}
        >
          {isMobile ? (
            activeGroup && <WorkspaceGroup group={activeGroup} isActive />
          ) : (
            <WorkspaceTree node={root} />
          )}
        </div>
        <WorkspaceRightSidebar />
        {ribbonPos === "right" && <Ribbon renderPart="ribbon-only" />}
      </div>

      {ribbonPos === "bottom" && <Ribbon renderPart="ribbon-only" />}
      {(statusBarPos === "bottom" || statusBarPos === "floating") && <StatusBar />}
      <ShareModal />
    </div>
  );
}

export function WorkspaceRoot() {
  useVaultLifecycle();
  const [isPreloaded, setIsPreloaded] = useState(false);

  if (!isPreloaded) {
    return <AppPreloaderScreen onLoaded={() => setIsPreloaded(true)} />;
  }

  return (
    <>
      <WorkspaceShell />
      <PWAInstallPrompt variant="banner" showOfflineStatus />
    </>
  );
}
