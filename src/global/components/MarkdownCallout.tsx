import React, { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Bug,
  CheckCircle2,
  ChevronRight,
  Flame,
  HelpCircle,
  Info,
  Lightbulb,
  Quote,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/global/utils";
import type { ParsedCalloutMeta } from "@/global/utils/markdownCalloutParser";

interface CalloutStyle {
  icon: LucideIcon;
  containerClass: string;
  headerClass: string;
}

const CALLOUT_STYLES: Record<string, CalloutStyle> = {
  note: { icon: Info, containerClass: "border-info/45 bg-info/10", headerClass: "text-info" },
  info: { icon: Info, containerClass: "border-info/45 bg-info/10", headerClass: "text-info" },
  abstract: { icon: BookOpen, containerClass: "border-primary/40 bg-primary/10", headerClass: "text-primary" },
  summary: { icon: BookOpen, containerClass: "border-primary/40 bg-primary/10", headerClass: "text-primary" },
  tip: { icon: Lightbulb, containerClass: "border-success/45 bg-success/10", headerClass: "text-success" },
  hint: { icon: Lightbulb, containerClass: "border-success/45 bg-success/10", headerClass: "text-success" },
  success: { icon: CheckCircle2, containerClass: "border-success/45 bg-success/10", headerClass: "text-success" },
  check: { icon: CheckCircle2, containerClass: "border-success/45 bg-success/10", headerClass: "text-success" },
  done: { icon: CheckCircle2, containerClass: "border-success/45 bg-success/10", headerClass: "text-success" },
  important: { icon: Flame, containerClass: "border-primary/50 bg-primary/10", headerClass: "text-primary" },
  warning: { icon: AlertTriangle, containerClass: "border-warning/50 bg-warning/10", headerClass: "text-warning" },
  caution: { icon: AlertTriangle, containerClass: "border-warning/50 bg-warning/10", headerClass: "text-warning" },
  danger: { icon: AlertTriangle, containerClass: "border-danger/50 bg-danger/10", headerClass: "text-danger" },
  error: { icon: AlertTriangle, containerClass: "border-danger/50 bg-danger/10", headerClass: "text-danger" },
  bug: { icon: Bug, containerClass: "border-danger/50 bg-danger/10", headerClass: "text-danger" },
  question: { icon: HelpCircle, containerClass: "border-warning/45 bg-warning/10", headerClass: "text-warning" },
  faq: { icon: HelpCircle, containerClass: "border-warning/45 bg-warning/10", headerClass: "text-warning" },
  quote: { icon: Quote, containerClass: "border-border bg-muted/35", headerClass: "text-muted-foreground" },
  cite: { icon: Quote, containerClass: "border-border bg-muted/35", headerClass: "text-muted-foreground" },
};

export const MarkdownCallout: React.FC<{ meta: ParsedCalloutMeta }> = ({ meta }) => {
  const [open, setOpen] = useState(meta.foldMode !== "-");
  const style = CALLOUT_STYLES[meta.type] ?? CALLOUT_STYLES.note;
  const Icon = style.icon;
  const isFoldable = meta.foldMode !== null;

  return (
    <div
      data-testid="markdown-callout"
      data-callout-type={meta.type}
      className={cn(
        "my-4 rounded-xl border border-l-4 px-3.5 py-2.5 transition-colors",
        style.containerClass,
      )}
    >
      <div className="flex items-center gap-2">
        <Icon className={cn("w-4 h-4 shrink-0", style.headerClass)} />
        {isFoldable ? (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className={cn(
              "flex-1 flex items-center justify-between gap-2 text-left sidra-text-sm font-semibold capitalize cursor-pointer",
              style.headerClass,
            )}
          >
            <span>{meta.title}</span>
            <ChevronRight
              className={cn("w-4 h-4 transition-transform duration-150", open && "rotate-90")}
            />
          </button>
        ) : (
          <div className={cn("sidra-text-sm font-semibold capitalize", style.headerClass)}>
            {meta.title}
          </div>
        )}
      </div>
      {open && React.Children.count(meta.bodyChildren) > 0 && (
        <div className="mt-1.5 text-foreground/95 [&>p:last-child]:mb-0">
          {meta.bodyChildren}
        </div>
      )}
    </div>
  );
};
