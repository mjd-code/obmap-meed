import { useState } from "react";
import {
  GitBranch,
  Plus,
  Focus,
  Trash2,
  Settings2,
  X,
  BoxSelectIcon,
  SquareDashed,
  Sigma,
} from "lucide-react";
import { Button } from "@/global/ui/button";
import { ConfirmDestructiveDialog } from "@/global/ui/ConfirmDestructiveDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/global/ui/dropdown-menu";
import type { CanvasMode, MindmapLayoutMode } from "@/domains/graph/shared/utils/graph.types";
import type { GraphNodeContextStyleMenuProps } from "@/domains/graph/components/GraphNodeContextStyleMenu";
import { GraphNodeContextStylePopover } from "@/domains/graph/components/GraphNodeContextStylePopover";

const MINDMAP_STRUCTURES: { mode: MindmapLayoutMode; label: string }[] = [
  { mode: "mindmap", label: "Mindmap (Balanced)" },
  { mode: "org-chart", label: "Org Chart (Top-Down)" },
  { mode: "brace-map", label: "Brace Map (Left-Right)" },
  { mode: "fishbone", label: "Fishbone (Cause-Effect)" },
  { mode: "timeline", label: "Timeline (Sequential)" },
];

interface ContextualToolbarProps extends Omit<GraphNodeContextStyleMenuProps, "canvasMode" | "onAddBoundary" | "onAddSummary"> {
  x: number;
  y: number;
  containerWidth?: number;
  containerHeight?: number;
  canvasMode?: CanvasMode;
  isFocused: boolean;
  onAddSub: (type: "file" | "folder") => void;
  onAddBoundary?: () => void;
  onAddSummary?: () => void;
  onToggleFocus: () => void;
  onZoomToSelection: () => void;
  onDelete: () => void;
  onClose?: () => void;
}

export function ContextualToolbar({
  x,
  y,
  containerWidth,
  containerHeight,
  canvasMode = "mindmap",
  isFocused,
  onAddSub,
  onAddBoundary,
  onAddSummary,
  onToggleFocus,
  onZoomToSelection,
  onDelete,
  onClose,
  ...styleMenuProps
}: ContextualToolbarProps) {
  // Default expanded saat dibuka melalui klik kanan / double tap
  const [isExpanded, setIsExpanded] = useState(true);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const toolbarWidth = isExpanded ? (canvasMode === "graph" ? 210 : 304) : 36;
  const maxW = containerWidth && containerWidth > 0 ? containerWidth : (typeof window !== "undefined" ? window.innerWidth : 1024);
  const maxH = containerHeight && containerHeight > 0 ? containerHeight : (typeof window !== "undefined" ? window.innerHeight : 768);

  // Clamping koordinat toolbar terhadap batas kontainer panel (bukan viewport global)
  const clampedX = Math.max(toolbarWidth / 2 + 12, Math.min(maxW - toolbarWidth / 2 - 12, x));
  const clampedY = Math.max(50, Math.min(maxH - 20, y - 18));

  const handleToggle = () => {
    if (isExpanded && onClose) {
      onClose();
    } else {
      setIsExpanded((prev) => !prev);
    }
  };

  return (
    <div
      className="absolute z-50 flex items-center gap-1 p-1 bg-card/95 backdrop-blur-md border border-border/80 shadow-2xl rounded-full select-none pointer-events-auto transition-all duration-200 ease-out"
      style={{
        left: `${clampedX}px`,
        top: `${clampedY}px`,
        transform: "translate(-50%, -100%)",
      }}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
    >
      {/* 1. Toggle / Close Button */}
      <Button
        variant="ghost"
        size="sm"
        className={`h-7 w-7 rounded-full p-0 transition-transform duration-200 ${
          isExpanded ? "bg-accent/70 rotate-90 text-primary" : "hover:bg-accent/50 text-muted-foreground"
        }`}
        onClick={handleToggle}
        title={isExpanded ? "Tutup Aksi Node" : "Aksi Node"}
        aria-label={isExpanded ? "Tutup Aksi Node" : "Aksi Node"}
      >
        {isExpanded ? <X className="h-3.5 w-3.5" /> : <Settings2 className="h-3.5 w-3.5" />}
      </Button>

      {/* 2. Expanded Options Bar */}
      {isExpanded && (
        <div className="flex items-center gap-1 animate-in fade-in slide-in-from-left-2 duration-150">
          <div className="h-4 w-px bg-border/60 mx-0.5" />

          {/* Style & Format Node Popover (TopicShape, Color, YAML P1-P7/Progress/Task, Boundary/Summary) */}
          <GraphNodeContextStylePopover
            {...styleMenuProps}
            canvasMode={canvasMode}
            onAddBoundary={onAddBoundary ? () => onAddBoundary() : undefined}
            onAddSummary={onAddSummary ? () => onAddSummary() : undefined}
          />

          {/* Structure Override Dropdown (HANYA tampil di Mindmap View, tanpa multi/mix layout di Graph View) */}
          {canvasMode === "mindmap" && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 rounded-full p-0 hover:bg-accent/50 text-foreground"
                  title="Change Subtree Structure"
                  aria-label="Change Subtree Structure"
                >
                  <GitBranch className="h-3.5 w-3.5 text-primary" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48 text-xs">
                <DropdownMenuLabel>Subtree Layout</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {MINDMAP_STRUCTURES.map((s) => (
                  <DropdownMenuItem
                    key={s.mode}
                    onClick={() => styleMenuProps.onSetStructure(s.mode)}
                    className={`cursor-pointer ${
                      styleMenuProps.currentOverride === s.mode ? "font-semibold text-primary" : ""
                    }`}
                  >
                    {s.label}
                  </DropdownMenuItem>
                ))}
                {styleMenuProps.currentOverride && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => styleMenuProps.onSetStructure(null)}
                      className="text-muted-foreground cursor-pointer"
                    >
                      Reset to Default
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {/* Add Sub Dropdown (Sub-note & Sub-folder) */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 rounded-full p-0 hover:bg-accent/50 text-foreground"
                title="Tambah Sub-node"
                aria-label="Tambah Sub-node"
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-36 text-xs">
              <DropdownMenuItem
                onClick={() => onAddSub("file")}
                className="cursor-pointer"
              >
                Sub-note
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onAddSub("folder")}
                className="cursor-pointer"
              >
                Sub-folder
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Focus Subtree */}
          <Button
            variant="ghost"
            size="sm"
            className={`h-7 w-7 rounded-full p-0 hover:bg-accent/50 ${
              isFocused ? "text-primary bg-primary/10" : "text-muted-foreground"
            }`}
            onClick={onToggleFocus}
            title={isFocused ? "Tampilkan Semua" : "Fokus Subtree"}
            aria-label={isFocused ? "Tampilkan Semua" : "Fokus Subtree"}
          >
            <BoxSelectIcon className="h-3.5 w-3.5" />
          </Button>

          <div className="h-4 w-px bg-border/60 mx-0.5" />

          {/* Delete Node */}
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 rounded-full p-0 text-destructive/80 hover:text-destructive hover:bg-destructive/10"
            onClick={() => setConfirmDeleteOpen(true)}
            title="Hapus Node"
            aria-label="Hapus Node"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      <ConfirmDestructiveDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="Hapus Node dari Graf?"
        description="Node beserta cabang turunannya di dalam vault akan dihapus. Pastikan tindakan ini sesuai."
        confirmLabel="Ya, Hapus"
        onConfirm={() => {
          onDelete();
        }}
      />
    </div>
  );
}