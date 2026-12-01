import type { FormEvent } from "react";
import { CheckCircle2, ExternalLink, Plus } from "lucide-react";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Input } from "@/global/ui/input";
import type { AcademyTreeNode } from "@/domains/workspace/shared/utils/academyVaultParser";
import type { LmsNodeStatus } from "@/domains/settings/shared/utils/sidraConfigV4.schema";

interface AcademyNodeInspectorCardProps {
  activeNode: AcademyTreeNode;
  activeStatus: LmsNodeStatus;
  maxFilesAllowed: number;
  isAtFileLimit: boolean;
  readOnly: boolean;
  canOpenNote: boolean;
  newSubNodeTitle: string;
  onChangeSubNodeTitle: (value: string) => void;
  onOpenNoteInEditor: (nodeId: string) => void;
  onSubmitQuizAnswer: (nodeId: string, optionIndex: number) => void;
  onGrowSubNode: (e: FormEvent) => void;
}

/** Node inspector showing YAML rules, prerequisite quiz, and Student Sub-Node builder. */
export function AcademyNodeInspectorCard({
  activeNode,
  activeStatus,
  maxFilesAllowed,
  isAtFileLimit,
  readOnly,
  canOpenNote,
  newSubNodeTitle,
  onChangeSubNodeTitle,
  onOpenNoteInEditor,
  onSubmitQuizAnswer,
  onGrowSubNode,
}: AcademyNodeInspectorCardProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-semibold text-foreground">
          Pedagogical Constraints: {activeNode.code}
        </span>
        <div className="flex items-center gap-1.5">
          {!readOnly && canOpenNote && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-6 px-2 sidra-text-2xs gap-1"
              onClick={() => onOpenNoteInEditor(activeNode.id)}
            >
              <ExternalLink className="h-3 w-3" /> Buka Catatan
            </Button>
          )}
          <Badge variant="outline" className="sidra-text-2xs font-mono">
            {activeNode.studentSubNodes.length}/{maxFilesAllowed} berkas
          </Badge>
        </div>
      </div>

      <div className="flex flex-wrap gap-1">
        {activeNode.rules.requiredYaml.map((key) => (
          <code
            key={key}
            className="px-1.5 py-0.5 rounded bg-muted border border-border sidra-text-2xs font-mono text-primary"
          >
            yaml:{key}
          </code>
        ))}
      </div>

      {!readOnly && activeStatus === "available" && (
        <div className="rounded-lg border border-info/30 bg-info/5 p-2.5 space-y-2">
          <p className="sidra-text-2xs font-semibold text-foreground inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-info" /> Evaluasi Prasyarat:{" "}
            {activeNode.quizQuestion}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {activeNode.quizOptions.map((opt, idx) => (
              <button
                key={opt}
                type="button"
                data-quiz-option-index={idx}
                onClick={() => onSubmitQuizAnswer(activeNode.id, idx)}
                className="rounded-md border border-border bg-background hover:border-primary px-2.5 py-1 sidra-text-2xs text-left transition-colors"
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      )}

      {!readOnly && (
        <form onSubmit={onGrowSubNode} className="flex items-center gap-2">
          <Input
            value={newSubNodeTitle}
            onChange={(e) => onChangeSubNodeTitle(e.target.value)}
            aria-label="Judul sub-node pelajar"
            disabled={activeStatus === "locked" || isAtFileLimit}
            placeholder={
              activeStatus === "locked"
                ? "Simpul terkunci — kuasai prasyarat lebih dulu..."
                : `Tumbuhkan sub-node pelajar (${activeNode.code})...`
            }
            className="h-8 text-xs flex-1"
          />
          <Button
            type="submit"
            size="sm"
            disabled={activeStatus === "locked" || isAtFileLimit}
            className="h-8 px-2.5 sidra-text-2xs gap-1 shrink-0"
          >
            <Plus className="h-3.5 w-3.5" /> Tumbuhkan Sub-Node
          </Button>
        </form>
      )}
    </div>
  );
}
