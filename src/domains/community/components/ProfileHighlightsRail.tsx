import { Pin, Plus, Sparkles } from "lucide-react";
import { cn } from "@/global/utils";
import type { CommunityVaultItem } from "@/domains/community/shared/utils/communityCatalogData";

interface ProfileHighlightsRailProps {
  publicVaults: readonly CommunityVaultItem[];
  pinnedVaultIds: readonly string[];
  selectedVaultSlug: string | null;
  effectiveVisitorView: boolean;
  onSelectHighlight: (slug: string | null) => void;
  onManagePins: () => void;
}

/**
 * Zone 3 (Instagram Story Highlights Rail): horizontal scrollable strip of pinned or
 * featured vaults for 1-click filtering across Karya and Vaults tabs.
 */
export function ProfileHighlightsRail({
  publicVaults,
  pinnedVaultIds,
  selectedVaultSlug,
  effectiveVisitorView,
  onSelectHighlight,
  onManagePins,
}: ProfileHighlightsRailProps) {
  const orderedVaults = [
    ...publicVaults.filter((v) => pinnedVaultIds.includes(v.id)),
    ...publicVaults.filter((v) => !pinnedVaultIds.includes(v.id)),
  ];

  if (orderedVaults.length === 0 && effectiveVisitorView) {
    return null;
  }

  return (
    <section
      aria-label="Sorotan Vault Profil"
      className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 min-w-0"
    >
      <button
        type="button"
        onClick={() => onSelectHighlight(null)}
        className={cn(
          "px-3 py-1.5 rounded-full border sidra-text-2xs font-medium whitespace-nowrap transition-colors inline-flex items-center gap-1.5 shrink-0",
          selectedVaultSlug === null
            ? "bg-primary text-primary-foreground border-primary"
            : "bg-card border-border/80 text-muted-foreground hover:text-foreground",
        )}
      >
        <Sparkles className="h-3 w-3 shrink-0" />
        <span>Semua Sorotan</span>
      </button>

      {orderedVaults.map((vault) => {
        const isPinned = pinnedVaultIds.includes(vault.id);
        const isSelected = selectedVaultSlug === vault.slug;
        return (
          <button
            key={vault.id}
            type="button"
            onClick={() => onSelectHighlight(isSelected ? null : vault.slug)}
            className={cn(
              "px-3 py-1.5 rounded-full border sidra-text-2xs font-medium whitespace-nowrap transition-colors inline-flex items-center gap-1.5 shrink-0",
              isSelected
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card border-border/80 text-foreground hover:border-primary/45",
            )}
          >
            {isPinned && <Pin className="h-3 w-3 text-warning shrink-0" />}
            <span>{vault.title}</span>
          </button>
        );
      })}

      {!effectiveVisitorView && (
        <button
          type="button"
          onClick={onManagePins}
          className="px-3 py-1.5 rounded-full border border-dashed border-border sidra-text-2xs font-medium whitespace-nowrap text-muted-foreground hover:text-foreground hover:border-primary/45 transition-colors inline-flex items-center gap-1 shrink-0"
        >
          <Plus className="h-3 w-3 shrink-0" />
          <span>Sematkan Vault</span>
        </button>
      )}
    </section>
  );
}
