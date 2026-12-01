import { Checkbox } from "@/global/ui/checkbox";
import { Button } from "@/global/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/global/ui/dialog";
import { Label } from "@/global/ui/label";
import { useTranslation } from "@/global/i18n";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import { WorkspaceSetupView } from "@/domains/settings/components/WorkspaceSetupView";

export interface FirstVaultSetupFlowProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSkipToEditor: () => void;
}

export function FirstVaultSetupFlow({
  open,
  onOpenChange,
  onSkipToEditor,
}: FirstVaultSetupFlowProps) {
  const { t } = useTranslation();
  const offerSetup = useUserPreferencesStore((s) => s.preferences.offerWorkspaceSetupOnNewVault);
  const setOfferSetup = useUserPreferencesStore((s) => s.setOfferWorkspaceSetupOnNewVault);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pr-6">
          <div>
            <DialogTitle className="text-base">First-Vault Guided Setup</DialogTitle>
            <DialogDescription className="text-xs">
              Optional visual configuration with live preview. Skip anytime to jump straight into writing.
            </DialogDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-testid="skip-first-vault-setup"
            onClick={() => {
              onOpenChange(false);
              onSkipToEditor();
            }}
            className="h-8 text-xs shrink-0"
          >
            {t("settings.setup.skipAction")}
          </Button>
        </DialogHeader>

        <WorkspaceSetupView
          mode="first_vault"
          onApplied={() => {
            onOpenChange(false);
            onSkipToEditor();
          }}
          onSkip={() => {
            onOpenChange(false);
            onSkipToEditor();
          }}
        />

        <div className="flex items-center gap-2 border-t border-border/60 pt-3">
          <Checkbox
            id="offer-setup-new-vault"
            checked={offerSetup}
            onCheckedChange={(v) => setOfferSetup(v === true)}
          />
          <Label htmlFor="offer-setup-new-vault" className="text-xs font-normal cursor-pointer">
            {t("settings.setup.offerOnNewVault")}
          </Label>
        </div>
      </DialogContent>
    </Dialog>
  );
}
