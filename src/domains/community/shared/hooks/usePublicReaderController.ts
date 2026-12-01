import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  PublicReaderService,
  type PublicVaultInfo,
} from "@/domains/community/shared/api/PublicReaderService";
import {
  SocialWorksService,
  type PublishedWorkRow,
} from "@/domains/community/shared/api/SocialWorksService";
import {
  buildLocalNeighborhoodGraph,
  extractMarkdownToc,
} from "@/domains/community/shared/utils/markdownTocExtractor";
import { isReservedSlug } from "@/domains/community/shared/utils/reservedSlugs";
import type { NoteNodeType, NoteRecord } from "@/types/collaboration";
import type { GraphData } from "@/domains/graph/shared/utils/graph.types";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function reconstructNotesFromSnapshot(
  snapshotPayload: Record<string, unknown> | null | undefined,
  fallbackNotes: NoteRecord[],
  vaultId: string,
  authorId: string,
): NoteRecord[] {
  const rawNodes = snapshotPayload?.nodes;
  if (!Array.isArray(rawNodes) || rawNodes.length === 0) {
    return fallbackNotes;
  }
  const nowIso = new Date().toISOString();
  return rawNodes
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((rec, idx) => {
      const localId = typeof rec.id === "string" && rec.id ? rec.id : `snap-node-${idx}`;
      const dbId = typeof rec.dbId === "string" && rec.dbId ? rec.dbId : localId;
      const title =
        typeof rec.name === "string" && rec.name.trim()
          ? rec.name.trim()
          : typeof rec.title === "string" && rec.title.trim()
            ? rec.title.trim()
            : `Item ${idx + 1}`;
      const rawType = typeof rec.type === "string" ? rec.type : "file";
      const nodeType: NoteNodeType =
        rawType === "folder" || rawType === "file" || rawType === "media" || rawType === "pdf"
          ? rawType
          : "file";
      const parentId = typeof rec.parentId === "string" ? rec.parentId : null;
      const depth = typeof rec.depth === "number" && Number.isFinite(rec.depth) ? rec.depth : 0;
      const content = typeof rec.content === "string" ? rec.content : "";
      const rawFm =
        rec.frontmatter && typeof rec.frontmatter === "object"
          ? (rec.frontmatter as Record<string, unknown>)
          : {};
      const slug =
        title
          .toLowerCase()
          .replace(/[^\w\s-]/g, "")
          .replace(/[\s_-]+/g, "-")
          .replace(/^-+|-+$/g, "") || localId;

      return {
        id: dbId,
        vault_id: vaultId,
        slug,
        title,
        content,
        frontmatter: {
          ...rawFm,
          type: nodeType,
          is_folder: nodeType === "folder",
          local_node_id: localId,
          parentId,
          depth,
          tags: Array.isArray(rec.tags) ? rec.tags : [],
        },
        status: "published" as const,
        version: 1,
        author_id: authorId,
        local_node_id: localId,
        node_type: nodeType,
        parent_local_id: parentId,
        depth,
        created_at: nowIso,
        updated_at: nowIso,
      };
    });
}

/**
 * Headless controller for PublicReader: resolves public routes, Vault Root Overview,
 * `?v=N` hierarchical tree snapshots, Floating TOC, and Local Mini-Graph.
 */
export function usePublicReaderController(mode: "reader" | "explore" = "reader") {
  const { username, vaultSlug, noteSlug } = useParams<{
    username?: string;
    vaultSlug?: string;
    noteSlug?: string;
  }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const requestedVersion = useMemo(() => {
    const rawV = searchParams.get("v");
    if (!rawV) return null;
    const parsed = Number.parseInt(rawV, 10);
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : null;
  }, [searchParams]);

  const isRootScholarProfile =
    mode === "reader" &&
    Boolean(username) &&
    !vaultSlug &&
    !noteSlug &&
    !UUID_REGEX.test(username ?? "") &&
    !isReservedSlug(username ?? "");

  const [vaultInfo, setVaultInfo] = useState<PublicVaultInfo | null>(null);
  const [publishedNotes, setPublishedNotes] = useState<NoteRecord[]>([]);
  const [activeNote, setActiveNote] = useState<NoteRecord | null>(null);
  const [activeWorkSnapshot, setActiveWorkSnapshot] = useState<PublishedWorkRow | null>(null);
  const [graphData, setGraphData] = useState<GraphData>({ nodes: [], links: [] });
  const [activeView, setActiveView] = useState<"content" | "graph">("content");
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(mode !== "explore" && !isRootScholarProfile);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    if (mode === "explore" || isRootScholarProfile) {
      setIsLoading(false);
      return;
    }

    let isMounted = true;

    async function loadData() {
      const param1 = username || vaultSlug;
      const param2 = username ? vaultSlug : noteSlug;
      const param3 = username ? noteSlug : undefined;

      if (!param1 || (isReservedSlug(param1) && !/^[0-9a-f-]{36}$/i.test(param1))) {
        setVaultInfo(null);
        setIsLoading(false);
        setErrorMessage("Halaman tidak ditemukan.");
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);
      setActiveWorkSnapshot(null);

      try {
        const result = await PublicReaderService.resolvePublicRoute(param1, param2, param3);
        if (!isMounted) return;

        if (result.status === "redirect" && result.redirectUrl) {
          toast.info("Mengalihkan ke alamat kanonikal...");
          const vSuffix = requestedVersion ? `?v=${requestedVersion}` : "";
          navigate(`${result.redirectUrl}${vSuffix}`, { replace: true });
          return;
        }

        if (result.status === "not_found" || !result.vault) {
          setVaultInfo(null);
          setErrorMessage(result.errorReason || "Dokumen tidak ditemukan.");
          setIsLoading(false);
          return;
        }

        setVaultInfo(result.vault);
        setPublishedNotes(result.notes || []);
        setGraphData(result.graph || { nodes: [], links: [] });

        if (!noteSlug) {
          setActiveNote(null);
          const works = await SocialWorksService.listPublishedWorks({
            vaultId: result.vault.id,
            latestOnly: true,
            limit: 1,
          }).catch(() => []);
          if (isMounted && works[0]) {
            if (requestedVersion !== null) {
              const verSnap = await SocialWorksService.getPublishedWorkVersion({
                vaultId: result.vault.id,
                slug: works[0].slug,
                versionNumber: requestedVersion,
              }).catch(() => null);
              if (isMounted) setActiveWorkSnapshot(verSnap ?? works[0]);
            } else {
              setActiveWorkSnapshot(works[0]);
            }
          }
        } else if (result.activeNote) {
          setActiveNote(result.activeNote);
          const snapshot = await SocialWorksService.getPublishedWorkVersion({
            vaultId: result.vault.id,
            slug: result.activeNote.slug,
            versionNumber: requestedVersion,
          }).catch(() => null);
          if (isMounted) setActiveWorkSnapshot(snapshot);
        } else {
          setActiveNote(null);
        }
      } catch (err: unknown) {
        console.error("Gagal memuat portal publik:", err);
        if (isMounted) {
          setErrorMessage("Terjadi kesalahan teknis saat memuat catatan publik.");
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    void loadData();

    return () => {
      isMounted = false;
    };
  }, [mode, isRootScholarProfile, username, vaultSlug, noteSlug, requestedVersion, navigate]);

  const effectivePublishedNotes = useMemo(() => {
    if (requestedVersion !== null && activeWorkSnapshot && vaultInfo) {
      return reconstructNotesFromSnapshot(
        (activeWorkSnapshot.snapshot_payload ?? {}) as Record<string, unknown>,
        publishedNotes,
        vaultInfo.id,
        vaultInfo.ownerId,
      );
    }
    return publishedNotes;
  }, [activeWorkSnapshot, publishedNotes, requestedVersion, vaultInfo]);

  const effectiveNote = useMemo<NoteRecord | null>(() => {
    if (!activeNote) return null;
    if (!activeWorkSnapshot) return activeNote;
    const payload = (activeWorkSnapshot.snapshot_payload ?? {}) as Record<string, unknown>;
    const snapshotMarkdown = typeof payload.markdown === "string" ? payload.markdown : null;
    if (!snapshotMarkdown && requestedVersion === null) return activeNote;
    return {
      ...activeNote,
      title: activeWorkSnapshot.title || activeNote.title,
      content: snapshotMarkdown ?? activeNote.content,
      version: activeWorkSnapshot.version_number ?? activeNote.version,
      published_at: activeWorkSnapshot.published_at ?? activeNote.published_at,
    };
  }, [activeNote, activeWorkSnapshot, requestedVersion]);

  const tocItems = useMemo(
    () => extractMarkdownToc(effectiveNote?.content ?? ""),
    [effectiveNote?.content],
  );

  const localMiniGraph = useMemo(
    () => buildLocalNeighborhoodGraph(graphData, effectiveNote?.id ?? null),
    [effectiveNote?.id, graphData],
  );

  const publishedSlugMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const note of effectivePublishedNotes) {
      map.set(note.slug, note.title);
    }
    return map;
  }, [effectivePublishedNotes]);

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Tautan dokumen disalin ke clipboard!");
    }
  };

  const currentUsername = vaultInfo?.owner.username || "";
  const currentVaultSlug = vaultInfo?.slug || "";

  const handleSelectNode = (note: NoteRecord) => {
    setActiveNote(note);
    setActiveView("content");
    setIsSidebarOpen(false);
    navigate(`/${currentUsername}/${currentVaultSlug}/${note.slug}`);
  };

  const handleNavigateHome = () => {
    setActiveNote(null);
    setActiveView("content");
    navigate(`/${currentUsername}/${currentVaultSlug}`);
  };

  const handleClearVersionQuery = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("v");
    setSearchParams(next, { replace: true });
  };

  const isActiveFolder = useMemo(() => {
    if (!effectiveNote) return false;
    if (effectiveNote.node_type === "folder") return true;
    const fm = (effectiveNote.frontmatter as { type?: string; is_folder?: boolean } | null) || {};
    return fm.type === "folder" || fm.is_folder === true;
  }, [effectiveNote]);

  return {
    username,
    isRootScholarProfile,
    vaultInfo,
    publishedNotes: effectivePublishedNotes,
    activeNote: effectiveNote,
    activeWorkSnapshot,
    requestedVersion,
    tocItems,
    localMiniGraph,
    graphData,
    activeView,
    setActiveView,
    searchQuery,
    setSearchQuery,
    isLoading,
    errorMessage,
    isSidebarOpen,
    setIsSidebarOpen,
    publishedSlugMap,
    currentUsername,
    currentVaultSlug,
    isActiveFolder,
    handleShare,
    handleSelectNode,
    handleNavigateHome,
    handleClearVersionQuery,
  };
}
