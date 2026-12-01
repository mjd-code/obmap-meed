import {
  Bold,
  Italic,
  Strikethrough,
  Code,
  Highlighter,
  Undo2,
  Redo2,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  CheckSquare,
  Quote,
  Info,
  Code2,
  Link2,
  FileText,
  FilePlus2,
  Minus,
  Table,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/global/ui/button";
import { cn } from "@/global/utils";
import { useTranslation, type TranslationKey } from "@/global/i18n";
import { useNodeStore, useVaultStore } from "@/global/stores";
import { buildTemplateBodySnippet } from "@/domains/editor/shared/utils/noteTemplateBuilder";
import type { EditorApi } from "@/domains/editor/shared/utils/editor.types";
import type { EditorToolbarConfig } from "@/domains/editor/shared/stores/useEditorSettingsStore";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";

interface EditorFormatToolbarProps {
  api: EditorApi | null;
  groups: EditorToolbarConfig["groups"];
  className?: string;
}

interface ToolbarAction {
  id: string;
  labelKey: TranslationKey;
  icon: LucideIcon;
  run: (api: EditorApi) => void;
}

const TOOLBAR_GROUPS: Array<{
  key: keyof EditorToolbarConfig["groups"];
  labelKey: TranslationKey;
  actions: ToolbarAction[];
}> = [
  {
    key: "format",
    labelKey: "editor.toolbarGroupFormat",
    actions: [
      { id: "bold", labelKey: "editor.toolbarBold", icon: Bold, run: (api) => api.toggleWrap("**") },
      { id: "italic", labelKey: "editor.toolbarItalic", icon: Italic, run: (api) => api.toggleWrap("*") },
      { id: "strike", labelKey: "editor.toolbarStrike", icon: Strikethrough, run: (api) => api.toggleWrap("~~") },
      { id: "highlight", labelKey: "editor.toolbarHighlight", icon: Highlighter, run: (api) => api.toggleWrap("==") },
      { id: "code", labelKey: "editor.toolbarCode", icon: Code, run: (api) => api.toggleWrap("`") },
      { id: "undo", labelKey: "editor.toolbarUndo", icon: Undo2, run: (api) => api.undo?.() },
      { id: "redo", labelKey: "editor.toolbarRedo", icon: Redo2, run: (api) => api.redo?.() },
    ],
  },
  {
    key: "headings",
    labelKey: "editor.toolbarGroupHeadings",
    actions: [
      { id: "h1", labelKey: "editor.toolbarH1", icon: Heading1, run: (api) => api.toggleLinePrefix("# ") },
      { id: "h2", labelKey: "editor.toolbarH2", icon: Heading2, run: (api) => api.toggleLinePrefix("## ") },
      { id: "h3", labelKey: "editor.toolbarH3", icon: Heading3, run: (api) => api.toggleLinePrefix("### ") },
    ],
  },
  {
    key: "blocks",
    labelKey: "editor.toolbarGroupBlocks",
    actions: [
      { id: "ul", labelKey: "editor.toolbarUl", icon: List, run: (api) => api.toggleLinePrefix("- ") },
      { id: "ol", labelKey: "editor.toolbarOl", icon: ListOrdered, run: (api) => api.toggleLinePrefix("1. ") },
      { id: "task", labelKey: "editor.toolbarTask", icon: CheckSquare, run: (api) => api.toggleLinePrefix("- [ ] ") },
      { id: "quote", labelKey: "editor.toolbarQuote", icon: Quote, run: (api) => api.toggleLinePrefix("> ") },
      { id: "callout", labelKey: "editor.toolbarCallout", icon: Info, run: (api) => api.insertBlock("> [!note]\n> ") },
      { id: "codeblock", labelKey: "editor.toolbarCodeblock", icon: Code2, run: (api) => api.insertBlock("```\n\n```") },
    ],
  },
  {
    key: "insert",
    labelKey: "editor.toolbarGroupInsert",
    actions: [
      { id: "wikilink", labelKey: "editor.toolbarWikilink", icon: FileText, run: (api) => api.toggleWrap("[[", "]]") },
      { id: "link", labelKey: "editor.toolbarLink", icon: Link2, run: (api) => api.toggleWrap("[", "](url)") },
      {
        id: "table",
        labelKey: "editor.toolbarTable",
        icon: Table,
        run: (api) => api.insertBlock("| Column 1 | Column 2 |\n| --- | --- |\n| Data | Data |"),
      },
      { id: "hr", labelKey: "editor.toolbarHr", icon: Minus, run: (api) => api.insertBlock("---") },
      {
        id: "template",
        labelKey: "editor.toolbarTemplate",
        icon: FilePlus2,
        run: (api) => {
          const cfg = useSidraConfigStore.getState().config;
          const vaultId = useVaultStore.getState().currentVaultId;
          const selected = useNodeStore.getState().selectedNode;
          const snippet = buildTemplateBodySnippet({
            templateId: cfg.schema.default_template,
            vaultId,
            title: selected?.name || "Untitled",
            mode: cfg.mode.primary_mode,
            author: cfg.access.owner_handle,
          });
          api.insertBlock(snippet);
        },
      },
    ],
  },
];

export function EditorFormatToolbar({
  api,
  groups,
  className,
}: EditorFormatToolbarProps) {
  const { t } = useTranslation();
  const visibleGroups = TOOLBAR_GROUPS.filter((group) => groups[group.key]);

  if (visibleGroups.length === 0) return null;

  return (
    <div
      role="toolbar"
      aria-label={t("editor.toolbarAria")}
      data-testid="editor-format-toolbar"
      className={cn(
        "hidden md:flex items-center gap-1 overflow-x-auto no-scrollbar rounded-lg border border-border/60 bg-background/90 px-1.5 py-1 backdrop-blur-md shadow-xs",
        "motion-reduce:transition-none",
        className,
      )}
    >
      {visibleGroups.map((group, groupIndex) => (
        <div
          key={group.key}
          role="group"
          aria-label={t(group.labelKey)}
          className={cn(
            "flex items-center gap-0.5 shrink-0",
            groupIndex > 0 && "pl-1.5 ml-0.5 border-l border-border/50",
          )}
        >
          {group.actions.map((action) => {
            const Icon = action.icon;
            const label = t(action.labelKey);
            return (
              <Button
                key={action.id}
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={!api}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  if (api) action.run(api);
                }}
                aria-label={label}
                title={label}
                className="text-muted-foreground hover:text-foreground hover:bg-muted/60 rounded-md"
              >
                <Icon className="w-3.5 h-3.5" />
              </Button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
