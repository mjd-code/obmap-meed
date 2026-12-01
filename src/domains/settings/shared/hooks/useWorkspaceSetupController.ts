import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { applyInterfaceProfilePresetToAppearance } from "@/domains/settings/shared/utils/interfaceProfilePresets";
import {
  applyPresetToManifest,
  BUILT_IN_PRESETS,
} from "@/domains/settings/shared/utils/presetCatalog";
import {
  computeJsonDiffSummary,
  importVaultManifestJson,
  type JsonDiffEntry,
} from "@/domains/settings/shared/utils/configPortabilityService";
import type {
  AppearanceConfigBlock,
  AppLocale,
  BackupScheduleFrequency,
  DeepExplorerViewKind,
  GraphSolverKind,
  InterfaceProfileId,
  PublishVisibility,
  UserPreferences,
  VaultManifestV4,
  WorkspaceModeId,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import type { ChromeLayoutService } from "@/domains/workspace/shared/api/ChromeLayoutService";

export type WorkspaceSetupDepth = "quick" | "full";
export type WorkspaceSetupQuickStep = 0 | 1 | 2 | 3 | 4;
export type SetupPreviewSurface = "document" | "canvas" | "shell" | "diff";

export interface SetupRuntimeOverlayDraft {
  visibility: PublishVisibility;
  license: string;
  autoBackupSchedule: BackupScheduleFrequency;
}

interface AppliedSetupSnapshot {
  prefs: UserPreferences;
  manifest: VaultManifestV4;
  runtime: SetupRuntimeOverlayDraft;
}

const MODE_PRESET_MAP: Record<string, string> = {
  freeform: "core-freeform",
  atlas: "core-atlas",
  studio: "core-studio",
  study: "core-academy",
  academy: "core-academy",
};

export function useWorkspaceSetupController() {
  const livePrefs = useUserPreferencesStore((s) => s.preferences);
  const liveManifest = useSidraConfigStore((s) => s.manifest);
  const livePublishing = useSidraConfigStore((s) => s.config.publishing);
  const liveBackupSchedule = useSidraConfigStore((s) => s.config.access.auto_backup_schedule);

  const [setupDepth, setSetupDepth] = useState<WorkspaceSetupDepth>("quick");
  const [quickStep, setQuickStep] = useState<WorkspaceSetupQuickStep>(0);
  const [previewSurface, setPreviewSurface] = useState<SetupPreviewSurface>("document");
  const [mobilePane, setMobilePane] = useState<"controls" | "preview">("controls");

  const [draftPrefs, setDraftPrefs] = useState<UserPreferences>(() => structuredClone(livePrefs));
  const [draftManifest, setDraftManifest] = useState<VaultManifestV4>(() => structuredClone(liveManifest));
  const [draftRuntime, setDraftRuntime] = useState<SetupRuntimeOverlayDraft>(() => ({
    visibility: livePublishing.visibility,
    license: livePublishing.license,
    autoBackupSchedule: liveBackupSchedule,
  }));
  const [undoSnapshot, setUndoSnapshot] = useState<AppliedSetupSnapshot | null>(null);
  const [applying, setApplying] = useState(false);

  const personalDiffs: JsonDiffEntry[] = useMemo(
    () => computeJsonDiffSummary(livePrefs, draftPrefs),
    [livePrefs, draftPrefs],
  );
  const vaultDiffs: JsonDiffEntry[] = useMemo(
    () => computeJsonDiffSummary(liveManifest, draftManifest),
    [liveManifest, draftManifest],
  );
  const hasUnsavedDraftChanges =
    personalDiffs.length > 0 ||
    vaultDiffs.length > 0 ||
    draftRuntime.visibility !== livePublishing.visibility ||
    draftRuntime.license !== livePublishing.license ||
    draftRuntime.autoBackupSchedule !== liveBackupSchedule;

  const syncSurfaceAfterStep = useCallback((step: WorkspaceSetupQuickStep) => {
    if (step === 0 || step === 3) setPreviewSurface("canvas");
    else if (step === 1) setPreviewSurface("shell");
    else if (step === 2) setPreviewSurface("document");
    else setPreviewSurface("diff");
  }, []);

  const goToQuickStep = useCallback(
    (step: WorkspaceSetupQuickStep) => {
      setQuickStep(step);
      syncSurfaceAfterStep(step);
    },
    [syncSurfaceAfterStep],
  );

  const selectWorkspaceMode = useCallback((modeId: WorkspaceModeId) => {
    const presetId = MODE_PRESET_MAP[modeId] ?? "core-freeform";
    const preset = BUILT_IN_PRESETS.find((p) => p.id === presetId) ?? BUILT_IN_PRESETS[0];
    setDraftManifest((prev) => applyPresetToManifest(prev, preset));
  }, []);

  const selectInterfaceProfile = useCallback((profile: InterfaceProfileId) => {
    setDraftPrefs((prev) => {
      if (profile === "custom") return { ...prev, interfaceProfile: "custom" };
      return {
        ...prev,
        interfaceProfile: profile,
        appearance: applyInterfaceProfilePresetToAppearance(prev.appearance, profile),
      };
    });
  }, []);

  const patchDraftTheme = useCallback(
    (themeId: string, colorMode?: "system" | "light" | "dark") => {
      setDraftPrefs((prev) => ({
        ...prev,
        appearance: {
          ...prev.appearance,
          theme: themeId,
          mode: colorMode ?? prev.appearance.mode,
        },
      }));
    },
    [],
  );

  const patchDraftLocale = useCallback((locale: AppLocale) => {
    setDraftPrefs((prev) => ({ ...prev, locale }));
  }, []);

  const patchDraftEditor = useCallback((patch: Partial<AppearanceConfigBlock["editor"]>) => {
    setDraftPrefs((prev) => ({
      ...prev,
      appearance: {
        ...prev.appearance,
        editor: { ...prev.appearance.editor, ...patch },
      },
    }));
  }, []);

  const patchDraftChromeDesktop = useCallback(
    (patch: Partial<AppearanceConfigBlock["chrome"]["desktop"]>) => {
      setDraftPrefs((prev) => ({
        ...prev,
        interfaceProfile: "custom",
        appearance: {
          ...prev.appearance,
          chrome: {
            ...prev.appearance.chrome,
            desktop: { ...prev.appearance.chrome.desktop, ...patch },
          },
        },
      }));
    },
    [],
  );

  const patchDraftCanvasSolver = useCallback((solver: GraphSolverKind, useFreeForce: boolean) => {
    setDraftManifest((prev) => ({
      ...prev,
      canvas_defaults: {
        ...prev.canvas_defaults,
        layout: useFreeForce ? "free-force" : "deterministic",
        solver,
      },
    }));
  }, []);

  const patchDraftExplorer = useCallback(
    (patch: Partial<VaultManifestV4["views_defaults"]>) => {
      setDraftManifest((prev) => ({
        ...prev,
        views_defaults: { ...prev.views_defaults, ...patch },
      }));
    },
    [],
  );

  const patchDraftExplorerView = useCallback(
    (default_explorer_view: DeepExplorerViewKind) => patchDraftExplorer({ default_explorer_view }),
    [patchDraftExplorer],
  );

  const patchDraftRuntime = useCallback((patch: Partial<SetupRuntimeOverlayDraft>) => {
    setDraftRuntime((prev) => ({ ...prev, ...patch }));
  }, []);

  const discardDraft = useCallback(() => {
    setDraftPrefs(structuredClone(livePrefs));
    setDraftManifest(structuredClone(liveManifest));
    setDraftRuntime({
      visibility: livePublishing.visibility,
      license: livePublishing.license,
      autoBackupSchedule: liveBackupSchedule,
    });
  }, [liveBackupSchedule, liveManifest, livePrefs, livePublishing.license, livePublishing.visibility]);

  const applyAll = useCallback(async () => {
    setApplying(true);
    try {
      const snapshot: AppliedSetupSnapshot = {
        prefs: structuredClone(useUserPreferencesStore.getState().preferences),
        manifest: structuredClone(useSidraConfigStore.getState().manifest),
        runtime: {
          visibility: useSidraConfigStore.getState().config.publishing.visibility,
          license: useSidraConfigStore.getState().config.publishing.license,
          autoBackupSchedule: useSidraConfigStore.getState().config.access.auto_backup_schedule,
        },
      };
      useUserPreferencesStore.getState().setPreferences(structuredClone(draftPrefs), {
        markCustomized: true,
      });
      const res = await importVaultManifestJson(JSON.stringify(draftManifest, null, 2));
      if (res.ok === false) {
        toast.error(res.error);
        return false;
      }
      useSidraConfigStore.getState().patchPublishing({
        visibility: draftRuntime.visibility,
        license: draftRuntime.license,
      });
      useSidraConfigStore.getState().patchAccess({
        auto_backup_schedule: draftRuntime.autoBackupSchedule,
      });
      setUndoSnapshot(snapshot);
      toast.success("Workspace Setup applied to Scope A & Scope B");
      return true;
    } finally {
      setApplying(false);
    }
  }, [draftManifest, draftPrefs, draftRuntime]);

  const undoLastApply = useCallback(async () => {
    if (!undoSnapshot) return;
    useUserPreferencesStore.getState().setPreferences(structuredClone(undoSnapshot.prefs), {
      markCustomized: true,
    });
    await importVaultManifestJson(JSON.stringify(undoSnapshot.manifest, null, 2));
    useSidraConfigStore.getState().patchPublishing({
      visibility: undoSnapshot.runtime.visibility,
      license: undoSnapshot.runtime.license,
    });
    useSidraConfigStore.getState().patchAccess({
      auto_backup_schedule: undoSnapshot.runtime.autoBackupSchedule,
    });
    setDraftPrefs(structuredClone(undoSnapshot.prefs));
    setDraftManifest(structuredClone(undoSnapshot.manifest));
    setDraftRuntime(undoSnapshot.runtime);
    setUndoSnapshot(null);
    toast.success("Reverted Workspace Setup changes");
  }, [undoSnapshot]);

  // Keep typecheck honest for ChromeLayoutService type usage
  void (undefined as unknown as ChromeLayoutService | undefined);

  useEffect(() => {
    if (!hasUnsavedDraftChanges && !undoSnapshot) {
      setDraftManifest(structuredClone(liveManifest));
    }
  }, [hasUnsavedDraftChanges, liveManifest, undoSnapshot]);

  return {
    setupDepth,
    setSetupDepth,
    quickStep,
    goToQuickStep,
    previewSurface,
    setPreviewSurface,
    mobilePane,
    setMobilePane,
    draftPrefs,
    draftManifest,
    draftRuntime,
    personalDiffs,
    vaultDiffs,
    hasUnsavedDraftChanges,
    canUndo: Boolean(undoSnapshot),
    applying,
    selectWorkspaceMode,
    selectInterfaceProfile,
    patchDraftTheme,
    patchDraftLocale,
    patchDraftEditor,
    patchDraftChromeDesktop,
    patchDraftCanvasSolver,
    patchDraftExplorer,
    patchDraftExplorerView,
    patchDraftRuntime,
    discardDraft,
    applyAll,
    undoLastApply,
  };
}
