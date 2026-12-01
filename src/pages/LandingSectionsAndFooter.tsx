import {
  ArrowRight,
  Cloud,
  Download,
  FileText,
  FolderTree,
  GitBranch,
  Link2,
  Network,
  Shield,
  Sparkles,
} from "lucide-react";
import { SidraBrandMark } from "@/global/components/SidraBrandMark";
import { useTranslation, type TranslationKey } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";

const LANDING_FEATURES: ReadonlyArray<{
  icon: typeof Network;
  titleKey: TranslationKey;
  descKey: TranslationKey;
}> = [
  { icon: Network, titleKey: "landing.featureGraphTitle", descKey: "landing.featureGraphDesc" },
  { icon: Link2, titleKey: "landing.featureLinksTitle", descKey: "landing.featureLinksDesc" },
  { icon: FolderTree, titleKey: "landing.featureModesTitle", descKey: "landing.featureModesDesc" },
  { icon: FileText, titleKey: "landing.featureMediaTitle", descKey: "landing.featureMediaDesc" },
  { icon: Cloud, titleKey: "landing.featureSyncTitle", descKey: "landing.featureSyncDesc" },
  { icon: Shield, titleKey: "landing.featurePrivacyTitle", descKey: "landing.featurePrivacyDesc" },
] as const;

export function LandingFeaturesGrid() {
  const { t } = useTranslation();

  return (
    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
      {LANDING_FEATURES.map((feature) => (
        <div
          key={feature.titleKey}
          className="group p-5 rounded-2xl border border-border/50 bg-card/50 hover:bg-card hover:border-border transition-all duration-300"
        >
          <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center mb-3.5 group-hover:bg-primary/20 transition-colors">
            <feature.icon className="w-5 h-5 text-primary" />
          </div>
          <h3 className="text-base font-semibold mb-1.5">{t(feature.titleKey)}</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">{t(feature.descKey)}</p>
        </div>
      ))}
    </div>
  );
}

interface LandingLowerSectionsProps {
  brandName: string;
  canInstall: boolean;
  isInstalled: boolean;
  onInstall: () => void;
  onStartLocal: () => void;
  onNavigateInstall: () => void;
}

export function LandingLowerSections({
  brandName,
  canInstall,
  isInstalled,
  onInstall,
  onStartLocal,
  onNavigateInstall,
}: LandingLowerSectionsProps) {
  const { t } = useTranslation();

  const storageOptions = [
    {
      icon: GitBranch,
      title: t("landing.storageLocalTitle"),
      description: t("landing.storageLocalDesc"),
      badge: t("landing.storageLocalBadge"),
      primary: true,
    },
    {
      icon: Cloud,
      title: t("landing.storageCloudTitle"),
      description: t("landing.storageCloudDesc"),
      badge: t("landing.storageCloudBadge"),
      primary: false,
    },
  ] as const;

  return (
    <>
      <section className="relative z-10 container mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="text-center mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold mb-3">{t("landing.storageHeading")}</h2>
          <p className="text-muted-foreground max-w-xl mx-auto text-sm sm:text-base">
            {t("landing.storageSubheading")}
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 max-w-3xl mx-auto">
          {storageOptions.map((option) => (
            <div
              key={option.title}
              className="relative p-6 rounded-2xl border border-border/50 bg-card/50 text-center hover:border-primary/50 transition-all"
            >
              <Badge
                variant={option.primary ? "default" : "secondary"}
                className="absolute -top-3 left-1/2 -translate-x-1/2"
              >
                {option.badge}
              </Badge>
              <div className="w-13 h-13 rounded-full bg-secondary flex items-center justify-center mx-auto mb-4">
                <option.icon className="w-6 h-6 text-primary" />
              </div>
              <h3 className="text-lg font-semibold mb-2">{option.title}</h3>
              <p className="text-sm text-muted-foreground">{option.description}</p>
            </div>
          ))}
        </div>
      </section>

      {canInstall && !isInstalled && (
        <section className="relative z-10 container mx-auto px-4 sm:px-6 py-12">
          <div className="max-w-2xl mx-auto text-center p-8 rounded-2xl border border-primary/20 bg-primary/5">
            <Download className="w-11 h-11 text-primary mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-3">{t("landing.installCardTitle")}</h2>
            <p className="text-muted-foreground mb-6 text-sm">{t("landing.installCardBody")}</p>
            <Button size="lg" onClick={onInstall} className="gap-2">
              <Download className="w-4 h-4" />
              {t("landing.installApp")}
            </Button>
          </div>
        </section>
      )}

      <section className="relative z-10 container mx-auto px-4 sm:px-6 py-14 sm:py-20 text-center">
        <h2 className="text-2xl sm:text-3xl font-bold mb-3">{t("landing.readyHeading")}</h2>
        <p className="text-muted-foreground max-w-xl mx-auto mb-7 text-sm sm:text-base">
          {t("landing.readySubheading")}
        </p>
        <Button size="lg" onClick={onStartLocal} className="gap-2 px-7">
          <Sparkles className="w-4 h-4" />
          {t("landing.ctaGuidedSetup")}
          <ArrowRight className="w-4 h-4" />
        </Button>
      </section>

      <footer className="relative z-10 border-t border-border/50 bg-background/80">
        <div className="container mx-auto px-4 sm:px-6 py-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <SidraBrandMark size={20} className="shrink-0" />
            <span>
              {brandName} — {t("landing.footerTagline")}
            </span>
          </div>
          <div className="flex items-center gap-6 text-sm text-muted-foreground">
            <button
              type="button"
              onClick={onNavigateInstall}
              className="hover:text-foreground transition-colors"
            >
              {t("landing.installGuide")}
            </button>
          </div>
        </div>
      </footer>
    </>
  );
}
