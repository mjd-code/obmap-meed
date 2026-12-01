import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { AuthForm } from "@/domains/auth/components/AuthForm";
import { SidraLoader } from "@/global/components/SidraLoader";
import { SidraBrandMark } from "@/global/components/SidraBrandMark";
import { useBrandConfig } from "@/global/config/brand.config";
import { useTranslation } from "@/global/i18n";
import { Button } from "@/global/ui/button";

export default function Auth() {
  const brand = useBrandConfig();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, loading } = useAuth();
  const { t } = useTranslation();

  const mode = searchParams.get("mode") as
    | "login"
    | "register"
    | "reset"
    | "update-password"
    | null;

  useEffect(() => {
    // Redirect authenticated users to unified profile & vaults hub (except for password update)
    if (user && mode !== "update-password") {
      navigate("/profile", { replace: true });
    }
  }, [user, mode, navigate]);

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <SidraLoader size={96} aria-label="Memuat autentikasi" />
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-muted/30">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <SidraBrandMark size={56} variant="badge" className="mx-auto mb-3 shadow-sm" />
          <h1 className="text-3xl font-bold tracking-tight">{brand.name}</h1>
          <p className="text-muted-foreground mt-2">
            Ruang kerja graf pengetahuan Anda
          </p>
        </div>

        <AuthForm
          initialMode={mode || "login"}
          onSuccess={() => navigate("/profile", { replace: true })}
        />

        <div className="mt-4 text-center">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-testid="auth-local-start-btn"
            onClick={() => navigate("/?onboarding=1")}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            {t("onboarding.authLocalFallback")}
          </Button>
        </div>
      </div>
    </main>
  );
}
