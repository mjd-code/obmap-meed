/**
 * Headless Controller for the Universal Omnibar (`Ctrl/Cmd+K`, Wave 3A `v0.3.2`, `ADR-0030`)
 * and `Ctrl/Cmd+P` Command Palette (`FrontEndAuditP1P2P3Fixes` preserved).
 *
 * Strictly zero imports from `domains/workspace` or `domains/editor` to keep
 * mutual domain coupling `<= 4` (`ADR-0029`).
 */

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useInterfaceProfile, useTranslation } from "@/global/i18n";
import { useNodeStore, useVaultStore } from "@/global/stores";
import type { EditorApi, InterfaceProfileId } from "@/global/types";
import { subscribeActiveEditor } from "@/global/utils/activeEditor";
import { commandRegistry, type Command } from "@/global/utils/commandRegistry";
import {
  buildInitialNoteContentFromSchema,
  listVaultNoteTemplatesSync,
} from "@/global/utils/noteTemplateBuilder";
import { useFeatureEnabled } from "@/domains/settings/shared/hooks/useFeatureEnabled";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useSettingsHubStore } from "@/domains/settings/shared/stores/useSettingsHubStore";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import { onOpenCommandPalette } from "@/domains/settings/shared/utils/paletteEvents";
import {
  SETTINGS_CATALOG,
  searchSettingsCatalog,
  type SettingsSubId,
} from "@/domains/settings/shared/utils/settingsCatalog";

const WORKSPACE_PALETTE_PREFIXES = ["/editor", "/profile", "/settings", "/admin"];

function isPaletteShortcutAllowedPath(pathname: string): boolean {
  return WORKSPACE_PALETTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function toSlug(raw: string): string {
  return (
    raw
      .trim()
      .toLowerCase()
      .replace(/\.md$/i, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "note"
  );
}

export const WORKSPACE_MODE_SWITCH_OPTIONS: ReadonlyArray<{
  id: "freeform" | "atlas" | "studio" | "study";
  presetId: string;
  label: string;
}> = [
  { id: "freeform", presetId: "core-freeform", label: "Freeform" },
  { id: "atlas", presetId: "core-atlas", label: "Atlas" },
  { id: "studio", presetId: "core-studio", label: "Studio" },
  { id: "study", presetId: "core-academy", label: "Study" },
];

export const INTERFACE_PROFILE_SWITCH_OPTIONS: readonly InterfaceProfileId[] = [
  "minimal",
  "balanced",
  "pro",
];

export function useOmnibarController() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [commands, setCommands] = useState<Command[]>([]);
  const [editor, setEditor] = useState<EditorApi | null>(null);
  const paletteEnabled = useFeatureEnabled("command-palette");

  const nodes = useNodeStore((s) => s.nodes);
  const vaultId = useVaultStore((s) => s.currentVaultId);
  const config = useSidraConfigStore((s) => s.config);
  const vaultName = useSidraConfigStore((s) => s.vaultName);
  const { t, locale, setLocale } = useTranslation();
  const { interfaceProfile, setInterfaceProfile } = useInterfaceProfile();

  useEffect(() => commandRegistry.subscribe(setCommands), []);
  useEffect(() => subscribeActiveEditor(setEditor), []);
  useEffect(() => onOpenCommandPalette(() => setOpen(true)), []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const mod = event.metaKey || event.ctrlKey;

      if (mod && key === "k") {
        if (!paletteEnabled) return;
        event.preventDefault();
        setOpen((prev) => !prev);
        return;
      }

      if (mod && key === "p") {
        if (!paletteEnabled) return;
        const pathname = typeof window !== "undefined" ? window.location.pathname : "";
        if (!isPaletteShortcutAllowedPath(pathname)) return;
        event.preventDefault();
        setOpen((prev) => !prev);
        return;
      }

      if (!event.metaKey && !event.ctrlKey && !event.altKey) return;
      const command = commandRegistry.findByEvent(event);
      if (!command) return;
      if (command.isEnabled && !command.isEnabled({ editor })) return;
      event.preventDefault();
      command.run({ editor });
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editor, paletteEnabled]);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const noteItems = useMemo(
    () => nodes.filter((n) => n.type !== "folder"),
    [nodes],
  );

  const templates = useMemo(
    () => listVaultNoteTemplatesSync(vaultId),
    [vaultId],
  );

  const activeModeNormalized =
    config.mode.primary_mode === "academy" ? "study" : config.mode.primary_mode;

  const ownerHandleClean = (config.access.owner_handle || "@sidra.owner").replace(/^@/, "");
  const vaultSlug = toSlug(vaultName || config.meta.name || vaultId || "vault");

  const crossVaultCitations = useMemo(
    () =>
      noteItems.map((n) => ({
        nodeId: n.id,
        name: n.name,
        citation: `[[@${ownerHandleClean}/${vaultSlug}/${toSlug(n.name)}]]`,
      })),
    [noteItems, ownerHandleClean, vaultSlug],
  );

  const groupedCommands = useMemo(() => {
    const available = commands.filter((c) => (c.isEnabled ? c.isEnabled({ editor }) : true));
    const groups = new Map<string, Command[]>();
    available.forEach((command) => {
      const section = command.section ?? "General";
      const list = groups.get(section) ?? [];
      list.push(command);
      groups.set(section, list);
    });
    return Array.from(groups.entries());
  }, [commands, editor]);

  const closeAndRun = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  const openNote = (nodeId: string, title: string) =>
    closeAndRun(() => {
      const target = useNodeStore.getState().nodes.find((n) => n.id === nodeId) ?? null;
      if (target) useNodeStore.getState().setSelectedNode(target);
      window.dispatchEvent(
        new CustomEvent("sidra-omnibar-open-note", { detail: { nodeId, title } }),
      );
    });

  const quickCapture = (customTitle?: string) =>
    closeAndRun(() => {
      const title = customTitle?.trim() || `Quick Note ${new Date().toISOString().slice(11, 16)}`;
      const detail = { title, handled: false };
      window.dispatchEvent(new CustomEvent("sidra-omnibar-quick-capture", { detail }));
      if (!detail.handled) {
        const cfg = useSidraConfigStore.getState().config;
        const newNode = {
          id: `node-${Date.now()}`,
          name: title,
          type: "file" as const,
          parentId: null,
          depth: 0,
          tags: [],
          content: buildInitialNoteContentFromSchema(title, cfg.schema, cfg.publishing.license, {
            vaultId,
            templateId: cfg.schema.default_template,
            mode: cfg.mode.primary_mode,
            author: cfg.access.owner_handle,
          }),
        };
        useNodeStore.getState().addNode(newNode);
        useNodeStore.getState().setSelectedNode(newNode);
      }
    });

  const createNoteFromTemplate = (templateId: string, label: string) =>
    closeAndRun(() => {
      const title = `${label.split(" ")[0]} ${new Date().toISOString().slice(0, 10)}`;
      const detail = { templateId, noteName: title, handled: false };
      window.dispatchEvent(new CustomEvent("sidra-omnibar-create-from-template", { detail }));
      if (!detail.handled) {
        const cfg = useSidraConfigStore.getState().config;
        const newNode = {
          id: `node-${Date.now()}`,
          name: title,
          type: "file" as const,
          parentId: null,
          depth: 0,
          tags: [],
          content: buildInitialNoteContentFromSchema(title, cfg.schema, cfg.publishing.license, {
            vaultId,
            templateId,
            mode: cfg.mode.primary_mode,
            author: cfg.access.owner_handle,
          }),
        };
        useNodeStore.getState().addNode(newNode);
        useNodeStore.getState().setSelectedNode(newNode);
      }
    });

  const switchWorkspaceMode = (presetId: string) =>
    closeAndRun(() => {
      const store = useSidraConfigStore.getState();
      store.stagePreset(presetId);
      store.confirmApplyPreset();
    });

  const switchInterfaceProfile = (profile: InterfaceProfileId) =>
    closeAndRun(() => {
      setInterfaceProfile(profile);
      useUserPreferencesStore.getState().setInterfaceProfile(profile);
    });

  const toggleLanguage = () =>
    closeAndRun(() => {
      const next = locale === "en" ? "id" : "en";
      setLocale(next);
      useUserPreferencesStore.getState().setLocale(next);
    });

  const colorMode = useUserPreferencesStore((s) => s.preferences.appearance.mode);
  const workspaceSettingHits = searchSettingsCatalog(query);

  const openWorkspaceSetting = (subId: SettingsSubId, sectionId?: string) =>
    closeAndRun(() => {
      useSettingsHubStore.getState().selectSettings(subId, sectionId);
      window.dispatchEvent(
        new CustomEvent("sidra-omnibar-open-settings", {
          detail: { subId, sectionId },
        }),
      );
    });

  const openShareDrawer = () =>
    closeAndRun(() => {
      window.dispatchEvent(new CustomEvent("sidra-omnibar-open-share"));
    });

  const previewAsPublic = () =>
    closeAndRun(() => {
      window.dispatchEvent(
        new CustomEvent("sidra-open-public-preview", { detail: { scope: "vault" } }),
      );
    });

  const saveCheckpoint = () =>
    closeAndRun(() => {
      window.dispatchEvent(new CustomEvent("sidra-omnibar-save-checkpoint"));
    });

  const toggleColorScheme = () =>
    closeAndRun(() => {
      const current = useUserPreferencesStore.getState().preferences.appearance.mode;
      const nextMode = current === "light" ? "dark" : "light";
      const nextTheme = nextMode === "dark" ? "sidra-midnight" : "daylight-paper";
      useUserPreferencesStore.getState().patchAppearance({
        mode: nextMode,
        theme: nextTheme,
      });
    });

  const insertCrossVaultCite = (citation: string) =>
    closeAndRun(() => {
      if (editor) {
        editor.replaceSelection(citation);
      } else if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(citation).catch(() => {});
      }
      window.dispatchEvent(
        new CustomEvent("sidra-omnibar-insert-cite", { detail: { citation } }),
      );
      toast.success(citation);
    });

  const runRegisteredCommand = (command: Command) =>
    closeAndRun(() => {
      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(() => command.run({ editor }));
      } else {
        command.run({ editor });
      }
    });

  const findCatalogIcon = (id: SettingsSubId) =>
    SETTINGS_CATALOG.find((s) => s.id === id)?.icon ?? SETTINGS_CATALOG[0].icon;
  const Icons = {
    Setup: findCatalogIcon("workspace_setup"),
    Share: findCatalogIcon("vault_sharing"),
    Checkpoint: findCatalogIcon("vault_versions"),
    Appearance: findCatalogIcon("personal_appearance"),
  };

  return {
    open,
    setOpen,
    query,
    setQuery,
    paletteEnabled,
    t,
    locale,
    interfaceProfile,
    activeModeNormalized,
    colorMode,
    Icons,
    noteItems,
    templates,
    crossVaultCitations,
    groupedCommands,
    workspaceSettingHits,
    openNote,
    quickCapture,
    createNoteFromTemplate,
    switchWorkspaceMode,
    switchInterfaceProfile,
    toggleLanguage,
    openWorkspaceSetting,
    openShareDrawer,
    previewAsPublic,
    saveCheckpoint,
    toggleColorScheme,
    insertCrossVaultCite,
    runRegisteredCommand,
  };
}
