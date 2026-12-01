import { FolderGit2, FolderTree, Globe, Hash, Link2, Lock, Tag } from "lucide-react";
import { Badge } from "@/global/ui/badge";
import type { ReorganizeBy } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import type {
  DeepExplorerGroup,
  DeepExplorerItem,
} from "@/domains/workspace/shared/utils/deepExplorerTypes";

export function DeepExplorerTableView({
  reorganizeBy,
  groups,
  onSelectItem,
  onCycleEpistemicStatus,
}: {
  reorganizeBy: ReorganizeBy;
  groups: DeepExplorerGroup[];
  onSelectItem: (item: DeepExplorerItem) => void;
  onCycleEpistemicStatus?: (item: DeepExplorerItem) => void;
}) {
  return (
    <div className="rounded-xl border border-border/70 bg-card overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-border/70 bg-muted/40 sidra-text-2xs text-muted-foreground">
            <th className="py-2 px-3 font-medium">File-Node (.md)</th>
            <th className="py-2 px-3 font-medium">Grup ({reorganizeBy})</th>
            <th className="py-2 px-3 font-medium">Epistemic (YAML)</th>
            <th className="py-2 px-3 font-medium">Visibility</th>
            <th className="py-2 px-3 font-medium">Backlinks</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/50 sidra-text-2xs">
          {groups.flatMap((group) =>
            group.items.map((item) => (
              <tr
                key={item.id}
                onClick={() => onSelectItem(item)}
                className="hover:bg-muted/40 cursor-pointer transition-colors"
              >
                <td className="py-2 px-3 font-medium text-foreground">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectItem(item);
                    }}
                    className="text-left hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                  >
                    {item.name}
                  </button>
                </td>
                <td className="py-2 px-3 text-muted-foreground">{group.key}</td>
                <td className="py-2 px-3">
                  <button
                    type="button"
                    data-cycle-epistemic-node={item.id}
                    title="Klik untuk memperbarui epistemic_status di YAML frontmatter catatan ini"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCycleEpistemicStatus?.(item);
                    }}
                  >
                    <Badge
                      variant={
                        item.epistemicStatus === "evergreen" || item.epistemicStatus === "mastered"
                          ? "success"
                          : "secondary"
                      }
                      className="sidra-text-2xs capitalize hover:ring-1 hover:ring-primary/50"
                    >
                      {item.epistemicStatus}
                    </Badge>
                  </button>
                </td>
                <td className="py-2 px-3 text-muted-foreground">{item.visibility}</td>
                <td className="py-2 px-3 font-mono text-info">{item.backlinks.length}</td>
              </tr>
            )),
          )}
        </tbody>
      </table>
    </div>
  );
}

export function DeepExplorerCardsView({
  groups,
  onSelectItem,
}: {
  groups: DeepExplorerGroup[];
  onSelectItem: (item: DeepExplorerItem) => void;
}) {
  return (
    <div className="space-y-3">
      {groups.map((group) => (
        <div key={group.key} data-explorer-group={group.key} className="space-y-1.5">
          <p className="sidra-text-2xs font-semibold text-muted-foreground flex items-center gap-1.5">
            <FolderGit2 className="h-3.5 w-3.5 text-primary" /> {group.key} ({group.items.length})
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {group.items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectItem(item)}
                className="text-left rounded-xl border border-border/70 bg-card hover:border-primary/45 p-3 space-y-2 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground truncate">{item.name}</span>
                  <Badge
                    variant={item.visibility === "private" ? "warning" : "success"}
                    className="sidra-text-2xs gap-1 shrink-0"
                  >
                    {item.visibility === "private" ? (
                      <Lock className="h-2.5 w-2.5" />
                    ) : (
                      <Globe className="h-2.5 w-2.5" />
                    )}
                    {item.epistemicStatus}
                  </Badge>
                </div>
                <div className="flex items-center gap-2.5 flex-wrap sidra-text-2xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Tag className="h-3 w-3" /> #{item.tags[0] ?? "untagged"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Hash className="h-3 w-3" /> {item.keyword}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Link2 className="h-3 w-3" /> {item.backlinks.length} backlinks
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function DeepExplorerTreeView({
  reorganizeBy,
  groups,
  onSelectItem,
  onCycleEpistemicStatus,
}: {
  reorganizeBy: ReorganizeBy;
  groups: DeepExplorerGroup[];
  onSelectItem: (item: DeepExplorerItem) => void;
  onCycleEpistemicStatus?: (item: DeepExplorerItem) => void;
}) {
  return (
    <div data-testid="explorer-tree-view" className="space-y-2.5">
      {groups.map((group) => (
        <div
          key={group.key}
          data-explorer-group={group.key}
          className="rounded-xl border border-border/70 bg-card p-3 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold inline-flex items-center gap-1.5 text-primary truncate">
              <FolderTree className="h-3.5 w-3.5 shrink-0" /> {group.key}
              <span className="sidra-text-2xs text-muted-foreground font-normal">
                ({reorganizeBy})
              </span>
            </span>
            <Badge variant="secondary" className="sidra-text-2xs">
              {group.items.length} node
            </Badge>
          </div>
          <div className="pl-3 border-l border-border/70 space-y-1">
            {group.items.map((item) => (
              <div
                key={item.id}
                data-tree-node-id={item.id}
                className="flex items-center justify-between gap-2 rounded-md px-2 py-1 hover:bg-muted/40 transition-colors"
                style={{ paddingLeft: `${Math.min(24, item.depth * 8 + 8)}px` }}
              >
                <button
                  type="button"
                  onClick={() => onSelectItem(item)}
                  className="text-left sidra-text-xs font-medium text-foreground hover:text-primary truncate flex-1"
                >
                  {item.name}
                  <span className="ml-1.5 sidra-text-2xs text-muted-foreground">
                    ({item.folderPath})
                  </span>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-cycle-epistemic-node={item.id}
                    onClick={() => onCycleEpistemicStatus?.(item)}
                    title="Ubah epistemic_status di YAML frontmatter"
                  >
                    <Badge variant="outline" className="sidra-text-2xs capitalize">
                      {item.epistemicStatus}
                    </Badge>
                  </button>
                  <span className="sidra-text-2xs font-mono text-info">
                    {item.backlinks.length}↙ / {item.outgoingLinks.length}↗
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
