import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, FileCode2, GitFork, Link2, ZoomIn, ZoomOut } from "lucide-react";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/global/ui/sheet";
import type { ForkMode } from "@/domains/auth/shared/api/policyEngine";
import { PublicReaderService } from "@/domains/community/shared/api/PublicReaderService";
import { normalizeToVaultManifestV4 } from "@/domains/settings/shared/utils/configMigratorV3ToV4";
import { validateAppConfigJson } from "@/domains/settings/shared/utils/configSchemaValidator";
import type {
  CommunityArtifactItem,
  ScopedForkOptions,
} from "@/domains/community/shared/utils/communityCatalogData";
import {
  extractStruggleLog,
  resolveCurriculumLineage,
  type LineageWorkRef,
} from "@/domains/community/shared/utils/proofOfWorkUtils";
import { CiteWorkPopover } from "@/domains/community/components/CiteWorkPopover";
import { CommunitySvgThumbnail } from "@/domains/community/components/CommunitySvgThumbnail";
import { ContextualSparksPanel } from "@/domains/community/components/ContextualSparksPanel";
import { ExploreScopedForkControls } from "@/domains/community/components/ExploreScopedForkControls";
import { QuickPeekProofOfWorkSection } from "@/domains/community/components/QuickPeekProofOfWorkSection";

interface ExploreQuickPeekDrawerProps {
  artifact: CommunityArtifactItem | null;
  allWorks?: readonly CommunityArtifactItem[];
  isFollowing: boolean;
  onClose: () => void;
  onForkWithPreset: (artifact: CommunityArtifactItem, options?: ScopedForkOptions) => void;
  onToggleFollow: (handle: string) => void;
}

export function ExploreQuickPeekDrawer({
  artifact,
  allWorks = [],
  isFollowing,
  onClose,
  onForkWithPreset,
  onToggleFollow,
}: ExploreQuickPeekDrawerProps) {
  const [zoomed, setZoomed] = useState(false);
  const [forkMode, setForkMode] = useState<ForkMode>("full");
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);

  useEffect(() => {
    setForkMode("full");
    setSelectedSlugs(
      (artifact?.previewNotes ?? []).map((pn) => pn.slug || pn.title).filter(Boolean),
    );
  }, [artifact?.id, artifact?.previewNotes]);

  const toggleForkSlug = (slug: string) => {
    setSelectedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
    );
  };

  const normalizedManifest = useMemo(
    () =>
      artifact
        ? normalizeToVaultManifestV4(artifact.sidraConfig, {
            vaultId: artifact.vaultId || artifact.id,
            name: artifact.vaultTitle || artifact.title,
          }).manifest
        : null,
    [artifact],
  );

  const schemaCheck = useMemo(
    () =>
      normalizedManifest
        ? validateAppConfigJson(JSON.stringify(normalizedManifest, null, 2))
        : null,
    [normalizedManifest],
  );

  const catalogByWorkId = useMemo(() => {
    const map = new Map<string, LineageWorkRef>();
    for (const w of allWorks) {
      if (w.publishedWorkId) map.set(w.publishedWorkId, w);
      map.set(w.id, w);
    }
    return map;
  }, [allWorks]);

  const lineage = useMemo(
    () => (artifact ? resolveCurriculumLineage(artifact, catalogByWorkId) : null),
    [artifact, catalogByWorkId],
  );

  const struggleLog = useMemo(
    () =>
      artifact
        ? (artifact.struggleLog && artifact.struggleLog.length > 0
            ? artifact.struggleLog
            : extractStruggleLog(artifact.markdownPreview, artifact.yamlFrontmatter))
        : [],
    [artifact],
  );

  if (!artifact || !normalizedManifest) return null;

  const readerUrl = PublicReaderService.buildPublicUrl(
    artifact.authorHandle,
    artifact.vaultSlug,
    artifact.leadNoteSlug || undefined,
    artifact.versionNumber ?? null,
  );
  const cfg = normalizedManifest;

  return (
    <Sheet open={Boolean(artifact)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto bg-background">
        <SheetHeader className="space-y-2 pb-4 border-b border-border">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge variant="info" className="sidra-text-2xs capitalize">
              Format: {artifact.lens}
            </Badge>
            <Badge variant={artifact.presetOrigin === "community_preset" ? "warning" : "outline"} className="sidra-text-2xs">
              {artifact.presetOrigin === "community_preset" ? "Community Preset" : "Core Preset"}
            </Badge>
            <Badge variant="success" className="sidra-text-2xs">
              {artifact.license}
            </Badge>
          </div>
          <SheetTitle className="text-lg leading-snug">{artifact.title}</SheetTitle>
          <SheetDescription className="text-xs">{artifact.excerpt}</SheetDescription>

          <div className="flex items-center justify-between pt-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
              {artifact.authorName}
              {artifact.verifiedScholar && <CheckCircle2 className="h-3.5 w-3.5 text-info" />}
            </span>
            <Button
              type="button"
              size="sm"
              variant={isFollowing ? "secondary" : "outline"}
              className="h-7 rounded-full text-xs"
              onClick={() => onToggleFollow(artifact.authorHandle)}
            >
              {isFollowing ? "Following" : "+ Follow"}
            </Button>
          </div>
        </SheetHeader>

        <div className="py-4 space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Mini-Graph Preview</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 sidra-text-2xs gap-1"
                onClick={() => setZoomed((z) => !z)}
              >
                {zoomed ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
                {zoomed ? "Reset" : "Zoom"}
              </Button>
            </div>
            <div className="overflow-hidden rounded-xl border border-border/50">
              <div className={zoomed ? "scale-105 transition-transform duration-200" : "transition-transform duration-200"}>
                <CommunitySvgThumbnail kind={artifact.svgKind} className="h-44" />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold inline-flex items-center gap-1.5 text-primary">
                <FileCode2 className="h-3.5 w-3.5" /> Vault Manifest Preset (.sidra/config.json)
              </span>
              <div className="flex items-center gap-1">
                {schemaCheck?.valid && (
                  <Badge variant="success" className="sidra-text-2xs">
                    Schema v4 Valid
                  </Badge>
                )}
                <Badge variant="outline" className="sidra-text-2xs font-mono">
                  {cfg.meta.sdk}
                </Badge>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sidra-text-2xs font-mono">
              <div className="rounded-lg bg-background/80 border border-border px-2.5 py-1.5">
                <span className="text-muted-foreground block">primary_mode</span>
                <strong className="text-foreground capitalize">{cfg.mode.primary_mode}</strong>
              </div>
              <div className="rounded-lg bg-background/80 border border-border px-2.5 py-1.5">
                <span className="text-muted-foreground block">views_defaults</span>
                <strong className="text-foreground capitalize">{cfg.views_defaults.default_explorer_view}</strong>
              </div>
              <div className="rounded-lg bg-background/80 border border-border px-2.5 py-1.5 col-span-2">
                <span className="text-muted-foreground block">schema.default_template</span>
                <strong className="text-foreground">{cfg.schema.default_template}</strong>
              </div>
            </div>
            <p className="sidra-text-2xs text-muted-foreground">
              Menyalin berkas <code>.md</code> beserta Vault Manifest v4 ke Vault baru — tema &amp; preferensi pribadi Anda tetap utuh.
            </p>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold">Ringkasan Kunci</span>
            <div className="space-y-1.5">
              {artifact.slideSummaries.map((slide, idx) => (
                <div key={idx} className="rounded-lg bg-muted/40 px-3 py-2 text-xs text-foreground/90 border border-border/60">
                  {slide}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between sidra-text-2xs text-muted-foreground px-1">
              <span className="inline-flex items-center gap-1"><Link2 className="h-3 w-3" /> {artifact.citationsCount} Sitasi</span>
              {typeof artifact.forksCount === "number" && artifact.forksCount > 0 ? (
                <span className="inline-flex items-center gap-1"><GitFork className="h-3 w-3" /> {artifact.forksCount} Forks</span>
              ) : (
                <span>{artifact.nodesCount} Catatan</span>
              )}
            </div>
            <CiteWorkPopover
              mode="inline"
              authorName={artifact.authorName}
              authorHandle={artifact.authorHandle}
              title={artifact.title}
              vaultSlug={artifact.vaultSlug}
              vaultTitle={artifact.vaultTitle}
              noteSlug={artifact.leadNoteSlug || artifact.id}
              versionNumber={artifact.versionNumber}
              license={artifact.license}
              updatedAt={artifact.updatedAt}
            />
          </div>

          <QuickPeekProofOfWorkSection lineage={lineage} struggleLog={struggleLog} />

          <ContextualSparksPanel
            artifactId={artifact.id}
            publishedWorkId={artifact.publishedWorkId}
            targetNoteSlug={artifact.leadNoteSlug}
            initialTotalCount={artifact.sparksCount}
          />

          <ExploreScopedForkControls
            artifact={artifact}
            readerUrl={readerUrl}
            forkMode={forkMode}
            onForkModeChange={setForkMode}
            selectedSlugs={selectedSlugs}
            onToggleSlug={toggleForkSlug}
            onCloseDrawer={onClose}
            onSubmitFork={() =>
              onForkWithPreset(artifact, {
                forkMode,
                selectedNoteSlugs: forkMode === "selective" ? selectedSlugs : undefined,
              })
            }
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
