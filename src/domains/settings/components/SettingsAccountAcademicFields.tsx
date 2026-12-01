import type { UseFormReturn } from "react-hook-form";
import { useTranslation } from "@/global/i18n";
import { Input } from "@/global/ui/input";
import { Label } from "@/global/ui/label";
import type { ProfileFormData } from "@/domains/settings/shared/hooks/useSettingsAccountController";

interface SettingsAccountAcademicFieldsProps {
  profileForm: UseFormReturn<ProfileFormData>;
}

/**
 * Academic & craft identity fields (`headline`, `affiliation`, `orcid_id`)
 * synchronized with `public.profiles` and rendered on the Scholar Profile.
 */
export function SettingsAccountAcademicFields({
  profileForm,
}: SettingsAccountAcademicFieldsProps) {
  const { t } = useTranslation();

  return (
    <div id="academic-affiliation" className="grid gap-3 pt-1">
      <div className="space-y-1.5">
        <Label htmlFor="headline" className="text-xs font-medium">
          {t("account.headlineLabel")}
        </Label>
        <Input
          id="headline"
          placeholder={t("account.headlinePlaceholder")}
          {...profileForm.register("headline")}
          className="h-9 text-sm"
        />
        {profileForm.formState.errors.headline && (
          <p className="sidra-text-xs text-destructive">
            {profileForm.formState.errors.headline.message}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="affiliation" className="text-xs font-medium">
            {t("account.affiliationLabel")}
          </Label>
          <Input
            id="affiliation"
            placeholder={t("account.affiliationPlaceholder")}
            {...profileForm.register("affiliation")}
            className="h-9 text-sm"
          />
          {profileForm.formState.errors.affiliation && (
            <p className="sidra-text-xs text-destructive">
              {profileForm.formState.errors.affiliation.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="orcid_id" className="text-xs font-medium">
            {t("account.orcidLabel")}
          </Label>
          <Input
            id="orcid_id"
            placeholder={t("account.orcidPlaceholder")}
            {...profileForm.register("orcid_id")}
            className="h-9 text-sm font-mono"
          />
          {profileForm.formState.errors.orcid_id && (
            <p className="sidra-text-xs text-destructive">
              {profileForm.formState.errors.orcid_id.message}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
