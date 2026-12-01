import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Eye, GraduationCap, Lock, Plus, ShieldAlert, Sparkles } from "lucide-react";
import { cn } from "@/global/utils";
import { useNodeStore, useUIStore } from "@/global/stores";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Input } from "@/global/ui/input";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import type { AcademyConditioningMode } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import { CONDITIONING_MODE_LABELS } from "@/domains/workspace/shared/utils/academyVaultParser";
import { useAcademyTreeStore } from "@/domains/workspace/shared/stores/useAcademyTreeStore";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";

interface AcademyEditorStudyDockProps {
  nodeId: string;
  position: "header" | "gate" | "footer";
}

/** In-Editor LMS Conditioning Gate, Study Progress Header, and Mastery/Next-RPS Footer Dock. */
export function AcademyEditorStudyDock({ nodeId, position }: AcademyEditorStudyDockProps) {
  const [selectedQuizIdx, setSelectedQuizIdx] = useState<number>(0);
  const [subNodeTitle, setSubNodeTitle] = useState("");
  useEffect(() => {
    setSelectedQuizIdx(0);
    setSubNodeTitle("");
  }, [nodeId]);

  const nodes = useAcademyTreeStore((s) => s.nodes);
  const statuses = useAcademyTreeStore((s) => s.statuses);
  const viewRole = useAcademyTreeStore((s) => s.viewRole);
  const setViewRole = useAcademyTreeStore((s) => s.setViewRole);
  const evaluateNodeAccess = useAcademyTreeStore((s) => s.evaluateNodeAccess);
  const completeAndAdvanceToNext = useAcademyTreeStore((s) => s.completeAndAdvanceToNext);
  const addStudentSubNode = useAcademyTreeStore((s) => s.addStudentSubNode);
  const submitSubNodeAsKmr = useAcademyTreeStore((s) => s.submitSubNodeAsKmr);

  const academyCfg = useSidraConfigStore((s) => s.config.academy);
  const patchAcademy = useSidraConfigStore((s) => s.patchAcademy);

  const access = evaluateNodeAccess(nodeId);
  const activeNode = access.targetNode;
  if (!activeNode) return null;

  const status = statuses[activeNode.id] ?? activeNode.initialStatus;
  const courseNodes = nodes.filter(
    (n) => n.semester === activeNode.semester && n.courseCode === activeNode.courseCode,
  );
  const courseMastered = courseNodes.filter((n) => statuses[n.id] === "mastered").length;
  const prevNode = activeNode.prevNodeId ? (nodes.find((n) => n.id === activeNode.prevNodeId) ?? null) : null;
  const nextNode = activeNode.nextNodeId ? (nodes.find((n) => n.id === activeNode.nextNodeId) ?? null) : null;
  const openVaultNoteById = (targetId: string) => {
    const vaultNodes = useNodeStore.getState().nodes;
    const raw = vaultNodes.find((n) => n.id === targetId);
    if (!raw) return;
    if (raw.parentId) useUIStore.getState().revealFolderPath(raw.parentId, vaultNodes);
    useAcademyTreeStore.getState().selectNode(raw.id);
    useNodeStore.getState().setSelectedNode(raw);
    useWorkspaceStore.getState().openFile(raw.id, raw.name);
  };
  const renderModeSwitcher = () => (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="inline-flex rounded-lg border border-border/80 bg-background/80 p-0.5">
        <button type="button" data-study-dock-role="learner" onClick={() => setViewRole("learner")} className={cn("px-2 py-0.5 rounded-md sidra-text-2xs font-medium transition-colors", viewRole === "learner" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>Learner View</button>
        <button type="button" data-study-dock-role="author" onClick={() => setViewRole("author")} className={cn("px-2 py-0.5 rounded-md sidra-text-2xs font-medium transition-colors", viewRole === "author" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>Author View</button>
      </div>
      <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border/80 bg-background/80 p-0.5">
        {(Object.keys(CONDITIONING_MODE_LABELS) as AcademyConditioningMode[]).map((m) => (
          <button key={m} type="button" data-conditioning-mode-option={m} onClick={() => patchAcademy({ conditioning_mode: m })} title={CONDITIONING_MODE_LABELS[m].desc} className={cn("px-2 py-0.5 rounded-md sidra-text-2xs font-medium transition-colors", access.mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>{CONDITIONING_MODE_LABELS[m].short}</button>
        ))}
      </div>
    </div>
  );

  if (position === "gate") {
    return (
      <div
        data-testid="academy-prerequisite-gate"
        className="my-4 rounded-2xl border-2 border-warning/40 bg-warning/5 p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-warning/15 text-warning flex items-center justify-center shrink-0">
              <Lock className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="outline" className="sidra-text-2xs font-mono">{activeNode.code}</Badge>
                <Badge variant="secondary" className="sidra-text-2xs">Terkunci · Prasyarat Belum Tuntas</Badge>
              </div>
              <h3 className="text-sm sm:text-base font-semibold text-foreground">
                LMS Sequential Conditioning Gate — Materi Ini Masih Terkunci
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-2xl">
                Untuk beralih ke <strong>{activeNode.title}</strong>, selesaikan RPS/Silabus prasyarat secara berurutan terlebih dahulu.
              </p>
            </div>
          </div>
          {renderModeSwitcher()}
        </div>

        {access.blockingNode && (
          <div className="rounded-xl border border-border bg-card p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="sidra-text-2xs font-mono text-primary uppercase">Tahap Prasyarat Aktif:</p>
              <p className="text-xs sm:text-sm font-semibold text-foreground">
                {access.blockingNode.code} — {access.blockingNode.title}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              data-testid="academy-jump-prereq-btn"
              onClick={() => openVaultNoteById(access.blockingNode!.id)}
              className="h-8 px-3 text-xs gap-1.5"
            >
              <GraduationCap className="h-3.5 w-3.5" />
              Buka Prasyarat Aktif ({access.blockingNode.code})
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>
    );
  }

  if (position === "header") {
    return (
      <div
        data-testid="academy-study-header"
        className={cn(
          "mb-3 rounded-xl border px-3.5 py-2.5 space-y-2",
          status === "locked"
            ? "border-warning/40 bg-warning/10"
            : status === "mastered"
              ? "border-success/35 bg-success/8"
              : "border-primary/35 bg-primary/8",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <GraduationCap className="h-4 w-4 text-primary shrink-0" />
            <Badge variant="outline" className="sidra-text-2xs font-mono">
              Semester {activeNode.semester} · {activeNode.courseCode} ({courseMastered}/{courseNodes.length} Mastered)
            </Badge>
            <Badge variant="outline" className="sidra-text-2xs font-mono">{activeNode.code}</Badge>
            <Badge
              variant={status === "mastered" ? "success" : status === "available" ? "default" : "secondary"}
              className="sidra-text-2xs capitalize"
            >
              {viewRole === "author" ? `Author View (${status})` : status === "locked" ? "Locked (Read-Only Preview)" : status}
            </Badge>
            <span className="sidra-text-2xs text-muted-foreground inline-flex items-center gap-1">
              <Clock className="h-3 w-3" /> {activeNode.duration}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {prevNode && (
              <Button type="button" size="sm" variant="outline" onClick={() => openVaultNoteById(prevNode.id)} className="h-6 px-2 sidra-text-2xs gap-1">
                <ArrowLeft className="h-3 w-3" /> {prevNode.code}
              </Button>
            )}
            {nextNode && (
              <Button
                type="button"
                size="sm"
                variant={status === "mastered" ? "default" : "outline"}
                onClick={() => openVaultNoteById(nextNode.id)}
                className="h-6 px-2 sidra-text-2xs gap-1"
              >
                {nextNode.code} <ArrowRight className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/50">
          {status === "locked" ? (
            <div data-testid="academy-soft-preview-banner" className="flex flex-wrap items-center gap-2 text-xs text-warning">
              <Eye className="h-3.5 w-3.5 shrink-0" />
              <span>
                Mode Pratinjau Read-Only: Selesaikan <strong>{access.blockingNode?.code ?? "RPS sebelumnya"}</strong> untuk membuka kuis & kelulusan.
              </span>
              {access.blockingNode && (
                <button
                  type="button"
                  data-testid="academy-soft-jump-prereq-btn"
                  onClick={() => openVaultNoteById(access.blockingNode!.id)}
                  className="underline font-semibold hover:text-foreground"
                >
                  Lompat ke {access.blockingNode.code} →
                </button>
              )}
            </div>
          ) : (
            <span className="sidra-text-2xs text-muted-foreground">Mode Conditioning LMS Aktif:</span>
          )}
          {renderModeSwitcher()}
        </div>
      </div>
    );
  }

  if (status === "locked") return null;
  const maxFiles = academyCfg.max_files_per_submission;
  const isAtLimit = activeNode.studentSubNodes.length >= maxFiles;

  const handleGrowSub = (e: FormEvent) => {
    e.preventDefault();
    const res = addStudentSubNode(
      activeNode.id,
      subNodeTitle || `praktikum-${activeNode.code.toLowerCase().replace(/\s+/g, "-")}.md`,
    );
    if (res.ok) setSubNodeTitle("");
  };

  return (
    <div data-testid="academy-study-footer" className="mt-6 rounded-2xl border border-primary/35 bg-card p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <p className="text-xs sm:text-sm font-semibold text-foreground flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-primary" />
            Evaluasi Kompetensi & Gerbang Kenaikan RPS ({activeNode.code})
          </p>
          <p className="sidra-text-2xs text-muted-foreground">{activeNode.quizQuestion}</p>
        </div>
        <Badge variant={status === "mastered" ? "success" : "info"} className="sidra-text-2xs">
          {status === "mastered" ? "Lulus · Mastered ✓" : "Siap Evaluasi"}
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-1.5">
        {activeNode.quizOptions.map((opt, idx) => (
          <button
            key={opt}
            type="button"
            data-study-quiz-option={idx}
            onClick={() => setSelectedQuizIdx(idx)}
            className={cn(
              "rounded-xl border px-3 py-2 text-xs text-left transition-all flex items-center justify-between gap-2",
              selectedQuizIdx === idx
                ? "border-primary bg-primary/10 text-foreground font-medium ring-1 ring-primary/30"
                : "border-border bg-background hover:border-primary/40 text-muted-foreground",
            )}
          >
            <span>{opt}</span>
            {selectedQuizIdx === idx && <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <form onSubmit={handleGrowSub} className="flex items-center gap-1.5 flex-1 min-w-[220px]">
          <Input
            value={subNodeTitle}
            onChange={(e) => setSubNodeTitle(e.target.value)}
            disabled={isAtLimit}
            placeholder={`Sub-node tugas/refleksi (${activeNode.studentSubNodes.length}/${maxFiles})...`}
            className="h-8 text-xs"
          />
          <Button type="submit" size="sm" variant="outline" disabled={isAtLimit} className="h-8 px-2.5 text-xs gap-1 shrink-0">
            <Plus className="h-3.5 w-3.5" /> Sub-Node
          </Button>
        </form>

        <Button
          type="button" size="sm" data-testid="academy-complete-and-next-btn"
          disabled={status === "mastered" && !nextNode}
          onClick={() => status === "mastered" ? (nextNode && openVaultNoteById(nextNode.id)) : completeAndAdvanceToNext(activeNode.id, selectedQuizIdx)}
          className="h-8 px-3.5 text-xs gap-1.5 shrink-0"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {status === "mastered"
            ? nextNode ? `Lanjut ke ${nextNode.code} →` : "Kurikulum Selesai 100% ✓"
            : nextNode ? `Selesaikan & Buka ${nextNode.code} →` : "Selesaikan Kompetensi Akhir ✓"}
        </Button>
      </div>

      {activeNode.studentSubNodes.length > 0 && (
        <div className="pt-2 border-t border-border/60 flex flex-wrap gap-2">
          {activeNode.studentSubNodes.map((sub) => (
            <div key={sub.id} className="rounded-lg border border-border/70 bg-muted/30 px-2.5 py-1 flex items-center gap-2 sidra-text-2xs">
              <ShieldAlert className="h-3 w-3 text-info" />
              <span className="font-medium">{sub.title}</span>
              <Badge variant="outline" className="sidra-text-2xs">{sub.status}</Badge>
              {sub.status !== "mastered" && !sub.kmrId && (
                <button type="button" onClick={() => submitSubNodeAsKmr(activeNode.id, sub.id)} className="text-primary font-semibold hover:underline">
                  Kirim KMR
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
