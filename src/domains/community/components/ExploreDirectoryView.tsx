import { ArrowUpRight, Compass, RefreshCw, Search, Sparkles, Users } from "lucide-react";
import { cn } from "@/global/utils";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Input } from "@/global/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/global/ui/select";
import type { ExploreLensFilter } from "@/domains/community/shared/utils/communityCatalogData";
import { useExploreDirectoryController } from "@/domains/community/shared/hooks/useExploreDirectoryController";
import { ExploreArtifactCard } from "@/domains/community/components/ExploreArtifactCard";
import { ExploreQuickPeekDrawer } from "@/domains/community/components/ExploreQuickPeekDrawer";
import { ExploreTopicHubPanel } from "@/domains/community/components/ExploreTopicHubPanel";
import { SettingsIdealReferencePackCard } from "@/domains/settings/components/SettingsIdealReferencePackCard";

const FORMAT_CHIPS: readonly { id: ExploreLensFilter; label: string }[] = [
  { id: "all", label: "Semua" },
  { id: "atlas", label: "Atlas" },
  { id: "publication", label: "Publication" },
  { id: "course", label: "Course" },
  { id: "template", label: "Templates" },
];

/** Open discovery directory (`/explore` & `/explore/topic/:topicSlug`) wired to Fase 4 DB. */
export function ExploreDirectoryView() {
  const c = useExploreDirectoryController();

  return (
    <div data-testid="explore-directory" className="w-full max-w-6xl mx-auto px-4 md:px-6 py-6 space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-[auto_1fr_auto] items-center gap-3">
        <div className="inline-flex rounded-full border border-border bg-card p-1 justify-self-start">
          <button
            type="button"
            data-explore-tab="discover"
            onClick={() => c.setSubTab("discover")}
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors",
              c.subTab === "discover" ? "bg-muted text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Compass className="h-3.5 w-3.5" /> Discover
          </button>
          <button
            type="button"
            data-explore-tab="following"
            onClick={() => c.setSubTab("following")}
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors",
              c.subTab === "following" ? "bg-muted text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Users className="h-3.5 w-3.5" /> Following
          </button>
        </div>

        <div className="relative w-full max-w-md mx-auto">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input
            value={c.searchQuery}
            onChange={(e) => c.setSearchQuery(e.target.value)}
            aria-label="Cari di Explore"
            placeholder="Cari @scholar, topic:slug, preset .sidra/config.json..."
            className="pl-9 h-9 rounded-full bg-card border-border text-xs"
          />
        </div>

        <div className="flex items-center gap-2 justify-self-start md:justify-self-end">
          <Select value={c.selectedTopic} onValueChange={c.setSelectedTopic}>
            <SelectTrigger aria-label="Filter Topik" className="h-8 w-40 rounded-full bg-card px-3 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {c.availableTopics.map((topic) => (
                <SelectItem key={topic} value={topic} className="text-xs">
                  {topic}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-full"
            onClick={() => void c.loadDirectory()}
            aria-label="Segarkan Explore"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", c.isLoading && "animate-spin")} />
          </Button>
          {c.ownHandle && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 rounded-full text-xs gap-1"
              onClick={() => c.navigateToProfile(c.ownHandle)}
            >
              <span>@{c.ownHandle}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-start md:justify-center gap-1.5 overflow-x-auto no-scrollbar">
        {FORMAT_CHIPS.map((chip) => (
          <button
            key={chip.id}
            type="button"
            data-explore-lens={chip.id}
            onClick={() => c.setSelectedLens(chip.id)}
            className={cn(
              "px-3.5 py-1 rounded-full text-xs font-medium border transition-colors whitespace-nowrap",
              c.selectedLens === chip.id
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-muted-foreground border-border/80 hover:text-foreground",
            )}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {c.topicHubSummary && (
        <ExploreTopicHubPanel summary={c.topicHubSummary} onClearTopic={c.clearTopicHub} />
      )}

      {!c.topicHubSummary && c.learningPaths.length > 0 && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {c.learningPaths.map((path) => (
            <button
              key={path.id}
              type="button"
              data-learning-path-id={path.id}
              onClick={() => c.openQuickPeek(path.targetArtifactId)}
              className="text-left rounded-xl border border-border/70 bg-card/80 hover:bg-muted/40 hover:border-primary/40 transition-all px-3.5 py-3 flex items-center justify-between gap-3 group"
            >
              <div className="min-w-0 space-y-0.5">
                <span className="sidra-text-2xs text-primary font-medium inline-flex items-center gap-1">
                  <Sparkles className="h-3 w-3" /> {path.badge}
                </span>
                <p className="text-xs font-semibold truncate group-hover:text-primary transition-colors">
                  {path.title}
                </p>
              </div>
              <Badge variant="outline" className="sidra-text-2xs shrink-0">
                {path.notesLabel}
              </Badge>
            </button>
          ))}
        </section>
      )}

      {c.isLoading ? (
        <div
          data-testid="explore-loading-skeleton"
          aria-busy="true"
          aria-label="Memuat direktori Explore"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="rounded-2xl border border-border/70 bg-card/50 p-5 space-y-3 animate-pulse">
              <div className="flex items-center justify-between gap-2">
                <div className="h-4 w-20 rounded-full bg-muted" />
                <div className="h-4 w-14 rounded-full bg-muted" />
              </div>
              <div className="h-5 w-3/4 rounded bg-muted" />
              <div className="space-y-1.5">
                <div className="h-3 w-full rounded bg-muted/80" />
                <div className="h-3 w-5/6 rounded bg-muted/80" />
              </div>
            </div>
          ))}
        </div>
      ) : c.artifacts.length === 0 ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-dashed border-border bg-card/40 p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-foreground">
              Belum ada vault bervisibilitas Public Listed di Explore.
            </p>
            <p className="text-xs text-muted-foreground max-w-lg mx-auto">
              Publikasikan vault Anda dengan status <code className="font-mono">public_listed</code> lewat Share · Access · Versions, atau pasang 5 Ideal Working Vaults resmi untuk mengisi katalog ini.
            </p>
          </div>
          {c.user && <SettingsIdealReferencePackCard compact onProvisioned={c.loadDirectory} />}
        </div>
      ) : c.filteredArtifacts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/40 p-10 text-center space-y-2">
          <p className="text-sm font-medium">
            Tidak ada karya atau preset publik yang cocok dengan filter ini.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={c.resetAllFilters}>
            Reset Filter
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {c.filteredArtifacts.map((card) => (
            <ExploreArtifactCard
              key={card.id}
              card={card}
              isSparked={c.sparkedIds.includes(card.id)}
              isBookmarked={c.bookmarkedIds.includes(card.id)}
              onToggleSpark={c.toggleSpark}
              onToggleBookmark={c.toggleBookmark}
              onOpenQuickPeek={(item) => c.openQuickPeek(item.id)}
              onSelectTopic={c.selectTopicChip}
              onOpenSparks={(item) => c.openQuickPeek(item.id)}
            />
          ))}
        </div>
      )}

      <ExploreQuickPeekDrawer
        artifact={c.quickPeekArtifact}
        allWorks={c.artifacts}
        isFollowing={c.quickPeekArtifact ? c.followingHandles.includes(c.quickPeekArtifact.authorHandle) : false}
        onClose={c.closeQuickPeek}
        onForkWithPreset={c.handleFork}
        onToggleFollow={c.toggleFollow}
      />
    </div>
  );
}
