import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PortableJsonConfigEditor, type SummaryBlockTopic } from "@/domains/settings/components/PortableJsonConfigEditor";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import {
  formatUserPreferencesJson,
  importPersonalPreferencesJson,
  personalPreferencesExportFileName,
  resetPersonalPreferencesOnly,
  serializePersonalPreferencesExport,
  validateUserPreferencesJson,
} from "@/domains/settings/shared/utils/configPortabilityService";

const PERSONAL_SCHEMA_TOPICS: readonly SummaryBlockTopic[] = [
  {
    block: "appearance",
    title: "appearance — Theme, Tokens, Fonts & Chrome (Scope A)",
    description: "Stores Color Scheme, theme presets, 5 font slots, desktop/mobile Chrome layout & editor typography.",
    exampleKeys: ["mode", "theme", "typography", "chrome", "editor"],
  },
  {
    block: "interfaceProfile",
    title: "interfaceProfile · locale · settingsTier",
    description: "Personal UI density (Minimal/Balanced/Pro/Custom), EN/ID language, & navigation disclosure tier.",
    exampleKeys: ["interfaceProfile", "locale", "settingsTier", "safe_mode"],
  },
  {
    block: "hotkeys",
    title: "hotkeys — Custom Command Keybindings",
    description: "Personal command shortcuts applied globally without overwriting any collaborators' vaults.",
    exampleKeys: ["omnibar.open", "editor.toggle-mode"],
  },
];

export function SettingsPersonalAdvancedSection() {
  const preferences = useUserPreferencesStore((s) => s.preferences);
  const setPreferences = useUserPreferencesStore((s) => s.setPreferences);
  const serializedActive = JSON.stringify(preferences, null, 2);

  const [rawDraft, setRawDraft] = useState(serializedActive);
  useEffect(() => {
    setRawDraft(serializedActive);
  }, [serializedActive]);

  const isDirty = rawDraft.trim() !== serializedActive.trim();
  const validation = validateUserPreferencesJson(rawDraft);

  const handleFormat = () => {
    const res = formatUserPreferencesJson(rawDraft);
    if (res.ok) setRawDraft(res.formatted);
  };

  const handleApply = () => {
    if (!validation.valid || !validation.parsed) return;
    const ok = setPreferences(validation.parsed, { markCustomized: true });
    if (ok) toast.success("Applied Scope A personal preferences");
  };

  const handleExport = () => {
    const blob = new Blob([serializePersonalPreferencesExport()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = personalPreferencesExportFileName();
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${personalPreferencesExportFileName()}`);
  };

  const handleImportText = (raw: string) => {
    const res = importPersonalPreferencesJson(raw);
    if (res.ok) {
      toast.success("Imported Scope A personal preferences (vault untouched)");
    } else if (res.ok === false) {
      toast.error(res.error);
    }
  };

  const handleScopedReset = () => {
    resetPersonalPreferencesOnly();
    toast.success("Personal preferences reset (active vault manifest untouched)");
  };

  return (
    <PortableJsonConfigEditor
      scope="personal"
      actionsSectionId="personal-config-actions"
      editorSectionId="personal-raw-json"
      title="sidra-preferences.v4.json (Scope A)"
      description="Portable personal comfort & UI preferences. Export, inspect, or reset without altering active Vault configuration."
      editorTitle="Personal Preferences JSON Editor"
      editorDescription="Edit Scope A UserPreferences directly with real-time Zod validation & diff preview."
      ariaLabel="Raw Personal Preferences JSON Editor"
      schemaTag="Scope A · UserPreferences v4"
      rawDraft={rawDraft}
      activeObject={preferences}
      isDirty={isDirty}
      validation={validation}
      summaryBlocks={PERSONAL_SCHEMA_TOPICS}
      applyLabel="Apply Personal Config"
      resetScopeLabel="Reset Personal Only"
      onChangeDraft={setRawDraft}
      onFormat={handleFormat}
      onResetDraft={() => setRawDraft(serializedActive)}
      onApply={handleApply}
      onExport={handleExport}
      onImportText={handleImportText}
      onScopedReset={handleScopedReset}
    />
  );
}
