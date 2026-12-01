import React from "react";
import { PenLine } from "lucide-react";
import { useTranslation } from "@/global/i18n";
import { cn } from "@/global/utils";

interface MobileReadingActionFabProps {
  visible: boolean;
  hiddenOnScroll: boolean;
  onEdit: () => void;
}

/**
 * Scroll-aware floating Edit pill shown exclusively on mobile/tablet (< md)
 * while in Reading Mode for effortless one-thumb transition into editing.
 */
export const MobileReadingActionFab: React.FC<MobileReadingActionFabProps> = ({
  visible,
  hiddenOnScroll,
  onEdit,
}) => {
  const { t } = useTranslation();

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={onEdit}
      data-testid="mobile-reading-edit-fab"
      aria-label={t("editor.switchToEdit")}
      className={cn(
        "md:hidden absolute right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30",
        "inline-flex items-center gap-2 rounded-full px-4 py-2.5 shadow-lg border border-primary/40",
        "bg-primary text-primary-foreground sidra-text-xs font-semibold",
        "transition-all duration-200 ease-out active:scale-95 cursor-pointer",
        hiddenOnScroll ? "translate-y-16 opacity-0 pointer-events-none" : "translate-y-0 opacity-100",
      )}
    >
      <PenLine className="w-4 h-4" />
      <span>{t("editor.mobileEditFab")}</span>
    </button>
  );
};
