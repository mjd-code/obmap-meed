import { useEffect, useState, type FormEvent } from "react";
import {
  Clock,
  FileCode2,
  FolderTree,
  GraduationCap,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { cn } from "@/global/utils";
import { useNodeStore } from "@/global/stores";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { AcademyEmptyStateCard } from "@/domains/workspace/components/AcademyEmptyStateCard";
import { AcademyNodeInspectorCard } from "@/domains/workspace/components/AcademyNodeInspectorCard";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import {
  useAcademyTreeStore,
  type AcademyTreeNode,
} from "@/domains/workspace/shared/stores/useAcademyTreeStore";
import { useUIStore } from "@/domains/workspace/shared/stores/useUIStore";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import type {
  AcademyNodeLevel,
  LmsNodeStatus,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";

const LEVEL_INDENT: Record<AcademyNodeLevel, string> = {
  falsafah: "pl-0",
  kurikulum: "pl-3 sm:pl-4",
  silabus: "pl-5 sm:pl-8",
  rps: "pl-7 sm:pl-12",
  instruksi: "pl-9 sm:pl-16",
};

interface AcademyCompetenceTreePanelProps {
  compact?: boolean;
  onOpenAcademySettings?: () => void;
  externalNodes?: AcademyTreeNode[];
  externalStatuses?: Record<string, LmsNodeStatus>;
  readOnly?: boolean;
}

/** 5-Level Academy Competence Tree & Living Student Sub-Nodes bound dynamically to real vault `.md` notes & `.sidra/config.json`. */
export function AcademyCompetenceTreePanel({
  compact = false,
  onOpenAcademySettings,
  externalNodes,
  externalStatuses,
  readOnly = false,
}: AcademyCompetenceTreePanelProps) {
  const [newSubNodeTitle, setNewSubNodeTitle] = useState("");
  const [isInitializingStarter, setIsInitializingStarter] = useState(false);

  const vaultNodes = useNodeStore((s) => s.nodes);
  const academyConfig = useSidraConfigStore((s) => s.config.academy);
  const viewRole = useAcademyTreeStore((s) => s.viewRole);
  const setViewRole = useAcademyTreeStore((s) => s.setViewRole);
  const storeNodes = useAcademyTreeStore((s) => s.nodes);
  const storeStatuses = useAcademyTreeStore((s) => s.statuses);
  const selectedNodeId = useAcademyTreeStore((s) => s.selectedNodeId);
  const selectNode = useAcademyTreeStore((s) => s.selectNode);
  const syncFromVaultNodes = useAcademyTreeStore((s) => s.syncFromVaultNodes);
  const initializeStarterAcademyInVault = useAcademyTreeStore(
    (s) => s.initializeStarterAcademyInVault,
  );
  const initializeTwoSemesterCurriculumInVault = useAcademyTreeStore(
    (s) => s.initializeTwoSemesterCurriculumInVault,
  );
  const submitQuizAnswer = useAcademyTreeStore((s) => s.submitQuizAnswer);
  const addStudentSubNode = useAcademyTreeStore((s) => s.addStudentSubNode);
  const submitSubNodeAsKmr = useAcademyTreeStore((s) => s.submitSubNodeAsKmr);

  useEffect(() => {
    if (!externalNodes) {
      syncFromVaultNodes(vaultNodes);
    }
  }, [externalNodes, syncFromVaultNodes, vaultNodes]);

  const nodes = externalNodes ?? storeNodes;
  const statuses = externalStatuses ?? storeStatuses;
  const activeNode = nodes.find((n) => n.id === selectedNodeId) ?? nodes[0] ?? null;
  const activeStatus = activeNode ? (statuses[activeNode.id] ?? activeNode.initialStatus) : "locked";
  const maxFilesAllowed = academyConfig.max_files_per_submission;
  const isAtFileLimit = activeNode ? activeNode.studentSubNodes.length >= maxFilesAllowed : false;

  const handleGrowSubNode = (e: FormEvent) => {
    e.preventDefault();
    if (!activeNode || readOnly) return;
    const res = addStudentSubNode(activeNode.id, newSubNodeTitle || `refleksi-${activeNode.level}.md`);
    if (res.ok) setNewSubNodeTitle("");
  };

  const handleOpenNoteInEditor = (nodeId: string) => {
    const raw = vaultNodes.find((n) => n.id === nodeId);
    if (!raw) return;
    useNodeStore.getState().setSelectedNode(raw);
    useWorkspaceStore.getState().openFile(raw.id, raw.name);
  };

  return (
    <div
      data-testid="academy-competence-tree"
      className={cn(
        "flex flex-col space-y-3",
        compact ? "p-3 rounded-xl border border-border/70 bg-background/60" : "p-4 sm:p-5 h-full overflow-y-auto",
      )}
    >
      <div className="rounded-xl border border-primary/30 bg-primary/8 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <GraduationCap className="h-4 w-4 text-primary shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-foreground truncate">
              Study Curriculum &amp; Competence Tree (.sidra/config.json)
            </p>
            <p className="sidra-text-2xs text-muted-foreground truncate">
              {academyConfig.hierarchy.join(" -> ")} · {academyConfig.time_window}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {!readOnly && (
            <div className="inline-flex rounded-lg border border-border/80 bg-background/80 p-0.5">
              <button
                type="button"
                data-study-view-role="learner"
                onClick={() => setViewRole("learner")}
                className={cn(
                  "px-2 py-0.5 rounded-md sidra-text-2xs font-medium transition-colors",
                  viewRole === "learner" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                Learner View
              </button>
              <button
                type="button"
                data-study-view-role="author"
                onClick={() => setViewRole("author")}
                className={cn(
                  "px-2 py-0.5 rounded-md sidra-text-2xs font-medium transition-colors",
                  viewRole === "author" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                Author View
              </button>
            </div>
          )}
          {academyConfig.zen_focus_mode && (
            <Badge variant="info" className="sidra-text-2xs">Zen Focus Active</Badge>
          )}
          {onOpenAcademySettings && (
            <Button type="button" size="sm" variant="outline" className="h-7 px-2.5 sidra-text-2xs" onClick={onOpenAcademySettings}>
              Aturan Study
            </Button>
          )}
        </div>
      </div>

      {!activeNode ? (
        <AcademyEmptyStateCard
          readOnly={readOnly}
          isInitializingStarter={isInitializingStarter}
          onInitializeTwoSemester={() => {
            setIsInitializingStarter(true);
            void initializeTwoSemesterCurriculumInVault().finally(() =>
              setIsInitializingStarter(false),
            );
          }}
          onInitializeStarter={() => {
            setIsInitializingStarter(true);
            void initializeStarterAcademyInVault().finally(() =>
              setIsInitializingStarter(false),
            );
          }}
        />
      ) : (
        <>
          <div className="space-y-2">
            {nodes.map((node) => {
              const status = statuses[node.id] ?? node.initialStatus;
              const isSelected = node.id === activeNode.id;
              return (
                <div key={node.id} className={cn("space-y-1.5", LEVEL_INDENT[node.level])}>
                  <button
                    type="button"
                    data-academy-node-id={node.id}
                    data-academy-status={status}
                    onClick={() => selectNode(node.id)}
                    className={cn(
                      "w-full text-left rounded-xl border p-2.5 transition-all space-y-1.5",
                      isSelected ? "border-primary bg-primary/10 ring-1 ring-primary/35" : "border-border/80 bg-card hover:border-primary/40",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="sidra-text-2xs font-mono text-primary inline-flex items-center gap-1">
                        <FolderTree className="h-3 w-3" /> {node.code}
                      </span>
                      <div className="flex items-center gap-1">
                        {node.rules.zenMode && <Badge variant="info" className="sidra-text-2xs">Zen Focus</Badge>}
                        <Badge
                          variant={status === "mastered" ? "success" : status === "available" ? "default" : "secondary"}
                          className="sidra-text-2xs capitalize"
                        >
                          {status === "locked" && <Lock className="h-2.5 w-2.5 mr-1" />}
                          {status}
                        </Badge>
                      </div>
                    </div>
                    <p className="text-xs font-semibold text-foreground">{node.title}</p>
                    <div className="flex flex-wrap items-center gap-2 sidra-text-2xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1"><FileCode2 className="h-3 w-3" /> {node.rules.template}</span>
                      <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" /> {node.rules.crud}</span>
                      <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {node.rules.timeWindow}</span>
                    </div>
                  </button>

                  {node.studentSubNodes.length > 0 && (
                    <div className="ml-4 pl-3 border-l-2 border-primary/30 space-y-1">
                      {node.studentSubNodes.map((sub) => (
                        <div
                          key={sub.id}
                          data-student-subnode-id={sub.id}
                          className="rounded-lg border border-border/60 bg-muted/40 px-2.5 py-1.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="sidra-text-2xs font-medium truncate inline-flex items-center gap-1.5">
                              <Sparkles className="h-3 w-3 text-info shrink-0" />
                              <span className="truncate">{sub.title}</span>
                            </p>
                            <p className="sidra-text-2xs text-muted-foreground inline-flex items-center gap-1 ml-1">
                              <UserCheck className="h-3 w-3" /> {sub.studentHandle} · {sub.updatedAt}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {!readOnly && sub.status !== "mastered" && !sub.kmrId && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                data-action="submit-academy-kmr"
                                className="h-6 px-2 sidra-text-2xs"
                                onClick={() => submitSubNodeAsKmr(node.id, sub.id)}
                              >
                                Kirim KMR
                              </Button>
                            )}
                            {!readOnly && sub.kmrId && (
                              <button
                                type="button"
                                onClick={() => useUIStore.getState().openShareDrawer({ tab: "versions" })}
                                className="rounded border border-info/40 bg-info/10 px-1.5 py-0.5 sidra-text-2xs font-mono text-info hover:bg-info/20"
                              >
                                KMR
                              </button>
                            )}
                            <Badge
                              variant={sub.status === "mastered" ? "success" : sub.status === "submitted" ? "info" : "secondary"}
                              className="sidra-text-2xs shrink-0 capitalize"
                            >
                              {sub.status}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <AcademyNodeInspectorCard
            activeNode={activeNode}
            activeStatus={activeStatus}
            maxFilesAllowed={maxFilesAllowed}
            isAtFileLimit={isAtFileLimit}
            readOnly={readOnly}
            canOpenNote={vaultNodes.some((n) => n.id === activeNode.id)}
            newSubNodeTitle={newSubNodeTitle}
            onChangeSubNodeTitle={setNewSubNodeTitle}
            onOpenNoteInEditor={handleOpenNoteInEditor}
            onSubmitQuizAnswer={submitQuizAnswer}
            onGrowSubNode={handleGrowSubNode}
          />
        </>
      )}
    </div>
  );
}
