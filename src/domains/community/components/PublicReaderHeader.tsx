import { useContext } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Menu, Network, Share2, X } from "lucide-react";
import { AuthContext } from "@/domains/auth/shared/hooks/authContext";
import type { PublicVaultInfo } from "@/domains/community/shared/api/PublicReaderService";
import { PublicReaderQuickPreferencesPopover } from "@/domains/community/components/PublicReaderQuickPreferencesPopover";
import { SidraBrandMark } from "@/global/components/SidraBrandMark";
import { Avatar, AvatarFallback, AvatarImage } from "@/global/ui/avatar";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { useBrandConfig } from "@/global/config/brand.config";

interface PublicReaderHeaderProps {
  vaultInfo: PublicVaultInfo;
  currentUsername: string;
  currentVaultSlug: string;
  activeView: "content" | "graph";
  onChangeView: (view: "content" | "graph") => void;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  onShare: () => void;
}

/** Cohesive compact top navigation bar for the Public Reader shell. */
export function PublicReaderHeader({
  vaultInfo,
  currentUsername,
  currentVaultSlug,
  activeView,
  onChangeView,
  isSidebarOpen,
  onToggleSidebar,
  onShare,
}: PublicReaderHeaderProps) {
  const brand = useBrandConfig();
  const auth = useContext(AuthContext);
  const isAuthenticated = Boolean(auth?.user);

  return (
    <header className="h-14 shrink-0 border-b border-border/80 bg-background/90 backdrop-blur-md px-3 sm:px-4 flex items-center justify-between gap-2 z-30">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="md:hidden h-9 w-9 shrink-0"
          onClick={onToggleSidebar}
          aria-label={isSidebarOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
        >
          {isSidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </Button>

        <Link
          to="/explore"
          aria-label="Kembali ke Explore"
          className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-muted/40 px-2.5 py-1 sidra-text-2xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
        >
          <SidraBrandMark size={15} className="shrink-0" />
          <span>Explore</span>
        </Link>

        {/* Breadcrumb Penulis & Vault */}
        <div className="flex items-center gap-1.5 sm:gap-2 text-xs md:text-sm font-semibold min-w-0">
          <Link
            to={
              vaultInfo.id.startsWith("profile-")
                ? `/${currentUsername}`
                : `/${currentUsername}/${currentVaultSlug}`
            }
            className="flex items-center gap-1.5 sm:gap-2 hover:opacity-80 transition-opacity shrink-0"
          >
            <Avatar className="w-6 h-6 border border-border">
              {vaultInfo.owner.avatarUrl && <AvatarImage src={vaultInfo.owner.avatarUrl} alt={currentUsername} />}
              <AvatarFallback className="sidra-text-2xs bg-primary/10 text-primary font-bold">
                {currentUsername.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <span className="text-muted-foreground font-normal hidden sm:inline">@{currentUsername}</span>
          </Link>
          <span className="text-muted-foreground/40 hidden sm:inline">/</span>
          <span className="font-semibold text-foreground truncate max-w-[130px] sm:max-w-xs">
            {vaultInfo.name}
          </span>
        </div>

        <Badge
          variant="secondary"
          className="hidden lg:inline-flex sidra-text-2xs h-4 font-normal px-1.5"
        >
          Publik
        </Badge>
      </div>

      {/* View Switcher & Action Tools */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <div className="flex items-center p-0.5 rounded-lg border border-border bg-muted/40">
          <Button
            type="button"
            variant={activeView === "content" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => onChangeView("content")}
            aria-label="Tampilan Dokumen"
            className="h-7 px-2 sm:px-2.5 text-xs gap-1.5"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Dokumen</span>
          </Button>
          <Button
            type="button"
            variant={activeView === "graph" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => onChangeView("graph")}
            aria-label="Tampilan Graf Visual"
            className="h-7 px-2 sm:px-2.5 text-xs gap-1.5"
          >
            <Network className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Graf Visual</span>
          </Button>
        </div>

        <PublicReaderQuickPreferencesPopover />

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onShare}
          aria-label="Bagikan tautan halaman ini"
          title="Bagikan tautan halaman ini"
          className="h-9 w-9 sm:h-8 sm:w-8 text-muted-foreground hover:text-foreground"
        >
          <Share2 className="w-4 h-4" />
        </Button>

        <Link to={isAuthenticated ? "/editor" : "/auth"}>
          <Button variant="outline" size="sm" className="h-8 text-xs gap-1 hidden md:flex">
            <span>{isAuthenticated ? "Buka Editor" : `Masuk ke ${brand.name}`}</span>
          </Button>
        </Link>
      </div>
    </header>
  );
}
