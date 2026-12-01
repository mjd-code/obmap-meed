import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { AdminService } from "@/domains/admin/shared/api/AdminService";
import { toast } from "sonner";

export function useSuperadminGuard() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [isSuperadmin, setIsSuperadmin] = useState<boolean | null>(null);
  const [needsSetup, setNeedsSetup] = useState<boolean>(false);
  const [checking, setChecking] = useState(true);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const verifyAccess = useCallback(async () => {
    if (authLoading) return;

    if (!user) {
      toast.error("Silakan masuk terlebih dahulu untuk mengakses area Admin.");
      navigate("/auth", { replace: true });
      return;
    }

    setChecking(true);

    // Cek apakah sistem belum memiliki Superadmin perdana
    const { hasSuperadmin } = await AdminService.checkSuperadminBootstrapStatus();
    if (!mountedRef.current) return;

    if (!hasSuperadmin) {
      setNeedsSetup(true);
      setIsSuperadmin(true); // Izinkan masuk ke layar setup wizard
      setChecking(false);
      return;
    }

    const authorized = await AdminService.isCurrentUserSuperadmin();
    if (!mountedRef.current) return;

    if (!authorized) {
      toast.error("Akses Ditolak: Anda memerlukan hak Superadmin untuk membuka halaman ini.");
      navigate("/editor", { replace: true });
      return;
    }

    setIsSuperadmin(true);
    setNeedsSetup(false);
    setChecking(false);
  }, [user, authLoading, navigate]);

  useEffect(() => {
    void verifyAccess();
  }, [verifyAccess]);

  return {
    isAuthorized: !!isSuperadmin,
    needsSetup,
    loading: authLoading || checking,
    recheck: verifyAccess,
  };
}