import { useEffect, useState } from "react";
import { Activity, LogOut, Monitor, ShieldCheck } from "lucide-react";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { SettingsSectionCard } from "@/domains/settings/components/SettingsSectionCard";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Switch } from "@/global/ui/switch";
import { toast } from "sonner";

const SESSION_POLICY_STORAGE_KEY = "sidra-session-policies";
const IDLE_LOCK_TIMEOUT_MS = 30 * 60 * 1000;

function readSessionPolicies(): { strictDeviceVerify: boolean; autoLockOnIdle: boolean } {
  try {
    const raw = localStorage.getItem(SESSION_POLICY_STORAGE_KEY);
    if (!raw) return { strictDeviceVerify: true, autoLockOnIdle: false };
    const parsed = JSON.parse(raw) as Partial<{
      strictDeviceVerify: boolean;
      autoLockOnIdle: boolean;
    }>;
    return {
      strictDeviceVerify: typeof parsed.strictDeviceVerify === "boolean" ? parsed.strictDeviceVerify : true,
      autoLockOnIdle: typeof parsed.autoLockOnIdle === "boolean" ? parsed.autoLockOnIdle : false,
    };
  } catch {
    return { strictDeviceVerify: true, autoLockOnIdle: false };
  }
}

function writeSessionPolicies(next: { strictDeviceVerify: boolean; autoLockOnIdle: boolean }): void {
  try {
    localStorage.setItem(SESSION_POLICY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota / privacy mode failures gracefully.
  }
}

/** Declarative view for active account sessions and session policies (`#active-sessions`, `#session-policies`). */
export function SettingsAccountSessionsSection() {
  const { user, session, profile, signOut } = useAuth();
  const initialPolicies = readSessionPolicies();
  const [autoLockOnIdle, setAutoLockOnIdle] = useState(initialPolicies.autoLockOnIdle);
  const [strictDeviceVerify, setStrictDeviceVerify] = useState(initialPolicies.strictDeviceVerify);

  useEffect(() => {
    if (!autoLockOnIdle || !user || typeof window === "undefined") return;
    let timerId = window.setTimeout(() => {
      void signOut().then(() => {
        toast.info("Sesi dikunci otomatis setelah 30 menit tidak aktif.");
      });
    }, IDLE_LOCK_TIMEOUT_MS);

    const resetTimer = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        void signOut().then(() => {
          toast.info("Sesi dikunci otomatis setelah 30 menit tidak aktif.");
        });
      }, IDLE_LOCK_TIMEOUT_MS);
    };

    window.addEventListener("pointerdown", resetTimer, { passive: true });
    window.addEventListener("keydown", resetTimer, { passive: true });
    return () => {
      window.clearTimeout(timerId);
      window.removeEventListener("pointerdown", resetTimer);
      window.removeEventListener("keydown", resetTimer);
    };
  }, [autoLockOnIdle, user, signOut]);

  const userAgent =
    typeof navigator !== "undefined" ? navigator.userAgent : "Local Browser Session";
  const lastSignIn = user?.last_sign_in_at
    ? new Date(user.last_sign_in_at).toLocaleString()
    : "Sesi lokal aktif";

  const handleRevokeSession = async () => {
    if (!user) {
      toast.info("Saat ini berjalan dalam Mode Tamu lokal.");
      return;
    }
    await signOut();
    toast.success("Sesi saat ini diakhiri.");
  };

  return (
    <div className="space-y-6">
      <SettingsSectionCard
        id="active-sessions"
        icon={Activity}
        title="Active Sessions"
        description="Perangkat dan status autentikasi yang terhubung ke akun Sidra Anda."
        badge={
          <Badge variant={session ? "success" : "secondary"} className="sidra-text-2xs">
            {session ? "Cloud Authenticated" : "Local-First Session"}
          </Badge>
        }
      >
        <div className="rounded-lg border border-border/80 bg-background/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <Monitor className="h-4 w-4 text-primary mt-0.5 shrink-0" />
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-semibold text-foreground truncate">
                {profile?.display_name || user?.email || "Sesi Perangkat Lokal"}
              </p>
              <p className="sidra-text-2xs text-muted-foreground truncate">
                Masuk terakhir: {lastSignIn}
              </p>
              <p className="sidra-text-2xs font-mono text-muted-foreground/80 truncate">
                {userAgent.slice(0, 72)}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRevokeSession}
            className="gap-1.5 text-xs shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" />
            {user ? "Cabut Sesi Ini" : "Mode Lokal"}
          </Button>
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard
        id="session-policies"
        icon={ShieldCheck}
        title="Session Policies"
        description="Kontrol keamanan sesi lokal dan verifikasi perangkat."
      >
        <div className="divide-y divide-border/60 rounded-lg border border-border/70">
          <div className="p-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-foreground">
                Pertahankan cache IndexedDB terisolasi per user
              </p>
              <p className="sidra-text-2xs text-muted-foreground">
                Membersihkan data vault sesi lokal otomatis saat logout.
              </p>
            </div>
            <Switch
              aria-label="Pertahankan cache IndexedDB terisolasi per user"
              checked={strictDeviceVerify}
              onCheckedChange={(v) => {
                setStrictDeviceVerify(v);
                writeSessionPolicies({ strictDeviceVerify: v, autoLockOnIdle });
                toast.success("Kebijakan isolasi sesi diperbarui.");
              }}
            />
          </div>
          <div className="p-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-foreground">
                Kunci otomatis editor setelah diam 30 menit
              </p>
              <p className="sidra-text-2xs text-muted-foreground">
                Membatasi modifikasi vault saat meninggalkan perangkat.
              </p>
            </div>
            <Switch
              aria-label="Kunci otomatis editor setelah diam 30 menit"
              checked={autoLockOnIdle}
              onCheckedChange={(v) => {
                setAutoLockOnIdle(v);
                writeSessionPolicies({ strictDeviceVerify, autoLockOnIdle: v });
                toast.success("Kebijakan idle lock diperbarui.");
              }}
            />
          </div>
        </div>
      </SettingsSectionCard>
    </div>
  );
}
