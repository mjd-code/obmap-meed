import type { UseFormReturn } from "react-hook-form";
import { Lock, Loader2 } from "lucide-react";
import { Button } from "@/global/ui/button";
import { Input } from "@/global/ui/input";
import { Label } from "@/global/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/global/ui/dialog";
import type { PasswordFormData } from "@/domains/settings/shared/hooks/useSettingsAccountController";

interface SettingsSecurityModalsProps {
  isPasswordModalOpen: boolean;
  onPasswordModalOpenChange: (open: boolean) => void;
  passwordForm: UseFormReturn<PasswordFormData>;
  isUpdatingPassword: boolean;
  onSubmitPassword: (data: PasswordFormData) => void;
}

/** Declarative security modal for updating the account password. */
export function SettingsSecurityModals({
  isPasswordModalOpen,
  onPasswordModalOpenChange,
  passwordForm,
  isUpdatingPassword,
  onSubmitPassword,
}: SettingsSecurityModalsProps) {
  return (
    <>
      {/* Modal Dialog Ganti Kata Sandi */}
      <Dialog
        open={isPasswordModalOpen}
        onOpenChange={onPasswordModalOpenChange}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              <Lock className="w-4 h-4 text-primary" /> Perbarui Kata Sandi
            </DialogTitle>
            <DialogDescription className="text-xs">
              Masukkan kata sandi baru minimal 8 karakter.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={passwordForm.handleSubmit(onSubmitPassword)}
            className="space-y-3.5"
          >
            <div className="space-y-1">
              <Label className="text-xs">Kata Sandi Saat Ini</Label>
              <Input
                type="password"
                {...passwordForm.register("currentPassword")}
                className="h-8 text-xs"
              />
              {passwordForm.formState.errors.currentPassword && (
                <p className="sidra-text-2xs text-destructive">
                  {passwordForm.formState.errors.currentPassword.message}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Kata Sandi Baru</Label>
              <Input
                type="password"
                {...passwordForm.register("newPassword")}
                className="h-8 text-xs"
              />
              {passwordForm.formState.errors.newPassword && (
                <p className="sidra-text-2xs text-destructive">
                  {passwordForm.formState.errors.newPassword.message}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Konfirmasi Kata Sandi Baru</Label>
              <Input
                type="password"
                {...passwordForm.register("confirmPassword")}
                className="h-8 text-xs"
              />
              {passwordForm.formState.errors.confirmPassword && (
                <p className="sidra-text-2xs text-destructive">
                  {passwordForm.formState.errors.confirmPassword.message}
                </p>
              )}
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onPasswordModalOpenChange(false)}
                className="text-xs"
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isUpdatingPassword}
                className="text-xs"
              >
                {isUpdatingPassword ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                ) : null}
                Simpan Kata Sandi
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
