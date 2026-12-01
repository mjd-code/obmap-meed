import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Compass,
  GraduationCap,
  Layers,
  Loader2,
  PenTool,
  Sparkles,
} from "lucide-react";
import { loadSandboxDraft, type SandboxModeId } from "@/domains/auth/shared/utils/localGuestSession";
import {
  ONBOARDING_PERSONAS,
  getOnboardingPersonaById,
  type OnboardingPersonaId,
} from "@/domains/auth/shared/utils/onboardingPersonas";
import { useTranslation, type TranslationKey } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Checkbox } from "@/global/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/global/ui/dialog";
import { Input } from "@/global/ui/input";
import { Label } from "@/global/ui/label";
import { cn } from "@/global/utils";

interface LandingOnboardingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialPersonaId?: OnboardingPersonaId;
}

const PERSONA_ICONS: Record<OnboardingPersonaId, typeof PenTool> = {
  writer: PenTool,
  researcher: Compass,
  teacher: GraduationCap,
  self_learner: BookOpen,
  pkm_power_user: Layers,
};

/**
 * 5-Persona Intent Onboarding (`< 90s`, zero dev jargon, `onboarding.md` AC-3).
 * Creates a ready-to-use Local Vault (no account required) preserving Sandbox notes.
 */
export function LandingOnboardingModal({
  open,
  onOpenChange,
  initialPersonaId = "researcher",
}: LandingOnboardingModalProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [selectedPersonaId, setSelectedPersonaId] =
    useState<OnboardingPersonaId>(initialPersonaId);
  const [selfLearnerMode, setSelfLearnerMode] = useState<SandboxModeId>("study");
  const [vaultName, setVaultName] = useState(
    () => getOnboardingPersonaById(initialPersonaId).defaultVaultName,
  );
  const [nameEdited, setNameEdited] = useState(false);
  const [includeSandboxDraft, setIncludeSandboxDraft] = useState(true);
  const [launching, setLaunching] = useState(false);

  const hasSandboxDraft = Boolean(loadSandboxDraft()?.content.trim());
  const selectedPersona = getOnboardingPersonaById(selectedPersonaId);
  const effectiveMode =
    selectedPersonaId === "self_learner" ? selfLearnerMode : selectedPersona.workspaceMode;

  useEffect(() => {
    if (!open) return;
    setSelectedPersonaId(initialPersonaId);
    setVaultName(getOnboardingPersonaById(initialPersonaId).defaultVaultName);
    setNameEdited(false);
    setSelfLearnerMode("study");
  }, [open, initialPersonaId]);

  const handleSelectPersona = (personaId: OnboardingPersonaId) => {
    setSelectedPersonaId(personaId);
    if (!nameEdited) {
      setVaultName(getOnboardingPersonaById(personaId).defaultVaultName);
    }
  };

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (launching) return;
    setLaunching(true);
    try {
      const { bootstrapOnboardingLocalVault } = await import(
        "@/pages/onboardingLocalVaultBootstrap"
      );
      await bootstrapOnboardingLocalVault({
        personaId: selectedPersonaId,
        workspaceModeOverride: effectiveMode,
        vaultName,
        includeSandboxDraft,
      });
      onOpenChange(false);
      navigate("/editor");
    } finally {
      setLaunching(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-testid="intent-onboarding-dialog"
        className="sm:max-w-2xl max-w-[calc(100vw-1.5rem)] max-h-[90vh] overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
            <Sparkles className="h-4 w-4 text-primary shrink-0" />
            <span>{t("onboarding.title")}</span>
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            {t("onboarding.subtitle")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleLaunch(e)} className="space-y-4">
          {/* 5-Persona Intent Grid (Zero Technical Jargon) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {ONBOARDING_PERSONAS.map((persona) => {
              const Icon = PERSONA_ICONS[persona.id];
              const active = persona.id === selectedPersonaId;
              return (
                <button
                  key={persona.id}
                  type="button"
                  data-onboarding-persona={persona.id}
                  data-persona-profile={persona.interfaceProfile}
                  data-persona-mode={persona.workspaceMode}
                  aria-pressed={active}
                  onClick={() => handleSelectPersona(persona.id)}
                  className={cn(
                    "rounded-xl border p-3 text-left transition-all space-y-1.5",
                    active
                      ? "border-primary bg-primary/10 ring-1 ring-primary/40"
                      : "border-border bg-card hover:border-primary/40",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
                      <Icon className="h-4 w-4 text-primary shrink-0" />
                      {t(persona.titleKey as TranslationKey)}
                    </span>
                    <Badge variant="outline" className="sidra-text-2xs capitalize shrink-0">
                      {t(`profiles.${persona.interfaceProfile}` as TranslationKey)}
                    </Badge>
                  </div>
                  <p className="sidra-text-xs text-muted-foreground leading-snug">
                    {t(persona.descKey as TranslationKey)}
                  </p>
                  <p className="sidra-text-2xs text-primary/90 font-medium">
                    {t(persona.setupKey as TranslationKey)}
                  </p>
                </button>
              );
            })}
          </div>

          {selectedPersonaId === "self_learner" && (
            <div className="rounded-lg border border-border bg-muted/25 p-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="sidra-text-xs font-medium text-foreground">
                {t("onboarding.selfLearnerModeChoice")}
              </span>
              <div className="inline-flex rounded-md border border-border bg-background p-0.5">
                {(["study", "freeform"] as const).map((modeOpt) => (
                  <button
                    key={modeOpt}
                    type="button"
                    data-testid={`self-learner-mode-${modeOpt}`}
                    aria-pressed={selfLearnerMode === modeOpt}
                    onClick={() => setSelfLearnerMode(modeOpt)}
                    className={cn(
                      "px-2.5 py-1 rounded sidra-text-xs font-medium transition-colors",
                      selfLearnerMode === modeOpt
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {t(`sandbox.mode.${modeOpt}` as TranslationKey)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="onboarding-vault-name" className="text-xs">
              {t("onboarding.vaultNameLabel")}
            </Label>
            <Input
              id="onboarding-vault-name"
              data-testid="onboarding-vault-name-input"
              value={vaultName}
              onChange={(e) => {
                setNameEdited(true);
                setVaultName(e.target.value);
              }}
              className="h-9 text-xs"
            />
          </div>

          {hasSandboxDraft && (
            <div className="flex items-center gap-2">
              <Checkbox
                id="onboarding-include-sandbox"
                checked={includeSandboxDraft}
                onCheckedChange={(v) => setIncludeSandboxDraft(v === true)}
              />
              <Label
                htmlFor="onboarding-include-sandbox"
                className="text-xs font-normal cursor-pointer"
              >
                {t("onboarding.keepSandboxNote")}
              </Label>
            </div>
          )}

          <DialogFooter className="flex-col-reverse sm:flex-row sm:justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                navigate("/auth?mode=login");
              }}
              className="sidra-text-xs text-muted-foreground hover:text-foreground underline-offset-4 hover:underline text-left"
            >
              {t("onboarding.alreadyHaveAccount")}
            </button>

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
              >
                {t("onboarding.cancel")}
              </Button>
              <Button
                type="submit"
                size="sm"
                data-testid="onboarding-launch-btn"
                disabled={launching}
                className="gap-1.5"
              >
                {launching && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>
                  {launching ? t("onboarding.launching") : t("onboarding.launchLocalBtn")}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
