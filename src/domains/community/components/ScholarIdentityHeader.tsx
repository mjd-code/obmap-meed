import { useState } from "react";
import {
  Award,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Pencil,
  PenTool,
  Plus,
  Settings2,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/global/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/global/ui/avatar";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Input } from "@/global/ui/input";
import type { CommunityScholarRecord } from "@/domains/community/shared/utils/communityCatalogData";

interface ScholarIdentityHeaderProps {
  scholar: CommunityScholarRecord;
  isOwner: boolean;
  effectiveVisitorView: boolean;
  isPreviewAsVisitor: boolean;
  bio: string;
  pinnedCount: number;
  isFollowing: boolean;
  onSaveBio: (nextBio: string) => void;
  onTogglePreviewAsVisitor: () => void;
  onToggleFollow: (handle: string) => void;
  onCreateVault?: () => void;
  onOpenEditor: () => void;
  onOpenAccountSettings: () => void;
}

export function ScholarIdentityHeader({
  scholar,
  isOwner,
  effectiveVisitorView,
  isPreviewAsVisitor,
  bio,
  pinnedCount,
  isFollowing,
  onSaveBio,
  onTogglePreviewAsVisitor,
  onToggleFollow,
  onCreateVault,
  onOpenEditor,
  onOpenAccountSettings,
}: ScholarIdentityHeaderProps) {
  const [editingBio, setEditingBio] = useState(false);
  const [draftBio, setDraftBio] = useState(bio);

  const handleSave = () => {
    onSaveBio(draftBio.trim() || scholar.bio);
    setEditingBio(false);
  };

  return (
    <>
      {isOwner && isPreviewAsVisitor && (
        <div
          data-testid="visitor-preview-banner"
          className="rounded-xl border border-info/35 bg-info/10 px-4 py-2 flex items-center justify-between gap-3"
        >
          <span className="text-xs text-info font-medium inline-flex items-center gap-2">
            <Eye className="h-4 w-4 shrink-0" />
            Pratinjau Pengunjung Aktif - Tab & vault privat disembunyikan.
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 rounded-full text-xs shrink-0"
            onClick={onTogglePreviewAsVisitor}
          >
            Kembali ke Owner
          </Button>
        </div>
      )}

      <section className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 space-y-4 min-w-0">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 min-w-0">
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <Avatar className="h-14 w-14 border border-primary/40 shrink-0">
              {scholar.avatarUrl && <AvatarImage src={scholar.avatarUrl} alt={scholar.name} />}
              <AvatarFallback className="bg-primary/15 text-primary font-bold text-base">
                {scholar.initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 space-y-1 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-bold tracking-tight truncate text-foreground">
                  {scholar.name}
                </h1>
                {scholar.verifiedScholar && (
                  <Badge variant="info" className="sidra-text-2xs gap-1">
                    <CheckCircle2 className="h-3 w-3" /> Verified
                  </Badge>
                )}
                {scholar.isMentor && (
                  <Badge
                    variant="secondary"
                    data-testid="scholar-header-mentor-badge"
                    className="sidra-text-2xs gap-1 text-primary border-primary/30"
                  >
                    <Award className="h-3 w-3" /> Mentor
                  </Badge>
                )}
                {!effectiveVisitorView && (
                  <Badge variant="outline" className="sidra-text-2xs">
                    {pinnedCount} Pinned
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-xs font-mono text-primary truncate">
                  {scholar.handle}
                  {scholar.affiliation ? ` · ${scholar.affiliation}` : ""}
                </p>
                {scholar.orcid && (
                  <a
                    href={`https://orcid.org/${scholar.orcid}`}
                    target="_blank"
                    rel="noreferrer"
                    className="sidra-text-2xs font-mono text-muted-foreground hover:text-primary underline decoration-dotted"
                  >
                    ORCID {scholar.orcid}
                  </a>
                )}
              </div>
              {scholar.headline && (
                <p className="sidra-text-xs font-medium text-foreground/90 truncate">
                  {scholar.headline}
                </p>
              )}

              {editingBio && !effectiveVisitorView ? (
                <div className="flex items-center gap-1.5 pt-1">
                  <Input
                    value={draftBio}
                    onChange={(e) => setDraftBio(e.target.value)}
                    aria-label="Edit bio input"
                    className="h-7 text-xs flex-1"
                  />
                  <Button type="button" size="icon-sm" className="h-7 w-7" onClick={handleSave} aria-label="Simpan bio">
                    <Check className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 min-w-0">
                  <p className="text-xs text-muted-foreground line-clamp-1">{bio}</p>
                  {!effectiveVisitorView && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftBio(bio);
                        setEditingBio(true);
                      }}
                      className="text-muted-foreground hover:text-primary shrink-0"
                      aria-label="Edit bio singkat"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {isOwner && (
              <Button
                type="button"
                variant={isPreviewAsVisitor ? "default" : "outline"}
                size="sm"
                data-action="toggle-visitor-preview"
                className="h-8 rounded-full gap-1.5 text-xs"
                onClick={onTogglePreviewAsVisitor}
              >
                {isPreviewAsVisitor ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {isPreviewAsVisitor ? "Exit Preview" : "Preview as Visitor"}
              </Button>
            )}

            {effectiveVisitorView ? (
              <Button
                type="button"
                size="sm"
                variant={isFollowing ? "secondary" : "default"}
                className="h-8 rounded-full text-xs"
                onClick={() => onToggleFollow(scholar.handle)}
              >
                {isFollowing ? "Following" : "+ Follow"}
              </Button>
            ) : (
              <>
                {onCreateVault && (
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 rounded-full gap-1.5 text-xs"
                    onClick={onCreateVault}
                  >
                    <Plus className="h-3.5 w-3.5" /> Vault Baru
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant={onCreateVault ? "outline" : "default"}
                  className="h-8 rounded-full gap-1.5 text-xs"
                  onClick={onOpenEditor}
                >
                  <PenTool className="h-3.5 w-3.5" /> Buka Editor
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="rounded-full"
                  aria-label="Pengaturan Akun"
                  title="Pengaturan Akun"
                  onClick={onOpenAccountSettings}
                >
                  <Settings2 className="h-4 w-4" />
                </Button>
              </>
            )}

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="rounded-full"
              aria-label="Bagikan Profil"
              onClick={() => {
                const profileUrl =
                  typeof window !== "undefined"
                    ? `${window.location.origin}/@${scholar.normalizedHandle}`
                    : `/@${scholar.normalizedHandle}`;
                navigator.clipboard?.writeText(profileUrl);
                toast.success(`URL /@${scholar.normalizedHandle} disalin.`);
              }}
            >
              <Share2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div
          className={cn(
            "grid gap-y-3 sm:divide-x divide-border/60 pt-3 border-t border-border/60 text-center",
            typeof scholar.stats.followersCount === "number" &&
              typeof scholar.stats.lmsMastery === "number"
              ? "grid-cols-2 sm:grid-cols-5"
              : typeof scholar.stats.followersCount === "number" ||
                  typeof scholar.stats.lmsMastery === "number"
                ? "grid-cols-2 sm:grid-cols-4"
                : "grid-cols-3",
          )}
        >
          <div className="px-2">
            <p className="text-base font-bold text-foreground">{scholar.stats.citations}</p>
            <p className="sidra-text-2xs text-muted-foreground">Sitasi</p>
          </div>
          <div className="px-2">
            <p className="text-base font-bold text-foreground">{scholar.stats.publishedWorks}</p>
            <p className="sidra-text-2xs text-muted-foreground">Works</p>
          </div>
          <div className="px-2">
            <p className="text-base font-bold text-foreground">{scholar.stats.publicVaults}</p>
            <p className="sidra-text-2xs text-muted-foreground">Vault Publik</p>
          </div>
          {typeof scholar.stats.followersCount === "number" && (
            <div className="px-2">
              <p className="text-base font-bold text-foreground">{scholar.stats.followersCount}</p>
              <p className="sidra-text-2xs text-muted-foreground">Pengikut</p>
            </div>
          )}
          {typeof scholar.stats.lmsMastery === "number" && (
            <div className="px-2">
              <p className="text-base font-bold text-success">{scholar.stats.lmsMastery}%</p>
              <p className="sidra-text-2xs text-muted-foreground">Study Mastery</p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
