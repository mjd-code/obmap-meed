import React from "react";
import { Link } from "react-router-dom";
import { Calendar, Compass, History } from "lucide-react";
import { PublicMarkdownReader } from "@/domains/community/components/PublicReaderMarkdownReader";
import { PublicInteractiveGraph } from "@/domains/community/components/PublicReaderInteractiveGraph";
import { PublicBreadcrumbs } from "@/domains/community/components/PublicReaderBreadcrumbs";
import { PublicFolderOverview } from "@/domains/community/components/PublicReaderFolderOverview";
import {
  buildSyntheticRootNote,
  PublicVaultRootOverview,
} from "@/domains/community/components/PublicVaultRootOverview";
import { PublicReaderAsideRail } from "@/domains/community/components/PublicReaderAsideRail";
import { PublicReaderHeader } from "@/domains/community/components/PublicReaderHeader";
import { PublicReaderSidebar } from "@/domains/community/components/PublicReaderSidebar";
import { ExploreDirectoryView } from "@/domains/community/components/ExploreDirectoryView";
import { ScholarProfileView } from "@/domains/community/components/ScholarProfileView";
import { usePublicReaderController } from "@/domains/community/shared/hooks/usePublicReaderController";
import { WorkspaceGlobalHeader } from "@/domains/workspace/components/WorkspaceGlobalHeader";
import { SidraLoader } from "@/global/components/SidraLoader";
import { Avatar, AvatarFallback, AvatarImage } from "@/global/ui/avatar";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { useTranslation } from "@/global/i18n";

export interface PublicReaderProps {
  mode?: "reader" | "explore";
}

export const PublicReader: React.FC<PublicReaderProps> = ({ mode = "reader" }) => {
  const { t } = useTranslation();
  const c = usePublicReaderController(mode);

  if (c.isLoading) {
    return (
      <div className="h-[100dvh] w-full flex items-center justify-center bg-background">
        <SidraLoader size={92} label="Memuat dokumen publik..." />
      </div>
    );
  }

  if (mode === "explore") {
    return (
      <div className="min-h-[100dvh] flex flex-col bg-background text-foreground">
        <WorkspaceGlobalHeader />
        <main className="flex-1 min-h-0 overflow-y-auto">
          <ExploreDirectoryView />
        </main>
      </div>
    );
  }

  if (c.isRootScholarProfile && c.username) {
    return (
      <div className="min-h-[100dvh] flex flex-col bg-background text-foreground">
        <WorkspaceGlobalHeader />
        <main className="flex-1 min-h-0 overflow-y-auto">
          <ScholarProfileView handle={c.username} />
        </main>
      </div>
    );
  }

  if (!c.vaultInfo) {
    return (
      <main className="h-[100dvh] w-full flex flex-col items-center justify-center bg-background px-4 text-center select-none">
        <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center mb-4">
          <Compass className="w-6 h-6 text-muted-foreground" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight mb-2">Halaman Tidak Ditemukan</h1>
        <p className="text-muted-foreground max-w-md mb-6 text-xs">
          {c.errorMessage || "Vault atau catatan yang Anda tuju tidak tersedia atau belum dipublikasikan."}
        </p>
        <div className="flex items-center gap-2">
          <Link to="/explore">
            <Button variant="outline" size="sm">Jelajahi Explore</Button>
          </Link>
          <Link to="/">
            <Button variant="ghost" size="sm">Kembali ke Beranda</Button>
          </Link>
        </div>
      </main>
    );
  }

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col bg-background text-foreground antialiased selection:bg-primary/20">
      <PublicReaderHeader
        vaultInfo={c.vaultInfo}
        currentUsername={c.currentUsername}
        currentVaultSlug={c.currentVaultSlug}
        activeView={c.activeView}
        onChangeView={c.setActiveView}
        isSidebarOpen={c.isSidebarOpen}
        onToggleSidebar={() => c.setIsSidebarOpen(!c.isSidebarOpen)}
        onShare={c.handleShare}
      />

      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        <PublicReaderSidebar
          vaultInfo={c.vaultInfo}
          currentUsername={c.currentUsername}
          publishedNotes={c.publishedNotes}
          activeNoteId={c.activeNote?.id || null}
          searchQuery={c.searchQuery}
          onSearchChange={c.setSearchQuery}
          onSelectNode={c.handleSelectNode}
          isOpen={c.isSidebarOpen}
          onClose={() => c.setIsSidebarOpen(false)}
        />

        <main className="flex-1 min-h-0 flex flex-col overflow-hidden bg-background">
          <PublicBreadcrumbs
            vaultName={c.vaultInfo.name}
            notes={c.publishedNotes}
            activeNote={c.activeNote}
            onNavigateHome={c.handleNavigateHome}
            onSelectNode={c.handleSelectNode}
          />

          {c.activeView === "graph" ? (
            <div className="flex-1 min-h-0 w-full h-full relative overflow-hidden">
              <PublicInteractiveGraph
                graphData={c.graphData}
                publishedNotes={c.publishedNotes}
                vaultName={c.vaultInfo.name}
                onOpenArticle={c.handleSelectNode}
              />
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-8">
              {c.activeNote ? (
                c.isActiveFolder ? (
                  <div
                    data-testid="public-folder-overview-layout"
                    className="max-w-6xl mx-auto flex flex-col lg:flex-row gap-8 items-start animate-in fade-in duration-200"
                  >
                    <div className="flex-1 min-w-0 w-full">
                      <PublicFolderOverview
                        folderNote={c.activeNote}
                        allNotes={c.publishedNotes}
                        onSelectNode={c.handleSelectNode}
                        username={c.currentUsername}
                        vaultSlug={c.currentVaultSlug}
                        publishedSlugMap={c.publishedSlugMap}
                      />
                    </div>
                    <PublicReaderAsideRail
                      vaultInfo={c.vaultInfo}
                      activeNote={c.activeNote}
                      publishedNotes={c.publishedNotes}
                      tocItems={[]}
                      localGraph={c.localMiniGraph}
                      requestedVersion={c.requestedVersion}
                      publishedWorkId={c.activeWorkSnapshot?.id ?? null}
                      snapshotSha256={c.activeWorkSnapshot?.content_sha256}
                      onSelectNote={c.handleSelectNode}
                      onOpenFullGraph={() => c.setActiveView("graph")}
                    />
                  </div>
                ) : (
                  <div className="max-w-6xl mx-auto flex flex-col lg:flex-row gap-8 items-start animate-in fade-in duration-200">
                    <article className="min-w-0 flex-1 max-w-3xl space-y-6">
                      {c.requestedVersion !== null && (
                        <div
                          data-testid="public-reader-version-banner"
                          className="rounded-xl border border-info/35 bg-info/10 px-3.5 py-2 flex items-center justify-between gap-3 text-xs text-info"
                        >
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <History className="h-3.5 w-3.5 shrink-0" />
                            {t("reader.versionBanner", { version: c.requestedVersion })}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={c.handleClearVersionQuery}
                            className="h-7 text-xs shrink-0"
                          >
                            {t("reader.viewLatest")}
                          </Button>
                        </div>
                      )}

                      <div className="space-y-3 pb-6 border-b border-border">
                        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground">
                          {c.activeNote.title}
                        </h1>
                        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                          {c.activeNote.published_at && (
                            <div className="flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5" />
                              <span>
                                Diterbitkan:{" "}
                                {new Date(c.activeNote.published_at).toLocaleDateString("id-ID", {
                                  day: "numeric",
                                  month: "long",
                                  year: "numeric",
                                })}
                              </span>
                            </div>
                          )}
                          <Badge variant="outline" className="sidra-text-2xs uppercase font-mono">
                            v{c.activeWorkSnapshot?.version_number ?? c.activeNote.version}
                          </Badge>
                        </div>
                      </div>

                      <PublicMarkdownReader
                        content={c.activeNote.content}
                        username={c.currentUsername}
                        vaultSlug={c.currentVaultSlug}
                        publishedSlugMap={c.publishedSlugMap}
                      />
                    </article>

                    <PublicReaderAsideRail
                      vaultInfo={c.vaultInfo}
                      activeNote={c.activeNote}
                      publishedNotes={c.publishedNotes}
                      tocItems={c.tocItems}
                      localGraph={c.localMiniGraph}
                      requestedVersion={c.requestedVersion}
                      publishedWorkId={c.activeWorkSnapshot?.id ?? null}
                      snapshotSha256={c.activeWorkSnapshot?.content_sha256}
                      onSelectNote={c.handleSelectNode}
                      onOpenFullGraph={() => c.setActiveView("graph")}
                    />
                  </div>
                )
              ) : c.publishedNotes.length === 0 ? (
                <div className="max-w-lg mx-auto my-12 p-6 rounded-2xl border border-border bg-card text-center space-y-4 shadow-sm">
                  <Avatar className="w-16 h-16 mx-auto border border-border">
                    {c.vaultInfo.owner.avatarUrl && <AvatarImage src={c.vaultInfo.owner.avatarUrl} alt={c.currentUsername} />}
                    <AvatarFallback className="text-lg bg-primary/10 text-primary font-bold">
                      {c.currentUsername.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="space-y-1">
                    <h1 className="text-xl font-bold text-foreground">
                      {c.vaultInfo.owner.fullName || c.vaultInfo.name}
                    </h1>
                    <p className="text-xs font-mono text-muted-foreground">@{c.currentUsername}</p>
                  </div>
                  {c.vaultInfo.description && (
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {c.vaultInfo.description}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground pt-2 border-t border-border/60">
                    Belum ada dokumen publik yang diterbitkan pada ruang kerja ini.
                  </p>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <Link to="/explore">
                      <Button variant="outline" size="sm">Jelajahi Komunitas</Button>
                    </Link>
                    <Link to="/editor">
                      <Button size="sm">Buka Editor</Button>
                    </Link>
                  </div>
                </div>
              ) : c.vaultInfo ? (
                <div className="max-w-6xl mx-auto flex flex-col lg:flex-row gap-8 items-start animate-in fade-in duration-200">
                  <div className="flex-1 min-w-0 w-full">
                    <PublicVaultRootOverview
                      vaultInfo={c.vaultInfo}
                      publishedNotes={c.publishedNotes}
                      onSelectNode={c.handleSelectNode}
                    />
                  </div>
                  <PublicReaderAsideRail
                    vaultInfo={c.vaultInfo}
                    activeNote={buildSyntheticRootNote(c.vaultInfo, c.activeWorkSnapshot?.version_number ?? 1)}
                    publishedNotes={c.publishedNotes}
                    tocItems={[]}
                    localGraph={c.localMiniGraph}
                    requestedVersion={c.requestedVersion}
                    publishedWorkId={c.activeWorkSnapshot?.id ?? null}
                    snapshotSha256={c.activeWorkSnapshot?.content_sha256}
                    onSelectNote={c.handleSelectNode}
                    onOpenFullGraph={() => c.setActiveView("graph")}
                  />
                </div>
              ) : (
                <div className="text-center py-20 text-muted-foreground text-xs">
                  Pilih dokumen dari menu samping untuk mulai membaca.
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default PublicReader;
