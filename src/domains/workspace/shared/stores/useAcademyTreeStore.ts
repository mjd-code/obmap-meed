import { create } from "zustand";
import { toast } from "sonner";
import { useNodeStore, useVaultStore, type Node } from "@/global/stores";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useWorkspaceVcsStudioStore } from "@/domains/settings/shared/stores/useWorkspaceVcsStudioStore";
import {
  sidraAssetsDB,
  type VaultLearnerProgressMap,
} from "@/domains/vault/shared/api/SidraAssetsDB";
import {
  buildStarterAcademyNodes,
  deriveAcademyTreeFromNodes,
  upsertYamlFieldsInMarkdown,
  type AcademyFolderRollup,
  type AcademyNodeRule,
  type AcademyStudentSubNode,
  type AcademyTreeNode,
} from "@/domains/workspace/shared/utils/academyVaultParser";
import {
  commitNodesAction,
  updateNodeAction,
} from "@/domains/workspace/shared/api/workspaceActions";
import { useUIStore } from "@/domains/workspace/shared/stores/useUIStore";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import {
  normalizeConditioningMode,
  type AcademyConditioningMode,
  type LmsNodeStatus,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";

export type {
  AcademyFolderRollup,
  AcademyNodeRule,
  AcademyStudentSubNode,
  AcademyTreeNode,
};

export interface AcademyNodeAccessEvaluation {
  allowed: boolean;
  isAcademyNode: boolean;
  mode: AcademyConditioningMode;
  status: LmsNodeStatus;
  readOnlyPreview: boolean;
  sealedByGate: boolean;
  targetNode: AcademyTreeNode | null;
  blockingNode: AcademyTreeNode | null;
}

const ALLOWED_SUBMISSION_EXT = /\.(md|pdf)$/i;

export type StudyViewRole = "author" | "learner";

interface AcademyTreeState {
  viewRole: StudyViewRole;
  learnerProgress: VaultLearnerProgressMap;
  nodes: AcademyTreeNode[];
  statuses: Record<string, LmsNodeStatus>;
  folderRollups: Record<string, AcademyFolderRollup>;
  selectedNodeId: string;
  setViewRole: (role: StudyViewRole) => void;
  selectNode: (id: string) => void;
  syncFromVaultNodes: (vaultNodes: readonly Node[]) => void;
  initializeStarterAcademyInVault: () => Promise<number>;
  initializeTwoSemesterCurriculumInVault: () => Promise<number>;
  evaluateNodeAccess: (nodeId: string) => AcademyNodeAccessEvaluation;
  submitQuizAnswer: (
    nodeId: string,
    optionIndex: number,
  ) => { passed: boolean; unlockedIds: string[] };
  completeAndAdvanceToNext: (
    nodeId: string,
    optionIndex?: number,
  ) => { passed: boolean; unlockedIds: string[]; nextNodeId: string | null };
  addStudentSubNode: (
    parentNodeId: string,
    title: string,
    studentHandle?: string,
  ) => { ok: boolean; reason?: string; nodeId?: string };
  submitSubNodeAsKmr: (
    parentNodeId: string,
    subNodeId: string,
  ) => { ok: boolean; kmrId?: string };
  resetAcademyTree: () => void;
}

export const useAcademyTreeStore = create<AcademyTreeState>((set, get) => ({
  viewRole: "learner",
  learnerProgress: {},
  nodes: [],
  statuses: {},
  folderRollups: {},
  selectedNodeId: "",

  setViewRole: (viewRole) => set({ viewRole }),

  selectNode: (selectedNodeId) => set({ selectedNodeId }),

  syncFromVaultNodes: (vaultNodes) => {
    const academyConfig = useSidraConfigStore.getState().config.academy;
    const vaultId = useVaultStore.getState().currentVaultId || "local-default";
    const persistedProgress = sidraAssetsDB.getLearnerProgressSync(vaultId);
    const mergedProgress: VaultLearnerProgressMap = {
      ...persistedProgress,
      ...get().learnerProgress,
    };
    const { nodes, statuses, folderRollups } = deriveAcademyTreeFromNodes(
      vaultNodes,
      academyConfig,
      mergedProgress,
    );
    const currentSelected = get().selectedNodeId;
    const stillValid = nodes.some((n) => n.id === currentSelected);
    const preferred =
      nodes.find((n) => statuses[n.id] === "available")?.id ?? nodes[0]?.id ?? "";

    const prevNodes = get().nodes;
    const prevStatuses = get().statuses;
    const prevProgress = get().learnerProgress;
    const nextSelected = stillValid ? currentSelected : preferred;

    if (
      JSON.stringify(prevNodes) === JSON.stringify(nodes) &&
      JSON.stringify(prevStatuses) === JSON.stringify(statuses) &&
      JSON.stringify(prevProgress) === JSON.stringify(mergedProgress) &&
      currentSelected === nextSelected
    ) {
      return;
    }

    set({
      learnerProgress: mergedProgress,
      nodes,
      statuses,
      folderRollups,
      selectedNodeId: nextSelected,
    });
  },

  initializeStarterAcademyInVault: async () => {
    const existing = useNodeStore.getState().nodes;
    const academyConfig = useSidraConfigStore.getState().config.academy;
    const currentDerived = deriveAcademyTreeFromNodes(existing, academyConfig);
    if (currentDerived.nodes.length > 0) {
      get().syncFromVaultNodes(existing);
      return 0;
    }

    const ownerHandle = useSidraConfigStore.getState().config.access.owner_handle;
    const starterNodes = buildStarterAcademyNodes(ownerHandle);
    const nextNodes = [...existing, ...starterNodes];
    await commitNodesAction(nextNodes, false);
    get().syncFromVaultNodes(useNodeStore.getState().nodes);
    toast.success("Struktur 5-level Academy (Falsafah -> Instruksi) dibuat di vault aktif.");
    return starterNodes.length;
  },

  initializeTwoSemesterCurriculumInVault: async () => {
    const existing = useNodeStore.getState().nodes;
    const ownerHandle = useSidraConfigStore.getState().config.access.owner_handle;
    const { buildBlueprintVaultArtifacts, IDEAL_WORKING_VAULT_BLUEPRINTS } = await import(
      "@/domains/vault/shared/utils/idealWorkingVaultsBlueprint"
    );
    const bp = IDEAL_WORKING_VAULT_BLUEPRINTS.find(
      (item) => item.key === "sidra-academy-curriculum",
    );
    if (!bp) return 0;
    const built = buildBlueprintVaultArtifacts(bp, ownerHandle, "academy-2sem");
    const existingIds = new Set(existing.map((n) => n.id));
    const additions = built.nodes.filter((n) => !existingIds.has(n.id));
    const nextNodes = [...existing, ...additions];
    await commitNodesAction(nextNodes, false);
    useSidraConfigStore.getState().patchAcademy({
      enabled: true,
      zen_focus_mode: true,
      enforce_sequential_rps: true,
    });
    get().syncFromVaultNodes(useNodeStore.getState().nodes);
    toast.success(
      "Kurikulum Perkuliahan 2 Semester (4 Mata Kuliah · 16 RPS · 7 Folder) ditambahkan ke vault aktif.",
    );
    return additions.length;
  },

  evaluateNodeAccess: (nodeId) => {
    const { nodes, statuses, folderRollups, viewRole } = get();
    const academyCfg = useSidraConfigStore.getState().manifest.study_rules;
    const mode: AcademyConditioningMode = normalizeConditioningMode(
      academyCfg.conditioning_mode,
    );

    const targetNode = nodes.find((n) => n.id === nodeId) ?? null;
    const folderRollup = folderRollups[nodeId];

    if (!targetNode && !folderRollup) {
      return {
        allowed: true,
        isAcademyNode: false,
        mode,
        status: "available",
        readOnlyPreview: false,
        sealedByGate: false,
        targetNode: null,
        blockingNode: null,
      };
    }

    const status: LmsNodeStatus = targetNode
      ? (statuses[targetNode.id] ?? targetNode.initialStatus)
      : (folderRollup?.status ?? "available");

    // Author View Invariant (study-mode.md AC-2): Authors are NEVER locked out by Prerequisite Gate
    if (viewRole === "author" || status !== "locked") {
      return {
        allowed: true,
        isAcademyNode: true,
        mode,
        status,
        readOnlyPreview: false,
        sealedByGate: false,
        targetNode,
        blockingNode: null,
      };
    }

    const blockingId =
      targetNode?.firstUnmasteredPrereqId ??
      folderRollup?.firstActiveNodeId ??
      nodes.find((n) => statuses[n.id] === "available")?.id ??
      null;
    const blockingNode = blockingId
      ? (nodes.find((n) => n.id === blockingId) ?? null)
      : null;

    if (mode === "strict_click_block") {
      return {
        allowed: false,
        isAcademyNode: true,
        mode,
        status: "locked",
        readOnlyPreview: true,
        sealedByGate: true,
        targetNode,
        blockingNode,
      };
    }

    if (mode === "soft_preview") {
      return {
        allowed: true,
        isAcademyNode: true,
        mode,
        status: "locked",
        readOnlyPreview: true,
        sealedByGate: false,
        targetNode,
        blockingNode,
      };
    }

    return {
      allowed: true,
      isAcademyNode: true,
      mode: "full_guided_gate",
      status: "locked",
      readOnlyPreview: true,
      sealedByGate: true,
      targetNode,
      blockingNode,
    };
  },

  submitQuizAnswer: (nodeId, optionIndex) => {
    const { nodes, statuses } = get();
    const target = nodes.find((n) => n.id === nodeId);
    if (!target) return { passed: false, unlockedIds: [] };
    if (statuses[nodeId] === "locked") {
      toast.error("Simpul masih terkunci — selesaikan prasyarat terlebih dahulu.");
      return { passed: false, unlockedIds: [] };
    }
    if (optionIndex !== target.correctOptionIndex) {
      toast.error("Jawaban belum tepat — tinjau kembali ringkasan modul.");
      return { passed: false, unlockedIds: [] };
    }

    const nextStatuses: Record<string, LmsNodeStatus> = {
      ...statuses,
      [nodeId]: "mastered",
    };
    const unlockedIds: string[] = [];
    for (const node of nodes) {
      if (
        nextStatuses[node.id] === "locked" &&
        node.prerequisites.every((req) => nextStatuses[req] === "mastered")
      ) {
        nextStatuses[node.id] = "available";
        unlockedIds.push(node.id);
      }
    }

    // Study Mode AC-2: Persist learner mastery to SidraAssetsDB (learner_progress, Scope C)
    // without mutating master course .md files in useNodeStore.
    const vaultId = useVaultStore.getState().currentVaultId || "local-default";
    const nextLearnerProgress = sidraAssetsDB.setLearnerNodeProgressSync(vaultId, nodeId, {
      status: "mastered",
      masteredAt: new Date().toISOString(),
      quizAnswerIndex: optionIndex,
    });
    set({ learnerProgress: nextLearnerProgress });
    get().syncFromVaultNodes(useNodeStore.getState().nodes);
    toast.success("Simpul dikuasai (Mastered)! RPS/Tahap berikutnya terbuka.");
    return { passed: true, unlockedIds };
  },

  completeAndAdvanceToNext: (nodeId, optionIndex) => {
    const { nodes } = get();
    const target = nodes.find((n) => n.id === nodeId);
    if (!target) return { passed: false, unlockedIds: [], nextNodeId: null };
    const effectiveOption = optionIndex ?? target.correctOptionIndex;
    const res = get().submitQuizAnswer(nodeId, effectiveOption);
    if (!res.passed) {
      return { passed: false, unlockedIds: [], nextNodeId: null };
    }

    const nextNodeId = res.unlockedIds[0] ?? target.nextNodeId ?? null;
    if (nextNodeId) {
      set({ selectedNodeId: nextNodeId });
      const vaultNodes = useNodeStore.getState().nodes;
      const nextRaw = vaultNodes.find((n) => n.id === nextNodeId);
      if (nextRaw) {
        if (nextRaw.parentId) {
          useUIStore.getState().revealFolderPath(nextRaw.parentId, vaultNodes);
        }
        useNodeStore.getState().setSelectedNode(nextRaw);
        useWorkspaceStore.getState().openFile(nextRaw.id, nextRaw.name);
      }
    }
    return { passed: true, unlockedIds: res.unlockedIds, nextNodeId };
  },

  addStudentSubNode: (parentNodeId, title, studentHandle) => {
    const { nodes, statuses } = get();
    const target = nodes.find((n) => n.id === parentNodeId);
    if (!target) return { ok: false, reason: "not_found" };
    if (statuses[parentNodeId] === "locked") {
      toast.error("Simpul masih terkunci — selesaikan prasyarat terlebih dahulu.");
      return { ok: false, reason: "locked" };
    }

    const cfg = useSidraConfigStore.getState().config;
    const maxFiles = cfg.academy.max_files_per_submission;
    if (target.studentSubNodes.length >= maxFiles) {
      toast.error(
        `Batas maksimal ${maxFiles} berkas sub-node pada simpul ini telah tercapai.`,
      );
      return { ok: false, reason: "max_files_reached" };
    }

    const clean = title.trim() || `refleksi-${target.level}.md`;
    const hasExtension = /\.[a-z0-9]+$/i.test(clean);
    if (hasExtension && !ALLOWED_SUBMISSION_EXT.test(clean)) {
      toast.error(
        "Format ditolak oleh Academy Policy: hanya berkas .md atau .pdf yang diizinkan.",
      );
      return { ok: false, reason: "disallowed_extension" };
    }

    const fileName = hasExtension ? clean.replace(/\.md$/i, "") : clean;
    const displayTitle = hasExtension ? clean : `${clean}.md`;
    const rawHandle =
      studentHandle || cfg.access.owner_handle || "@pembelajar.sidra";
    const handle = rawHandle.startsWith("@") ? rawHandle : `@${rawHandle}`;
    const today = new Date().toISOString().slice(0, 10);

    const vaultNodes = useNodeStore.getState().nodes;
    const parentVaultNode = vaultNodes.find((n) => n.id === parentNodeId);
    const subNodeId = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const content = [
      "---",
      `title: "${fileName}"`,
      "academy_role: student_submission",
      `parent_competence: "${parentNodeId}"`,
      `student_handle: "${handle}"`,
      `student_name: "${handle.replace(/^@/, "")}"`,
      "submission_status: draft",
      "epistemic_status: seedling",
      `created: ${today}`,
      `updated: ${today}`,
      `license: "${cfg.publishing.license}"`,
      "tags:",
      "  - academy-submission",
      `  - ${target.level}`,
      "---",
      "",
      `# ${fileName}`,
      "",
      `Refleksi & solusi untuk simpul [[${parentVaultNode?.name ?? target.title}]].`,
      "",
    ].join("\n");

    const newSubVaultNode: Node = {
      id: subNodeId,
      name: displayTitle.endsWith(".pdf") ? displayTitle : fileName,
      content,
      type: "file",
      parentId: parentVaultNode?.parentId ?? null,
      depth: parentVaultNode?.depth ?? 1,
      tags: ["academy-submission", target.level],
    };

    const nextVaultNodes = [...vaultNodes, newSubVaultNode];
    void commitNodesAction(nextVaultNodes, false);
    get().syncFromVaultNodes(useNodeStore.getState().nodes);

    toast.success(`Sub-node "${displayTitle}" ditambahkan di bawah ${target.code}.`);
    return { ok: true, nodeId: subNodeId };
  },

  submitSubNodeAsKmr: (parentNodeId, subNodeId) => {
    const { nodes } = get();
    const target = nodes.find((n) => n.id === parentNodeId);
    const sub = target?.studentSubNodes.find((s) => s.id === subNodeId);
    if (!target || !sub) return { ok: false };

    const kmr = useWorkspaceVcsStudioStore.getState().submitMergeRequest({
      title: `KMR Academy (${target.code}): ${sub.title}`,
      authorHandle: sub.studentHandle,
      sourceBranch: `academy/${sub.studentHandle.replace(/^@/, "")}/${target.id}`,
      diffSummary: `Sub-node tugas ${sub.title} (+${target.rules.requiredYaml.length} YAML rules)`,
    });

    const subVaultNode = useNodeStore
      .getState()
      .nodes.find((n) => n.id === subNodeId);
    if (subVaultNode) {
      const updated = upsertYamlFieldsInMarkdown(subVaultNode.content ?? "", {
        submission_status: "submitted",
        kmr_id: kmr.id,
      });
      void updateNodeAction({ ...subVaultNode, content: updated }, false);
    }

    get().syncFromVaultNodes(useNodeStore.getState().nodes);
    return { ok: true, kmrId: kmr.id };
  },

  resetAcademyTree: () => {
    const vaultId = useVaultStore.getState().currentVaultId || "local-default";
    sidraAssetsDB.clearLearnerProgressSync(vaultId);
    set({
      viewRole: "learner",
      learnerProgress: {},
      nodes: [],
      statuses: {},
      folderRollups: {},
      selectedNodeId: "",
    });
  },
}));

export const useStudyTreeStore = useAcademyTreeStore;

useNodeStore.subscribe((state, prevState) => {
  if (state.nodes !== prevState.nodes) {
    useAcademyTreeStore.getState().syncFromVaultNodes(state.nodes);
  }
});
