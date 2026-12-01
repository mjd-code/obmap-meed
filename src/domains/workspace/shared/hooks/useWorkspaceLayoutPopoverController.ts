import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useSettingsHubStore } from "@/domains/settings/shared/stores/useSettingsHubStore";
import {
  chromeLayoutService,
  type StatusBarPosition,
  type TopBarMode,
} from "@/domains/workspace/shared/api/ChromeLayoutService";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import { useIsMobile } from "@/global/hooks/useMobile";
import { useInterfaceProfile, useTranslation } from "@/global/i18n";
import { useUIStore } from "@/global/stores";

export const STATUSBAR_LAYOUT_WIDGETS = [
  { id: "word-count", label: "Word Count" },
  { id: "active-mode-preset", label: "Mode Badge" },
  { id: "save-status", label: "Save Status" },
  { id: "network-status", label: "Online / Offline" },
] as const;

export function useWorkspaceLayoutPopoverController(opts?: {
  controlledOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = opts?.controlledOpen ?? uncontrolledOpen;
  const setOpen = (next: boolean) => {
    opts?.onOpenChange?.(next);
    if (opts?.controlledOpen === undefined) setUncontrolledOpen(next);
  };

  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { user, profile } = useAuth();
  const { t } = useTranslation();
  const { interfaceProfile, setInterfaceProfile } = useInterfaceProfile();
  const openView = useWorkspaceStore((s) => s.openView);
  const setRightSidebarOpen = useUIStore((s) => s.setRightSidebarOpen);

  const chrome = useSidraConfigStore((s) =>
    isMobile ? s.config.appearance.chrome.mobile : s.config.appearance.chrome.desktop,
  );
  const desktopChrome = useSidraConfigStore((s) => s.config.appearance.chrome.desktop);

  const target = isMobile ? "mobile" : "desktop";
  const topbarMode = chrome.topbar_mode;
  const normalizedTopbarMode: Extract<TopBarMode, "full" | "compact" | "auto-hide"> =
    topbarMode === "hidden" ? "auto-hide" : topbarMode;
  const ribbonVisible = desktopChrome.ribbon_position !== "hidden";
  const statusBarVisible = chrome.status_bar_position !== "hidden";
  const handle = profile?.username || user?.email?.split("@")[0] || null;

  const setTopBarMode = (mode: TopBarMode) => {
    chromeLayoutService.setTopBarMode(mode, target);
    setOpen(false);
  };

  const toggleRibbon = () => {
    chromeLayoutService.setRibbonPosition(ribbonVisible ? "hidden" : "left");
  };

  const setStatusBarPosition = (pos: StatusBarPosition) => {
    chromeLayoutService.setStatusBarPosition(pos, target);
  };

  const toggleStatusBar = () => {
    chromeLayoutService.setStatusBarPosition(statusBarVisible ? "hidden" : "bottom", target);
  };

  const toggleStatusBarWidget = (widgetId: string) => {
    const isHidden = desktopChrome.status_bar_hidden.includes(widgetId);
    chromeLayoutService.toggleStatusBarWidget(widgetId, isHidden);
  };

  const openLayoutSettings = () => {
    setOpen(false);
    useSettingsHubStore.getState().selectSettings("personal_layout", "workspace-chrome");
    openView({ type: "settings", title: t("settings.workspaceSettingsTitle"), settingsSection: "personal_layout" });
    setRightSidebarOpen(true);
  };

  const openWorkspaceSetup = () => {
    setOpen(false);
    openView({ type: "workspace-setup", title: "Workspace Setup" });
  };

  const goExplore = () => {
    setOpen(false);
    navigate("/explore");
  };

  const goProfile = () => {
    setOpen(false);
    navigate(handle ? `/@${handle}` : "/profile");
  };

  return {
    t,
    open,
    setOpen,
    interfaceProfile,
    setInterfaceProfile,
    topbarMode,
    normalizedTopbarMode,
    ribbonPosition: desktopChrome.ribbon_position,
    ribbonVisible,
    statusBarPosition: chrome.status_bar_position,
    statusBarVisible,
    statusBarHidden: desktopChrome.status_bar_hidden,
    setTopBarMode,
    toggleRibbon,
    setStatusBarPosition,
    toggleStatusBar,
    toggleStatusBarWidget,
    openLayoutSettings,
    openWorkspaceSetup,
    goExplore,
    goProfile,
  };
}
