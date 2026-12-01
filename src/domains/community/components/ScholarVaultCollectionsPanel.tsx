import { Cloud, FolderLock, Globe, HardDrive, Pin, Users } from "lucide-react";
import { cn } from "@/global/utils";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import type { PresentationLens } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import type {
  CommunityStorageOrigin,
  CommunityVaultItem,
} from "@/domains/community/shared/utils/communityCatalogData";
import { CommunitySvgThumbnail } from "@/domains/community/components/CommunitySvgThumbnail";

const ORIGIN_BADGES: Record<
  CommunityStorageOrigin,
  { label: string; variant: "info" | "warning" | "success" | "secondary" }
> = {
  public_listed: { label: "Public Listed", variant: "success" },
  public_unlisted: { label: "Unlisted", variant: "info" },
  shared: { label: "Shared Tim", variant: "info" },
  cloud_private: { label: "Cloud Private", variant: "secondary" },
  local_folder: { label: "Local Folder (FS API)", variant: "warning" },
  indexed_db: { label: "IndexedDB Offline", variant: "warning" },
};

const LENS_LABELS: Record<PresentationLens, string> = {
  atlas: "Lens: Atlas",
  publication: "Lens: Publication",
  course: "Lens: Course",
  template: "Lens: Template",
};

interface ScholarVaultCollectionsPanelProps {
  mode: "public" | "shared" | "private_local";
  vaults: readonly CommunityVaultItem[];
  effectiveVisitorView: boolean;
  pinnedVaultIds: readonly string[];
  onTogglePinVault: (vaultId: string) => void;
  onOpenVaultReader: (vaultSlug: string) => void;
  onOpenEditor: (vaultId?: string) => void;
}

export function ScholarVaultCollectionsPanel({
  mode,
  vaults,
  effectiveVisitorView,
  pinnedVaultIds,
  onTogglePinVault,
  onOpenVaultReader,
  onOpenEditor,
}: ScholarVaultCollectionsPanelProps) {
  if (vaults.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/40 p-8 text-center space-y-2">
        <p className="text-sm font-medium text-foreground">
          {mode === "public"
            ? "Belum ada vault berstatus publik pada profil ini."
            : mode === "shared"
              ? "Belum ada vault kolaborasi bersama yang dibagikan kepada Anda."
              : "Belum ada vault lokal atau pribadi tersimpan."}
        </p>
        {!effectiveVisitorView && (
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenEditor()}>
            Buka Workspace Editor
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {vaults.map((vault) => {
        const originMeta = ORIGIN_BADGES[vault.origin];
        const isPinned = pinnedVaultIds.includes(vault.id);
        return (
          <div
            key={vault.id}
            data-scholar-vault-id={vault.id}
            className="rounded-2xl border border-border/80 bg-card p-4 flex flex-col justify-between gap-3"
          >
            <div className="space-y-3">
              {mode === "public" && <CommunitySvgThumbnail kind={vault.svgKind} compact className="rounded-xl" />}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Badge variant={originMeta.variant} className="sidra-text-2xs gap-1">
                    {mode === "shared" && <Users className="h-3 w-3" />}
                    {vault.origin === "local_folder" && <HardDrive className="h-3 w-3" />}
                    {vault.origin === "cloud_private" && <Cloud className="h-3 w-3" />}
                    {vault.origin === "public_unlisted" && <Globe className="h-3 w-3" />}
                    {vault.origin === "indexed_db" && <FolderLock className="h-3 w-3" />}
                    {originMeta.label}
                  </Badge>
                  <Badge variant="outline" className="sidra-text-2xs">
                    {LENS_LABELS[vault.lens]}
                  </Badge>
                  <Badge variant="secondary" className="sidra-text-2xs capitalize">
                    Mode: {vault.primaryMode}
                  </Badge>
                </div>

                {!effectiveVisitorView && (
                  <button
                    type="button"
                    onClick={() => onTogglePinVault(vault.id)}
                    className={cn(
                      "inline-flex items-center gap-1 px-2 py-0.5 rounded-full border sidra-text-2xs transition-colors",
                      isPinned
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                    title="Sematkan ke Sorotan Profil"
                  >
                    <Pin className="h-3 w-3" /> {isPinned ? "Pinned" : "Pin"}
                  </button>
                )}
              </div>

              <div>
                <h3 className="text-base font-semibold text-foreground">{vault.title}</h3>
                <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{vault.description}</p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-border/50 gap-2">
              <span className="sidra-text-2xs text-muted-foreground">
                {vault.notesCount} catatan · {mode === "public" ? "CC BY-SA 4.0" : vault.updatedAt}
              </span>
              <div className="flex items-center gap-1.5">
                {mode === "public" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 rounded-full text-xs"
                    onClick={() => onOpenVaultReader(vault.slug)}
                  >
                    Buka Reader
                  </Button>
                )}
                {!effectiveVisitorView && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 rounded-full text-xs"
                    onClick={() => onOpenEditor(vault.id)}
                  >
                    Buka di Editor
                  </Button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
