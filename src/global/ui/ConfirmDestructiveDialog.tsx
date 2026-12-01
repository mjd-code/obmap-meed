import { useEffect, useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/global/ui/alert-dialog";
import { Input } from "@/global/ui/input";
import { Label } from "@/global/ui/label";
import { cn } from "@/global/utils";

export interface ConfirmDestructiveDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "destructive" | "warning";
  /** If set, user must type this exact phrase (e.g. "HAPUS") to enable the confirm button. */
  requireTypedText?: string;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}

/**
 * Reusable accessible confirmation modal (Radix AlertDialog) for destructive or global-impact actions.
 */
export function ConfirmDestructiveDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Hapus",
  cancelLabel = "Batal",
  variant = "destructive",
  requireTypedText,
  loading = false,
  onConfirm,
}: ConfirmDestructiveDialogProps) {
  const [typedText, setTypedText] = useState("");

  useEffect(() => {
    if (!open) {
      setTypedText("");
    }
  }, [open]);

  const requiresTyping = Boolean(requireTypedText && requireTypedText.length > 0);
  const isConfirmedMatch = !requiresTyping || typedText.trim() === requireTypedText;
  const isDestructive = variant === "destructive";

  const handleConfirm = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (!isConfirmedMatch || loading) return;
    await onConfirm();
    onOpenChange(false);
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent data-testid="confirm-destructive-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-base">
            {isDestructive ? (
              <Trash2 className="h-4 w-4 text-destructive shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-warning shrink-0" />
            )}
            <span>{title}</span>
          </AlertDialogTitle>
          <AlertDialogDescription className="text-xs sm:text-sm leading-relaxed">
            {description}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {requiresTyping && requireTypedText && (
          <div className="space-y-2 py-1">
            <Label htmlFor="confirm-destructive-typed-input" className="text-xs text-muted-foreground">
              Ketik <span className="font-mono font-semibold text-foreground">{requireTypedText}</span> untuk melanjutkan:
            </Label>
            <Input
              id="confirm-destructive-typed-input"
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              placeholder={requireTypedText}
              autoComplete="off"
              className="h-9 text-xs font-mono"
            />
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={!isConfirmedMatch || loading}
            className={cn(
              isDestructive
                ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                : "bg-warning text-warning-foreground hover:bg-warning/90",
            )}
          >
            {loading ? "Memproses..." : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
