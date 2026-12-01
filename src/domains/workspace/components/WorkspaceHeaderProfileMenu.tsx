import { ChevronDown, FolderKanban, Languages, LogIn, LogOut, Settings2 } from 'lucide-react';
import { HelpHint } from '@/global/components/HelpHint';
import { useInterfaceProfile, useTranslation } from '@/global/i18n';
import { Avatar, AvatarFallback, AvatarImage } from '@/global/ui/avatar';
import { Badge } from '@/global/ui/badge';
import { Button } from '@/global/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/global/ui/popover';
import { Separator } from '@/global/ui/separator';
import { cn } from '@/global/utils';

interface WorkspaceHeaderProfileMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  avatarUrl?: string | null;
  displayName: string;
  initials: string;
  handle: string | null;
  accountStatus?: string;
  isAuthenticated: boolean;
  isEditorScope: boolean;
  onOpenSettingsHub: () => void;
  onOpenFullSettings: () => void;
  onOpenVaults: () => void;
  onAuthAction: () => void;
}

/** User account popover menu inside the right zone of `WorkspaceGlobalHeader`. */
export function WorkspaceHeaderProfileMenu({
  open,
  onOpenChange,
  avatarUrl,
  displayName,
  initials,
  handle,
  accountStatus,
  isAuthenticated,
  isEditorScope,
  onOpenSettingsHub,
  onOpenFullSettings,
  onOpenVaults,
  onAuthAction,
}: WorkspaceHeaderProfileMenuProps) {
  const { t, locale, setLocale } = useTranslation();
  const { interfaceProfile } = useInterfaceProfile();

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t('nav.menuLabel')}
          className="h-8 px-1.5 sm:px-2.5 rounded-full border border-border/70 bg-elevated/75 hover:bg-elevated gap-1.5"
        >
          <Avatar className="h-6 w-6 border border-primary/40">
            {avatarUrl && <AvatarImage src={avatarUrl} alt={displayName} />}
            <AvatarFallback className="bg-primary/15 text-primary sidra-text-2xs font-bold">{initials}</AvatarFallback>
          </Avatar>
          <span className="hidden sm:inline sidra-text-xs font-medium text-foreground max-w-[140px] truncate">
            {handle ? `@${handle}` : t('nav.guestMode')}
          </span>
          <ChevronDown className="h-3 w-3 text-muted-foreground shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-3 space-y-2.5">
        <div className="flex items-center gap-2.5">
          <Avatar className="h-9 w-9 border border-primary/40 shrink-0">
            {avatarUrl && <AvatarImage src={avatarUrl} alt={displayName} />}
            <AvatarFallback className="bg-primary/15 text-primary sidra-text-xs font-bold">{initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="sidra-text-xs font-semibold truncate">{displayName}</p>
            <p className="sidra-text-2xs font-mono text-primary truncate">{handle ? `@${handle}` : t('nav.localVault')}</p>
          </div>
          <Badge variant={isAuthenticated ? 'success' : 'info'} className="sidra-text-2xs shrink-0">
            {accountStatus ?? (isAuthenticated ? 'approved' : 'guest')}
          </Badge>
        </div>

        <div
          data-testid="header-locale-toggle"
          data-locale={locale}
          className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/30 px-2.5 py-1.5 gap-2"
        >
          <span className="inline-flex items-center gap-1.5 sidra-text-2xs text-muted-foreground">
            <Languages className="h-3.5 w-3.5 text-primary" />
            <span>{t('settings.languageLabel')}</span>
          </span>
          <div className="inline-flex rounded-md border border-border bg-background p-0.5">
            {(['en', 'id'] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                data-testid={`locale-btn-${lang}`}
                aria-pressed={locale === lang}
                onClick={() => setLocale(lang)}
                className={cn(
                  'px-2 py-0.5 rounded sidra-text-2xs font-mono uppercase transition-colors',
                  locale === lang ? 'bg-primary text-primary-foreground font-semibold' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between px-1 sidra-text-2xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <span>{t('settings.interfaceProfileLabel')}:</span>
            <strong className="text-foreground capitalize">{t(`profiles.${interfaceProfile}` as const)}</strong>
          </span>
          <HelpHint topic="interface-profile" />
        </div>

        <Separator />
        <button
          type="button"
          onClick={onOpenSettingsHub}
          className="w-full rounded-xl px-3 py-2 flex items-center justify-between bg-primary/12 hover:bg-primary/20 text-primary transition-colors"
        >
          <span className="inline-flex items-center gap-2 sidra-text-xs font-semibold">
            <Settings2 className="h-4 w-4" /> {t('nav.settingsHub')}
          </span>
          <Badge variant="info" className="sidra-text-2xs">
            {isEditorScope ? t('nav.workspaceTab') : t('nav.fullPage')}
          </Badge>
        </button>
        {isEditorScope && (
          <button
            type="button"
            onClick={onOpenFullSettings}
            className="w-full text-left px-3 py-1.5 rounded-lg sidra-text-2xs text-muted-foreground hover:text-foreground hover:bg-elevated transition-colors"
          >
            {t('nav.openFullSettings')}
          </button>
        )}
        <Separator />
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" className="flex-1 h-8 sidra-text-2xs gap-1" onClick={onOpenVaults}>
            <FolderKanban className="h-3.5 w-3.5" /> {t('nav.vaultCollection')}
          </Button>
          <Button variant="ghost" size="sm" className="h-8 px-2.5 sidra-text-2xs gap-1 text-muted-foreground hover:text-foreground" onClick={onAuthAction}>
            {isAuthenticated ? <LogOut className="h-3.5 w-3.5" /> : <LogIn className="h-3.5 w-3.5" />}
            <span>{isAuthenticated ? t('nav.signOut') : t('nav.signIn')}</span>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
