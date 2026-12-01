import { Search } from "lucide-react";
import { cn } from "@/global/utils";
import { Button } from "@/global/ui/button";
import { Input } from "@/global/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/global/ui/select";
import type { ReorganizeBy } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import type { useDeepExplorerController } from "@/domains/workspace/shared/hooks/useDeepExplorerController";

const REORGANIZE_OPTIONS: readonly { id: ReorganizeBy; label: string }[] = [
  { id: "hierarchy", label: "Hierarchy" },
  { id: "properties", label: "Properties" },
  { id: "tags", label: "Tags" },
  { id: "backlinks", label: "Backlinks" },
  { id: "keywords", label: "Keywords" },
];

type Controller = ReturnType<typeof useDeepExplorerController>;

export function DeepExplorerFilterBar({ ctrl }: { ctrl: Controller }) {
  return (
    <div className="shrink-0 border-b border-border/60 px-3 sm:px-4 py-2 space-y-2 bg-card/50">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          <span className="sidra-text-2xs text-muted-foreground mr-1">Group By:</span>
          {REORGANIZE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              data-reorganize-by={opt.id}
              onClick={() => ctrl.setReorganizeBy(opt.id)}
              className={cn(
                "px-2 py-0.5 rounded-md sidra-text-2xs font-medium border transition-colors",
                ctrl.config.reorganize_by === opt.id
                  ? "bg-primary/15 text-primary border-primary/40"
                  : "bg-background text-muted-foreground border-border/70 hover:text-foreground",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-lg border border-border/70 bg-muted/40 p-0.5">
            <button
              type="button"
              data-restructure-mode="virtual_grouping"
              onClick={() => ctrl.setRestructureMode("virtual_grouping")}
              className={cn(
                "px-2 py-0.5 rounded-md sidra-text-2xs",
                ctrl.config.restructure_mode === "virtual_grouping"
                  ? "bg-card text-foreground font-medium shadow-xs"
                  : "text-muted-foreground",
              )}
            >
              Virtual Grouping
            </button>
            <button
              type="button"
              data-restructure-mode="physical_file_sync"
              onClick={() => ctrl.setRestructureMode("physical_file_sync")}
              className={cn(
                "px-2 py-0.5 rounded-md sidra-text-2xs",
                ctrl.config.restructure_mode === "physical_file_sync"
                  ? "bg-warning/20 text-warning font-medium shadow-xs"
                  : "text-muted-foreground",
              )}
            >
              Physical Sync
            </button>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-action="apply-restructure"
            className="h-6 px-2 sidra-text-2xs"
            onClick={ctrl.requestApplyRestructure}
          >
            Terapkan
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[160px] max-w-xs">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
          <Input
            value={ctrl.query}
            onChange={(e) => ctrl.setQuery(e.target.value)}
            aria-label="Cari catatan di Deep Explorer"
            placeholder="Cari nama, tag, atau folder..."
            className="h-7 pl-8 text-xs bg-background"
          />
        </div>

        <Select value={ctrl.config.branch_filter} onValueChange={ctrl.setBranchFilter}>
          <SelectTrigger aria-label="Filter Cabang" className="h-7 w-36 text-xs bg-background">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ctrl.branchOptions.map((branch) => (
              <SelectItem key={branch} value={branch} className="text-xs">
                {branch === "all" ? "Semua Cabang" : branch}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={String(ctrl.config.default_depth)}
          onValueChange={(v) => ctrl.setMaxDepth(Number(v))}
        >
          <SelectTrigger aria-label="Batas Kedalaman" className="h-7 w-28 text-xs bg-background">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[1, 2, 3, 4, 5].map((depth) => (
              <SelectItem key={depth} value={String(depth)} className="text-xs">
                Kedalaman &lt;= {depth}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <button
          type="button"
          onClick={() => ctrl.setShowOrphans(!ctrl.config.show_orphans)}
          className={cn(
            "h-7 px-2.5 rounded-md border sidra-text-2xs font-medium transition-colors",
            ctrl.config.show_orphans
              ? "border-primary/40 bg-primary/10 text-primary"
              : "border-border bg-background text-muted-foreground",
          )}
        >
          {ctrl.config.show_orphans ? "Orphan: Tampil" : "Orphan: Sembunyi"}
        </button>
      </div>
    </div>
  );
}
