import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  Compass,
  Eye,
  PenTool,
  Network,
  User,
} from 'lucide-react';
import { useAuth } from '@/domains/auth/shared/hooks/useAuth';
import { SidraBrandMark } from '@/global/components/SidraBrandMark';
import { useWorkspaceStore } from '@/domains/workspace/shared/stores/useWorkspaceStore';
import { useSidraConfigStore } from '@/domains/settings/shared/stores/useSidraConfigStore';
import { chromeLayoutService } from '@/domains/workspace/shared/api/ChromeLayoutService';
import {
  topBarRegistry,
  useChromeRegistryVersion,
  type RegisteredTopBarSlotDescriptor,
} from '@/domains/workspace/shared/api/WorkspaceChromeRegistries';
import { ChromeSurfaceSlot } from '@/domains/workspace/components/ChromeSurfaceErrorBoundary';
import { WorkspaceHeaderProfileMenu } from '@/domains/workspace/components/WorkspaceHeaderProfileMenu';
import { WorkspaceLayoutPopover } from '@/domains/workspace/components/WorkspaceLayoutPopover';
import { useIsMobile } from '@/global/hooks/useMobile';
import { useBrandConfig } from '@/global/config/brand.config';
import { useTranslation } from '@/global/i18n';
import { useUIStore } from '@/global/stores';
import { Button } from '@/global/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/global/ui/popover';
import { cn } from '@/global/utils';
import { openGraphCanvas, openDeepExplorerTab } from '@/domains/workspace/shared/api/graphCanvasCommands';

type PillarNavId = 'explore' | 'profile' | 'editor';

export function WorkspaceGlobalHeader() {
  const location = useLocation();
  const navigate = useNavigate();
  const brand = useBrandConfig();
  const isMobile = useIsMobile();
  const { t } = useTranslation();
  const config = useSidraConfigStore((s) => s.config);
  useChromeRegistryVersion();

  const { user, profile, signOut } = useAuth();
  const openView = useWorkspaceStore((s) => s.openView);
  const setRightSidebarOpen = useUIStore((s) => s.setRightSidebarOpen);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [displayMenuOpen, setDisplayMenuOpen] = useState(false);
  const [autoHidePeek, setAutoHidePeek] = useState(false);

  const topbarMode = isMobile
    ? config.appearance.chrome.mobile.topbar_mode
    : config.appearance.chrome.desktop.topbar_mode;

  const isEditorScope = location.pathname.startsWith('/editor');
  const isSettingsRoute = location.pathname.startsWith('/settings');

  const handle = useMemo(() => {
    if (profile?.username) return profile.username;
    if (user?.email) return user.email.split('@')[0];
    return null;
  }, [profile?.username, user?.email]);

  const profileRoute = handle ? `/@${handle}` : '/profile';
  const displayName = profile?.display_name || user?.email?.split('@')[0] || 'Tamu Lokal';
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'S';

  const activePillar: PillarNavId | null = useMemo(() => {
    if (isSettingsRoute) return null;
    if (isEditorScope) return 'editor';
    if (location.pathname.startsWith('/explore')) return 'explore';
    if (location.pathname.startsWith('/@') || location.pathname.startsWith('/profile')) return 'profile';
    return null;
  }, [isEditorScope, isSettingsRoute, location.pathname]);

  const navItems: Array<{
    id: PillarNavId;
    label: string;
    desc: string;
    to: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'explore', label: t('nav.explore'), desc: t('nav.exploreDesc'), to: '/explore', icon: Compass },
    { id: 'profile', label: t('nav.profile'), desc: t('nav.profileDesc'), to: profileRoute, icon: User },
    { id: 'editor', label: t('nav.editor'), desc: t('nav.editorDesc'), to: '/editor', icon: PenTool },
  ];

  const activeMeta = navItems.find((item) => item.id === activePillar) ?? navItems[2];
  const ActiveIcon = activeMeta.icon;

  const handleOpenSettingsHub = () => {
    setUserMenuOpen(false);
    if (isEditorScope) {
      openView({ type: 'settings', title: t('settings.workspaceSettingsTitle'), settingsSection: 'personal_profile' });
      setRightSidebarOpen(true);
      return;
    }
    navigate('/settings');
  };

  const handleAuthAction = async () => {
    setUserMenuOpen(false);
    if (user) await signOut();
    navigate('/auth');
  };

  if (topbarMode === 'hidden') {
    return (
      <div
        data-topbar-mode="hidden"
        data-testid="topbar-zen-reveal"
        className="relative z-40 h-2 shrink-0 bg-transparent hover:h-7 focus-within:h-7 flex items-center justify-center gap-2 transition-all group border-b border-transparent hover:border-border/60"
      >
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => chromeLayoutService.setTopBarMode('full', isMobile ? 'mobile' : 'desktop')}
          className="h-5 px-2 sidra-text-2xs gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
        >
          <Eye className="h-3 w-3" />
          Show TopBar ({brand.shortName || 'Sidra'})
        </Button>
        <div className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
          <WorkspaceLayoutPopover compact open={displayMenuOpen} onOpenChange={setDisplayMenuOpen} />
        </div>
      </div>
    );
  }

  const leftSlots = topBarRegistry.getSlotItems('left');
  const centerSlots = topBarRegistry.getSlotItems('center');
  const rightSlots = topBarRegistry.getSlotItems('right');

  const renderSlot = (slot: RegisteredTopBarSlotDescriptor) => {
    if (slot.id === 'pillar-nav') {
      return (
        <React.Fragment key={slot.id}>
          <nav aria-label="Navigasi 3 Pilar" className="hidden md:inline-flex items-center gap-1 rounded-full bg-elevated/90 border border-border/80 p-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePillar === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.to)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-full px-3 py-1 sidra-text-xs font-medium transition-all',
                    isActive ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="md:hidden">
            <Popover open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" aria-label="Pilih Halaman Aktif" className="h-8 px-2.5 rounded-full gap-1.5 sidra-text-xs bg-elevated/80 border-border/80">
                  <ActiveIcon className="h-3.5 w-3.5 text-primary" />
                  <span className="font-medium">{isSettingsRoute ? 'Settings' : activeMeta.label}</span>
                  <ChevronDown className="h-3 w-3 text-muted-foreground" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-56 p-1.5 space-y-0.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activePillar === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        navigate(item.to);
                        setMobileNavOpen(false);
                      }}
                      className={cn('w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 transition-colors', isActive ? 'bg-primary/12 text-primary' : 'hover:bg-elevated text-foreground')}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Icon className="h-4 w-4 shrink-0" />
                        <div className="min-w-0">
                          <p className="sidra-text-xs font-semibold leading-tight">{item.label}</p>
                          <p className="sidra-text-2xs text-muted-foreground truncate">{item.desc}</p>
                        </div>
                      </div>
                      {isActive && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </PopoverContent>
            </Popover>
          </div>
        </React.Fragment>
      );
    }

    if (slot.id === 'brand-wordmark') {
      return (
        <button key={slot.id} type="button" onClick={() => navigate('/explore')} className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full hover:bg-elevated/60 transition-colors">
          <SidraBrandMark size={20} className="shrink-0" />
          <span className="sidra-text-sm font-bold tracking-tight text-foreground">{brand.shortName || 'Sidra'}</span>
        </button>
      );
    }

    if (slot.id === 'profile-menu') {
      return (
        <WorkspaceHeaderProfileMenu
          key={slot.id}
          open={userMenuOpen}
          onOpenChange={setUserMenuOpen}
          avatarUrl={profile?.avatar_url}
          displayName={displayName}
          initials={initials}
          handle={handle}
          accountStatus={profile?.account_status}
          isAuthenticated={Boolean(user)}
          isEditorScope={isEditorScope}
          onOpenSettingsHub={handleOpenSettingsHub}
          onOpenFullSettings={() => {
            setUserMenuOpen(false);
            navigate('/settings');
          }}
          onOpenVaults={() => {
            setUserMenuOpen(false);
            navigate(handle ? `/@${handle}?tab=vaults` : '/profile?tab=vaults');
          }}
          onAuthAction={handleAuthAction}
        />
      );
    }

    return slot.render ? (
      <ChromeSurfaceSlot
        key={slot.id}
        surface="topbar"
        itemId={slot.id}
        render={() => <div data-topbar-slot-id={slot.id}>{slot.render!()}</div>}
      />
    ) : null;
  };

  const isAnyMenuOpen = mobileNavOpen || userMenuOpen || displayMenuOpen;

  return (
    <header
      data-topbar-mode={topbarMode}
      onClick={() => {
        if (topbarMode === 'auto-hide' && !autoHidePeek) setAutoHidePeek(true);
      }}
      onMouseLeave={() => {
        if (autoHidePeek && !isAnyMenuOpen) setAutoHidePeek(false);
      }}
      className={cn(
        'sticky top-0 z-40 shrink-0 border-b border-border/80 bg-surface/95 backdrop-blur-md px-3 md:px-5 grid grid-cols-[1fr_auto_1fr] items-center gap-2 transition-all',
        topbarMode === 'compact' && (isEditorScope ? 'h-9 hidden' : 'h-9'),
        topbarMode === 'full' && 'h-12',
        topbarMode === 'auto-hide' &&
          (isAnyMenuOpen || autoHidePeek
            ? 'absolute top-0 inset-x-0 z-50 h-12 opacity-100 shadow-md'
            : 'absolute top-0 inset-x-0 z-50 h-2 opacity-0 overflow-hidden hover:h-12 hover:opacity-100 focus-within:h-12 focus-within:opacity-100'),
      )}
    >
      <div className="flex items-center justify-start gap-2 min-w-0">{leftSlots.map(renderSlot)}</div>
      <div className="justify-self-center flex items-center gap-2">{centerSlots.map(renderSlot)}</div>
      <div className="flex items-center justify-end gap-2">
        {rightSlots.map(renderSlot)}
        <WorkspaceLayoutPopover
          compact={topbarMode === 'compact'}
          open={displayMenuOpen}
          onOpenChange={setDisplayMenuOpen}
        />
      </div>
        <div className="flex items-center justify-start gap-1.5 min-w-0">
        {leftSlots.map(renderSlot)}

        {/* Quick Launch Icons: Canvas & Explorer Views */}
        <div className="flex items-center gap-0.5 shrink-0 ml-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => openGraphCanvas('graph')}
            className="h-8 w-8 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent/50"
            title="Open Canvas View"
            aria-label="Open Canvas View"
          >
            <Network className="w-4 h-4" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => openDeepExplorerTab()}
            className="h-8 w-8 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent/50"
            title="Open Explorer Views (Table · Cards · Tree)"
            aria-label="Open Explorer Views"
          >
            <Compass className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </header>
  );
}
