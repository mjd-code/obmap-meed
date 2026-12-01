/**
 * src/domains/settings/sections/AccountSettings.tsx
 * Unified Account & Profile Section
 */

import { useState } from "react";
import { User, LogIn, Lock, ShieldAlert, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/global/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/global/ui/tabs";
import { ConfirmDestructiveDialog } from "@/global/ui/ConfirmDestructiveDialog";
import { SettingsAccountProfileTab } from "@/domains/settings/components/SettingsAccountProfileTab";
import { SettingsSectionCard } from "@/domains/settings/components/SettingsSectionCard";
import { SettingsSecurityModals } from "@/domains/settings/components/SettingsSecurityModals";
import { useSettingsAccountController } from "@/domains/settings/shared/hooks/useSettingsAccountController";
import { useBrandConfig } from "@/global/config/brand.config";

export interface AccountSettingsProps {
  initialTab?: "profile" | "security" | string;
  hideTabs?: boolean;
}

/** Declarative view for account profile management, session status, and security credentials. */
export function AccountSettings({
  initialTab = "profile",
  hideTabs = false,
}: AccountSettingsProps) {
  const brand = useBrandConfig();
  const controller = useSettingsAccountController(initialTab);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // State: Belum Login
  if (!controller.user && !controller.loading) {
    return (
      <div
        data-account-auth-state="signed-out"
        className="flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-xl border border-dashed border-border bg-card/40"
      >
        <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-3 text-primary">
          <User className="w-6 h-6" />
        </div>
        <h3 className="text-base font-semibold text-foreground">
          Sesi Akun Belum Terhubung
        </h3>
        <p className="text-xs text-muted-foreground max-w-sm mt-1 mb-4">
          Masuk atau buat akun {brand.name} Cloud untuk menyinkronkan vault catatan
          Anda, mengelola kredensial, dan berkolaborasi.
        </p>
        <Button
          onClick={controller.handleNavigateAuth}
          size="sm"
          className="gap-2"
        >
          <LogIn className="w-4 h-4" /> Masuk ke Akun
        </Button>
      </div>
    );
  }

  if (controller.loading || !controller.user) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground text-xs gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-primary" /> Memuat data
        akun...
      </div>
    );
  }

  const securitySection = (
    <SettingsSectionCard
      icon={ShieldAlert}
      title="Keamanan Akun & Kredensial"
      description="Kelola kata sandi akun dan penghapusan akun permanen."
      contentClassName="p-0 space-y-0 divide-y divide-border/60"
    >
      {/* Baris 1: Kata Sandi */}
      <div
        id="email-security"
        className="p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-muted/10 transition-colors"
      >
        <div className="flex items-center gap-3.5">
          <div className="p-2 rounded-lg bg-primary/10 text-primary">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-foreground">Kata Sandi Akun</h4>
            <p className="text-xs text-muted-foreground">
              Perbarui kata sandi akun secara berkala untuk menjaga keamanan ruang kerja Anda.
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="text-xs shrink-0"
          onClick={() => controller.setIsPasswordModalOpen(true)}
        >
          Ganti Kata Sandi
        </Button>
      </div>

      {/* Baris 2: Hapus Akun (Danger Zone) */}
      <div
        id="danger-zone"
        className="p-4 sm:p-5 flex items-center justify-between gap-4 bg-destructive/5 hover:bg-destructive/10 transition-colors"
      >
        <div className="flex items-center gap-3.5">
          <div className="p-2 rounded-lg bg-destructive/10 text-destructive">
            <Trash2 className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-destructive">Zona Bahaya: Hapus Akun</h4>
            <p className="text-xs text-muted-foreground">
              Menghapus akun Anda secara permanen beserta akses cloud vault pribadi.
            </p>
          </div>
        </div>
        <Button
          variant="destructive"
          size="sm"
          className="text-xs shrink-0 gap-1.5"
          onClick={() => setConfirmDeleteOpen(true)}
        >
          <Trash2 className="w-3.5 h-3.5" /> Hapus Akun
        </Button>
      </div>
    </SettingsSectionCard>
  );

  return (
    <div className="space-y-6">
      {hideTabs ? (
        initialTab === "security" ? (
          securitySection
        ) : (
          <SettingsAccountProfileTab
            standalone
            user={controller.user}
            profile={controller.profile}
            profileForm={controller.profileForm}
            usernameStatus={controller.usernameStatus}
            usernameMessage={controller.usernameMessage}
            isUsernameChanged={controller.isUsernameChanged}
            isSubmitDisabled={controller.isSubmitDisabled}
            isSavingProfile={controller.isSavingProfile}
            currentDisplayUsername={controller.currentDisplayUsername}
            onUsernameChange={controller.handleUsernameInputChange}
            onSubmitProfile={controller.handleProfileSubmit}
            onSignOut={controller.handleSignOut}
          />
        )
      ) : (
        <Tabs
          value={controller.activeTab}
          onValueChange={controller.setActiveTab}
          className="w-full"
        >
          <TabsList className="grid w-full grid-cols-2 h-10 p-1 bg-muted/60">
            <TabsTrigger value="profile" className="text-xs sm:text-sm font-medium gap-1.5">
              <User className="w-3.5 h-3.5" />
              Profil & Sesi
            </TabsTrigger>
            <TabsTrigger value="security" className="text-xs sm:text-sm font-medium gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              Keamanan & Kredensial
            </TabsTrigger>
          </TabsList>

          <SettingsAccountProfileTab
            user={controller.user}
            profile={controller.profile}
            profileForm={controller.profileForm}
            usernameStatus={controller.usernameStatus}
            usernameMessage={controller.usernameMessage}
            isUsernameChanged={controller.isUsernameChanged}
            isSubmitDisabled={controller.isSubmitDisabled}
            isSavingProfile={controller.isSavingProfile}
            currentDisplayUsername={controller.currentDisplayUsername}
            onUsernameChange={controller.handleUsernameInputChange}
            onSubmitProfile={controller.handleProfileSubmit}
            onSignOut={controller.handleSignOut}
          />

          <TabsContent value="security" className="mt-4 space-y-4">
            {securitySection}
          </TabsContent>
        </Tabs>
      )}

      <SettingsSecurityModals
        isPasswordModalOpen={controller.isPasswordModalOpen}
        onPasswordModalOpenChange={controller.setIsPasswordModalOpen}
        passwordForm={controller.passwordForm}
        isUpdatingPassword={controller.isUpdatingPassword}
        onSubmitPassword={controller.handlePasswordSubmit}
      />

      <ConfirmDestructiveDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="Konfirmasi Penghapusan Akun Permanen"
        description="Tindakan ini tidak dapat dibatalkan. Seluruh data profil Anda dan vault cloud pribadi yang terhubung akan dihapus secara permanen dari server."
        confirmLabel="Ya, Hapus Akun Saya"
        requireTypedText="HAPUS"
        loading={controller.isDeletingAccount}
        onConfirm={controller.handleDeleteAccount}
      />
    </div>
  );
}
