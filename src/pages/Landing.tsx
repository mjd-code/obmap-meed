import { Suspense, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Check, Compass, Download, Sparkles } from "lucide-react";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import type { SandboxModeId } from "@/domains/auth/shared/utils/localGuestSession";
import type { OnboardingPersonaId } from "@/domains/auth/shared/utils/onboardingPersonas";
import { usePWA } from "@/domains/sync/shared/hooks/usePWA";
import { SidraBrandMark } from "@/global/components/SidraBrandMark";
import { useBrandConfig } from "@/global/config/brand.config";
import { useTranslation } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { cn } from "@/global/utils";
import { lazyWithRetry } from "@/global/utils/lazyWithRetry";
import { LandingOnboardingModal } from "@/pages/LandingOnboardingModal";
import {
  LandingFeaturesGrid,
  LandingLowerSections,
} from "@/pages/LandingSectionsAndFooter";

const LandingLiveSandbox = lazyWithRetry(() => import("@/pages/LandingLiveSandbox"), {
  name: "LandingLiveSandbox",
});

function mapSandboxModeToPersona(mode: SandboxModeId): OnboardingPersonaId {
  switch (mode) {
    case "studio":
      return "writer";
    case "study":
      return "self_learner";
    case "freeform":
      return "pkm_power_user";
    case "atlas":
    default:
      return "researcher";
  }
}

export default function Landing() {
  const brand = useBrandConfig();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, loading } = useAuth();
  const { canInstall, installApp, isInstalled } = usePWA();
  const { t, locale, setLocale } = useTranslation();

  const [onboardingOpen, setOnboardingOpen] = useState(
    () => searchParams.get("onboarding") === "1",
  );
  const [initialPersona, setInitialPersona] =
    useState<OnboardingPersonaId>("researcher");

  useEffect(() => {
    if (!loading && user) {
      navigate("/profile", { replace: true });
    }
  }, [user, loading, navigate]);

  const openOnboardingForMode = (mode?: SandboxModeId) => {
    setInitialPersona(mode ? mapSandboxModeToPersona(mode) : "researcher");
    setOnboardingOpen(true);
  };

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/5 rounded-full blur-3xl" />
      </div>

      {/* Header */}
      <header className="relative z-10 border-b border-border/50 bg-background/80 backdrop-blur-sm">
        <div className="container mx-auto px-4 sm:px-6 py-3 sm:py-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <SidraBrandMark size={36} variant="badge" className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 shadow-sm" />
            <span className="text-lg sm:text-xl font-bold tracking-tight">{brand.name}</span>
          </div>

          <nav aria-label="Primary Navigation" className="flex flex-wrap items-center gap-1.5 sm:gap-2.5">
            {canInstall && !isInstalled && (
              <Button
                variant="ghost"
                size="sm"
                onClick={installApp}
                className="gap-2"
                aria-label={t("landing.installApp")}
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">{t("landing.installShort")}</span>
              </Button>
            )}

            <div
              data-testid="landing-locale-toggle"
              className="inline-flex rounded-md border border-border bg-card p-0.5"
            >
              {(["en", "id"] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  data-testid={`landing-locale-${lang}`}
                  aria-pressed={locale === lang}
                  onClick={() => setLocale(lang)}
                  className={cn(
                    "px-2 py-0.5 rounded sidra-text-2xs font-medium uppercase transition-colors",
                    locale === lang
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {lang}
                </button>
              ))}
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/explore")}
              className="gap-1.5"
            >
              <Compass className="w-4 h-4 text-primary" />
              <span>{t("landing.ctaExplore")}</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/auth?mode=login")}
            >
              {t("landing.ctaSignIn")}
            </Button>

            <Button size="sm" onClick={() => openOnboardingForMode()}>
              {t("landing.ctaStartLocal")}
            </Button>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="relative z-10 container mx-auto px-4 sm:px-6 py-12 sm:py-16 text-center">
          <Badge variant="secondary" className="mb-5 px-4 py-1.5">
            <Sparkles className="w-3.5 h-3.5 mr-2" />
            {t("landing.badge")}
          </Badge>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight mb-5 bg-gradient-to-br from-foreground via-foreground to-muted-foreground bg-clip-text text-transparent">
            {t("landing.heroTitle")}
          </h1>

          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto mb-8">
            {t("landing.heroSubtitle")}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button
              size="lg"
              data-testid="landing-start-local-btn"
              onClick={() => openOnboardingForMode()}
              className="gap-2 px-7 w-full sm:w-auto"
            >
              {t("landing.ctaStartLocal")}
              <ArrowRight className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="lg"
              data-testid="landing-auth-btn"
              onClick={() => navigate("/auth?mode=register")}
              className="w-full sm:w-auto"
            >
              {t("landing.ctaSignUp")}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mt-8 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-primary" />
              {t("landing.trustFree")}
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-primary" />
              {t("landing.trustLocalFirst")}
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-primary" />
              {t("landing.trustNoAccount")}
            </div>
          </div>
        </section>

        {/* Isolated < 65KB Gzipped In-Memory Live Sandbox */}
        <Suspense
          fallback={
            <div className="container mx-auto px-4 sm:px-6 pb-12">
              <div className="mx-auto max-w-5xl h-64 rounded-2xl border border-border/50 bg-card/40 animate-pulse motion-reduce:animate-none" />
            </div>
          }
        >
          <LandingLiveSandbox onContinueInLocalVault={openOnboardingForMode} />
        </Suspense>

        {/* Features Grid */}
        <section className="relative z-10 container mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold mb-3">
              {t("landing.featuresHeading")}
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto text-sm sm:text-base">
              {t("landing.featuresSubheading")}
            </p>
          </div>

          <LandingFeaturesGrid />
        </section>

        <LandingLowerSections
          brandName={brand.name}
          canInstall={canInstall}
          isInstalled={isInstalled}
          onInstall={installApp}
          onStartLocal={() => openOnboardingForMode()}
          onNavigateInstall={() => navigate("/install")}
        />
      </main>

      <LandingOnboardingModal
        open={onboardingOpen}
        onOpenChange={setOnboardingOpen}
        initialPersonaId={initialPersona}
      />
    </div>
  );
}
