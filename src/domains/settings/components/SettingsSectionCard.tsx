import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/global/utils";

export interface SettingsSectionCardProps {
  id?: string;
  icon?: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}

/** Unified, consistent container card for all Settings Hub sub-sections. */
export function SettingsSectionCard({
  id,
  icon: Icon,
  title,
  description,
  badge,
  actions,
  children,
  className,
  contentClassName,
}: SettingsSectionCardProps) {
  return (
    <section
      id={id}
      className={cn(
        "rounded-xl border border-border bg-card shadow-xs overflow-hidden",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-muted/15 px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2.5 min-w-0">
          {Icon && (
            <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
              <Icon className="h-4 w-4" />
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-foreground truncate">{title}</h2>
            {description && (
              <p className="sidra-text-2xs text-muted-foreground mt-0.5">{description}</p>
            )}
          </div>
        </div>
        {(badge || actions) && (
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {badge}
            {actions}
          </div>
        )}
      </div>

      <div className={cn("p-4 sm:p-5 space-y-4", contentClassName)}>{children}</div>
    </section>
  );
}
