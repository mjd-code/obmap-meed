import { BookOpen, Compass, FolderKanban, GraduationCap, Lock, Sparkles } from "lucide-react";
import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { cn } from "@/global/utils";
import { Button } from "@/global/ui/button";
import { PublicReaderService } from "@/domains/community/shared/api/PublicReaderService";
import type { CanonicalProfileTab } from "@/domains/community/shared/utils/communityCatalogData";
import {
  extractStruggleLog,
  resolveCurriculumLineage,
  type LineageWorkRef,
} from "@/domains/community/shared/utils/proofOfWorkUtils";
import { useScholarProfileController } from "@/domains/community/shared/hooks/useScholarProfileController";
import { ExploreQuickPeekDrawer } from "@/domains/community/components/ExploreQuickPeekDrawer";
import { OwnerMyLearningPanel } from "@/domains/community/components/OwnerMyLearningPanel";
import { ProfileHighlightsRail } from "@/domains/community/components/ProfileHighlightsRail";
import { ProfileHubSkeleton } from "@/domains/community/components/ProfileHubSkeleton";
import { ScholarIdentityHeader } from "@/domains/community/components/ScholarIdentityHeader";
import { ScholarKnowledgeJourneyPanel } from "@/domains/community/components/ScholarKnowledgeJourneyPanel";
import { ScholarVaultCollectionsPanel } from "@/domains/community/components/ScholarVaultCollectionsPanel";
import { ScholarWorkCard } from "@/domains/community/components/ScholarWorkCard";
import { useDashboardVaultController } from "@/domains/dashboard/shared/hooks/useDashboardVaultController";
import { DashboardModalsHost } from "@/domains/dashboard/components/DashboardModalsHost";
import { DashboardVaultPortfolioPanel } from "@/domains/dashboard/components/DashboardVaultPortfolioPanel";
import { ProfileCreatorDashboardStrip } from "@/domains/dashboard/components/ProfileCreatorDashboardStrip";

const PUBLIC_TABS: readonly {
  id: Exclude<CanonicalProfileTab, "my_learning">;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "works", label: "Works", icon: Sparkles },
  { id: "vaults", label: "Vaults", icon: FolderKanban },
  { id: "courses", label: "Network", icon: GraduationCap },
];

/**
 * Unified Profile Hub (`ADR-0027` — Honest Entities):
 * Zone 1 Identity Header · Zone 2 Owner Creator Dashboard · Zone 3 Story Highlights · Zone 4 Tabs.
 */
export function ScholarProfileView({ handle }: { handle: string }) {
  const navigate = useNavigate();
  const ctrl = useScholarProfileController(handle);
  const dashCtrl = useDashboardVaultController({
    remotePublicVaults: ctrl.publicVaults,
    remoteSharedVaults: ctrl.sharedVaults,
    remotePrivateLocalVaults: ctrl.privateLocalVaults,
    initialScope: ctrl.preferredVaultScope,
    onVaultsChanged: ctrl.reloadProfile,
  });

  const catalogByWorkId = useMemo(() => {
    const map = new Map<string, LineageWorkRef>();
    for (const w of ctrl.visibleWorks) {
      if (w.publishedWorkId) map.set(w.publishedWorkId, w);
      map.set(w.id, w);
    }
    return map;
  }, [ctrl.visibleWorks]);

  if (ctrl.isLoading) {
    return <ProfileHubSkeleton />;
  }

  if (!ctrl.scholar) {
    return (
      <div className="max-w-lg mx-auto my-20 p-6 rounded-2xl border border-border bg-card text-center space-y-4">
        <Compass className="w-8 h-8 text-muted-foreground mx-auto" />
        <h1 className="text-xl font-bold text-foreground">Halaman Tidak Ditemukan</h1>
        <p className="text-xs text-muted-foreground">
          Profil cendekiawan yang Anda tuju tidak tersedia atau berada di namespace terproteksi.
        </p>
        <div className="flex items-center justify-center gap-2">
          <Link to="/explore"><Button variant="outline" size="sm">Buka Explore</Button></Link>
          <Link to="/"><Button size="sm">Beranda</Button></Link>
        </div>
      </div>
    );
  }

  const scholar = ctrl.scholar;

  return (
    <div data-testid="scholar-profile-view" className="w-full max-w-6xl mx-auto px-4 md:px-6 py-6 space-y-5">
      {/* ZONA 1: Identity & Primary Actions */}
      <ScholarIdentityHeader
        scholar={scholar}
        isOwner={ctrl.isOwner}
        effectiveVisitorView={ctrl.effectiveVisitorView}
        isPreviewAsVisitor={ctrl.isPreviewAsVisitor}
        bio={ctrl.resolvedBio}
        pinnedCount={ctrl.pinnedVaultIds.length}
        isFollowing={ctrl.followingHandles.includes(scholar.handle)}
        onSaveBio={ctrl.handleSaveBio}
        onTogglePreviewAsVisitor={ctrl.togglePreviewAsVisitor}
        onToggleFollow={ctrl.toggleFollow}
        onCreateVault={!ctrl.effectiveVisitorView ? () => dashCtrl.setCreatePresetId("core-atlas") : undefined}
        onOpenEditor={() => ctrl.openEditor()}
        onOpenAccountSettings={ctrl.openAccountSettings}
      />

      {/* ZONA 2: Professional Creator Dashboard Strip (Owner-Only, Tersembunyi Total saat Visitor / Preview) */}
      {!ctrl.effectiveVisitorView && (
        <ProfileCreatorDashboardStrip
          telemetry={dashCtrl.telemetry}
          existingVaultNames={ctrl.allKnownVaultNames}
          onStartPreset={(presetId) => dashCtrl.setCreatePresetId(presetId)}
          onRefreshVaults={() => {
            void dashCtrl.loadVaults();
            void ctrl.reloadProfile();
          }}
        />
      )}

      {/* ZONA 3: Story Highlights / Pinned Vault Rail */}
      <ProfileHighlightsRail
        publicVaults={ctrl.publicVaults}
        pinnedVaultIds={ctrl.pinnedVaultIds}
        selectedVaultSlug={ctrl.selectedVaultHighlight}
        effectiveVisitorView={ctrl.effectiveVisitorView}
        onSelectHighlight={ctrl.setSelectedVaultHighlight}
        onManagePins={() => ctrl.setProfileSubTab("vaults")}
      />

      {/* ZONA 4: 4 Clean Tabs (Visitor: 3 Tab, Owner: 4 Tab) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3 min-w-0">
        <div role="tablist" aria-label="Navigasi Tab Profil" className="flex items-center gap-1 max-w-full overflow-x-auto no-scrollbar">
          {PUBLIC_TABS.map((t) => {
            const Icon = t.icon;
            const active = ctrl.activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-profile-tab={t.id}
                onClick={() => ctrl.setProfileSubTab(t.id)}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors inline-flex items-center gap-1.5",
                  active ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}

          {!ctrl.effectiveVisitorView && (
            <button
              type="button"
              role="tab"
              aria-selected={ctrl.activeTab === "my_learning"}
              data-profile-owner-tab="my_learning"
              onClick={() => ctrl.setProfileSubTab("my_learning")}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors inline-flex items-center gap-1.5 border border-border/70",
                ctrl.activeTab === "my_learning"
                  ? "bg-warning/15 text-warning border-warning/40"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Lock className="h-3 w-3 shrink-0" />
              <span>My Learning</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab 1: Published Works */}
      {ctrl.activeTab === "works" && (
        ctrl.visibleWorks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/40 p-10 text-center space-y-3">
            <BookOpen className="h-7 w-7 text-muted-foreground mx-auto" />
            <p className="text-sm font-medium text-foreground">Belum ada karya publik berstatus Public Listed.</p>
            <p className="text-xs text-muted-foreground">
              Publikasikan catatan atau buat vault baru melalui Dasbor Kreator di atas untuk menampilkannya di etalase ini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {ctrl.visibleWorks.map((card) => (
              <ScholarWorkCard
                key={card.id}
                card={card}
                lineage={resolveCurriculumLineage(card, catalogByWorkId)}
                struggleLog={
                  card.struggleLog && card.struggleLog.length > 0
                    ? card.struggleLog
                    : extractStruggleLog(card.markdownPreview, card.yamlFrontmatter)
                }
                onOpenQuickPeek={ctrl.openQuickPeek}
              />
            ))}
          </div>
        )
      )}

      {/* Tab 2: Vaults (Visitor: Public Only · Owner: Full Unified Vault Portfolio) */}
      {ctrl.activeTab === "vaults" && (
        ctrl.effectiveVisitorView ? (
          <ScholarVaultCollectionsPanel
            mode="public"
            vaults={ctrl.publicVaults}
            effectiveVisitorView={ctrl.effectiveVisitorView}
            pinnedVaultIds={ctrl.pinnedVaultIds}
            onTogglePinVault={ctrl.togglePinVault}
            onOpenVaultReader={ctrl.openVaultReader}
            onOpenEditor={ctrl.openEditor}
          />
        ) : (
          <DashboardVaultPortfolioPanel
            ctrl={dashCtrl}
            pinnedVaultIds={ctrl.pinnedVaultIds}
            onTogglePin={ctrl.togglePinVault}
            onOpenReader={ctrl.openVaultReader}
          />
        )
      )}

      {/* Tab 3: Academy & Graf (Sub-Switch: Academy Tree · Konstelasi · Sitasi) */}
      {ctrl.activeTab === "courses" && (
        <ScholarKnowledgeJourneyPanel
          subView={ctrl.knowledgeSubView}
          onChangeSubView={ctrl.setKnowledgeSubView}
          scholarHandle={scholar.handle}
          scholarName={scholar.name}
          orcid={scholar.orcid}
          masteryPct={ctrl.masteryPct}
          academyNodes={ctrl.academyNodes}
          academyStatuses={ctrl.academyStatuses}
          isOwner={ctrl.isOwner}
          effectiveVisitorView={ctrl.effectiveVisitorView}
          constellationGraph={ctrl.constellationGraph}
          constellationNotes={ctrl.constellationNotes}
          works={ctrl.visibleWorks}
          learnerProgress={ctrl.learnerProgress}
          citations={ctrl.citations}
          onOpenEditor={() => ctrl.openEditor()}
          onOpenArticle={(note) => {
            const matched = ctrl.publicVaults.find((v) => v.id === note.vault_id) ?? ctrl.publicVaults[0];
            if (matched && note.slug) navigate(PublicReaderService.buildPublicUrl(scholar.normalizedHandle, matched.slug, note.slug));
            else ctrl.setProfileSubTab("vaults");
          }}
          onOpenVaults={() => ctrl.setProfileSubTab("vaults")}
        />
      )}

      {/* Tab 4: My Learning (Owner-Only Evidence-Gated Private Study Progress) */}
      {ctrl.activeTab === "my_learning" && !ctrl.effectiveVisitorView && (
        <OwnerMyLearningPanel
          enrollments={ctrl.enrollments}
          learnerProgress={ctrl.learnerProgress}
          mentorStatus={ctrl.mentorStatus}
          localMasteredCount={ctrl.localMasteredCount}
          onOpenEditor={() => ctrl.openEditor()}
        />
      )}

      <ExploreQuickPeekDrawer
        artifact={ctrl.quickPeekArtifact}
        allWorks={ctrl.visibleWorks}
        isFollowing={ctrl.quickPeekArtifact ? ctrl.followingHandles.includes(ctrl.quickPeekArtifact.authorHandle) : false}
        onClose={ctrl.closeQuickPeek}
        onForkWithPreset={ctrl.handleForkArtifact}
        onToggleFollow={ctrl.toggleFollow}
      />

      {!ctrl.effectiveVisitorView && <DashboardModalsHost ctrl={dashCtrl} />}
    </div>
  );
}
