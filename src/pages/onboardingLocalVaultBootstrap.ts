/**
 * Lazy-loaded Local-First Onboarding Bootstrap (`onboarding.md` AC-2, AC-3, AC-4).
 * Loaded on demand only when the user launches a Local Vault from `/` so `Landing.tsx`
 * and `<LandingLiveSandbox />` remain isolated `< 65 KB` gzipped.
 */

import {
  enableLocalGuestSession,
  loadSandboxDraft,
  markSandboxDraftImported,
  saveOnboardingRecord,
  type SandboxModeId,
} from "@/domains/auth/shared/utils/localGuestSession";
import {
  getOnboardingPersonaById,
  resolvePresetIdForMode,
  type OnboardingPersonaId,
} from "@/domains/auth/shared/utils/onboardingPersonas";
import {
  buildPresetConfigV4,
  buildStarterNodesForPreset,
} from "@/domains/dashboard/shared/utils/presetVaultSeeder";
import { seedDefaultVaultTemplatesToBundle } from "@/domains/editor/shared/utils/noteTemplateBuilder";
import { unifiedConfigEngine } from "@/domains/settings/shared/api/UnifiedConfigEngine";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import {
  SIDRA_CONFIG_REL_PATH,
  sidraBundleService,
} from "@/domains/vault/shared/api/SidraBundleService";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";

export interface BootstrapOnboardingInput {
  personaId: OnboardingPersonaId;
  workspaceModeOverride?: SandboxModeId;
  vaultName?: string;
  includeSandboxDraft?: boolean;
}

export interface BootstrapOnboardingResult {
  vaultId: string;
  vaultName: string;
  openedNodeId: string | null;
  interfaceProfile: "minimal" | "balanced" | "pro";
  workspaceMode: SandboxModeId;
}

export async function bootstrapOnboardingLocalVault(
  input: BootstrapOnboardingInput,
): Promise<BootstrapOnboardingResult> {
  const persona = getOnboardingPersonaById(input.personaId);
  const workspaceMode = input.workspaceModeOverride ?? persona.workspaceMode;
  const presetId = resolvePresetIdForMode(workspaceMode);
  const cleanVaultName = (input.vaultName ?? persona.defaultVaultName).trim() || persona.defaultVaultName;

  // Scope A Interface Profile (never touches .sidra/config.json Scope B)
  useUserPreferencesStore.getState().setInterfaceProfile(persona.interfaceProfile);
  enableLocalGuestSession();

  const vaultManager = getVaultManager();
  await vaultManager.initialize();
  const vaultId = await vaultManager.createCloudVault(cleanVaultName, false);
  const vault = vaultManager.getVault(vaultId);

  const cfg = buildPresetConfigV4(vaultId, cleanVaultName, presetId);
  const starterNodes = buildStarterNodesForPreset(presetId, cleanVaultName);

  const draft = input.includeSandboxDraft !== false ? loadSandboxDraft() : null;
  let sandboxNoteId: string | null = null;

  if (draft && draft.content.trim()) {
    sandboxNoteId = `note-sandbox-${Date.now()}`;
    starterNodes.push({
      id: sandboxNoteId,
      name: draft.title || "Sandbox Note",
      content: draft.content,
      type: "file",
      parentId: null,
      depth: 0,
      tags: ["sandbox"],
    });
  }

  if (vault) {
    starterNodes.forEach((node) => vault.graphService.setNode(node));
    vault.graphService.finalizeGraph();
    vault.history.addState(starterNodes, vault.graphService.getGraphData().links);
    unifiedConfigEngine.commitVaultManifestSync(vaultId, cfg, vault.directoryHandle);
    await vaultManager.setGraphConfig(vaultId, { sidra_manifest_v4: cfg });
    await vaultManager.saveCurrentVault();
  }

  await sidraBundleService.saveTextAsset(
    vaultId,
    SIDRA_CONFIG_REL_PATH,
    JSON.stringify(cfg, null, 2),
  );
  await seedDefaultVaultTemplatesToBundle(vaultId, vault?.directoryHandle);
  vaultManager.startAutoBackup(vaultId);

  if (sandboxNoteId) {
    markSandboxDraftImported(vaultId);
  }

  const firstStarterFile = starterNodes.find((n) => n.type === "file") ?? null;
  const nodeToOpen =
    (sandboxNoteId ? starterNodes.find((n) => n.id === sandboxNoteId) : null) ?? firstStarterFile;

  if (nodeToOpen) {
    useWorkspaceStore.getState().openFile(nodeToOpen.id, nodeToOpen.name, "tab");
  }

  saveOnboardingRecord({
    personaId: persona.id,
    interfaceProfile: persona.interfaceProfile,
    workspaceMode,
    vaultId,
    completedAt: Date.now(),
  });

  return {
    vaultId,
    vaultName: cleanVaultName,
    openedNodeId: nodeToOpen?.id ?? null,
    interfaceProfile: persona.interfaceProfile,
    workspaceMode,
  };
}
