import {
  Compass,
  FilePlus2,
  FileText,
  Languages,
  Layers,
  Quote,
  Sparkles,
} from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/global/ui/command";
import { formatHotkey } from "@/global/utils/commandRegistry";
import {
  INTERFACE_PROFILE_SWITCH_OPTIONS,
  useOmnibarController,
  WORKSPACE_MODE_SWITCH_OPTIONS,
} from "@/domains/settings/shared/hooks/useOmnibarController";

/**
 * Universal Omnibar (`Ctrl/Cmd+K`) + Command Palette (`Ctrl/Cmd+P`).
 * Driven by headless controller `useOmnibarController.ts` (`<= 190` lines, pure JSX).
 */
export const CommandPalette = () => {
  const c = useOmnibarController();
  if (!c.paletteEnabled) return null;

  return (
    <CommandDialog open={c.open} onOpenChange={c.setOpen}>
      <CommandInput
        value={c.query}
        onValueChange={c.setQuery}
        placeholder={c.t("omnibar.placeholder")}
        className="pr-10"
      />
      <CommandList>
        <CommandEmpty>{c.t("omnibar.empty")}</CommandEmpty>

        {/* Quick Capture & Global Toggles */}
        <CommandGroup heading={c.t("omnibar.groupQuickActions")}>
          <CommandItem
            data-omnibar-action="quick-capture"
            value={`quick capture new note ${c.query}`}
            onSelect={() => c.quickCapture(c.query)}
          >
            <Sparkles className="mr-2 h-3.5 w-3.5 text-primary" />
            <span>
              {c.query.trim()
                ? c.t("omnibar.quickCaptureLabel", { query: c.query.trim() })
                : c.t("omnibar.quickCaptureDefault")}
            </span>
          </CommandItem>
          <CommandItem
            data-omnibar-action="switch-language"
            value="switch language en id indonesia english"
            onSelect={c.toggleLanguage}
          >
            <Languages className="mr-2 h-3.5 w-3.5 text-primary" />
            <span>{c.t("omnibar.switchLanguageLabel")}</span>
            <CommandShortcut className="uppercase">{c.locale}</CommandShortcut>
          </CommandItem>
          <CommandItem
            data-omnibar-action="open-workspace-setup"
            value="open workspace setup quick full onboarding guide"
            onSelect={() => c.openWorkspaceSetting("workspace_setup")}
          >
            <c.Icons.Setup className="mr-2 h-3.5 w-3.5 text-primary" />
            <span>{c.t("omnibar.openWorkspaceSetup")}</span>
          </CommandItem>
          <CommandItem
            data-omnibar-action="open-share-drawer"
            value="share publish access folder note link"
            onSelect={c.openShareDrawer}
          >
            <c.Icons.Share className="mr-2 h-3.5 w-3.5 text-primary" />
            <span>{c.t("omnibar.shareCurrent")}</span>
          </CommandItem>
          <CommandItem
            data-omnibar-action="preview-as-public"
            value="preview as public reader folder note website"
            onSelect={c.previewAsPublic}
          >
            <c.Icons.Share className="mr-2 h-3.5 w-3.5 text-primary" />
            <span>{c.t("omnibar.previewAsPublic")}</span>
          </CommandItem>
          <CommandItem
            data-omnibar-action="save-checkpoint"
            value="save checkpoint version snapshot backup"
            onSelect={c.saveCheckpoint}
          >
            <c.Icons.Checkpoint className="mr-2 h-3.5 w-3.5 text-primary" />
            <span>{c.t("omnibar.saveCheckpoint")}</span>
          </CommandItem>
          <CommandItem
            data-omnibar-action="toggle-color-scheme"
            value="toggle color scheme dark light theme mode"
            onSelect={c.toggleColorScheme}
          >
            <c.Icons.Appearance className="mr-2 h-3.5 w-3.5 text-primary" />
            <span>{c.t("omnibar.toggleColorScheme")}</span>
            <CommandShortcut className="uppercase">{c.colorMode}</CommandShortcut>
          </CommandItem>
        </CommandGroup>

        {/* Search Notes & Media */}
        {c.noteItems.length > 0 && (
          <CommandGroup heading={c.t("omnibar.groupSearchNotes")}>
            {c.noteItems.slice(0, 12).map((note) => (
              <CommandItem
                key={note.id}
                data-omnibar-action={`open-note-${note.id}`}
                value={`note ${note.name} ${(note.tags ?? []).join(" ")}`}
                onSelect={() => c.openNote(note.id, note.name)}
              >
                <FileText className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                <span className="truncate">{note.name}</span>
                {note.tags && note.tags.length > 0 && (
                  <CommandShortcut className="truncate max-w-[120px]">
                    #{note.tags[0]}
                  </CommandShortcut>
                )}
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {/* Switch Interface Profile (Scope A) */}
        <CommandGroup heading={c.t("omnibar.groupInterfaceProfiles")}>
          {INTERFACE_PROFILE_SWITCH_OPTIONS.map((profileId) => (
            <CommandItem
              key={profileId}
              data-omnibar-action={`switch-profile-${profileId}`}
              value={`interface profile ${profileId} ${c.t(`profiles.${profileId}` as const)}`}
              onSelect={() => c.switchInterfaceProfile(profileId)}
            >
              <Layers className="mr-2 h-3.5 w-3.5 text-primary" />
              <span>{c.t(`profiles.${profileId}` as const)}</span>
              {c.interfaceProfile === profileId && (
                <CommandShortcut>{c.t("omnibar.active")}</CommandShortcut>
              )}
            </CommandItem>
          ))}
        </CommandGroup>

        {/* Switch Workspace Mode (Scope B) */}
        <CommandGroup heading={c.t("omnibar.groupWorkspaceModes")}>
          {WORKSPACE_MODE_SWITCH_OPTIONS.map((modeOpt) => (
            <CommandItem
              key={modeOpt.id}
              data-omnibar-action={`switch-mode-${modeOpt.id}`}
              value={`workspace mode ${modeOpt.id} ${modeOpt.label}`}
              onSelect={() => c.switchWorkspaceMode(modeOpt.presetId)}
            >
              <Compass className="mr-2 h-3.5 w-3.5 text-primary" />
              <span>{modeOpt.label}</span>
              {c.activeModeNormalized === modeOpt.id && (
                <CommandShortcut>{c.t("omnibar.active")}</CommandShortcut>
              )}
            </CommandItem>
          ))}
        </CommandGroup>

        {/* New Note from Template */}
        <CommandGroup heading={c.t("omnibar.groupTemplates")}>
          {c.templates.map((tpl) => (
            <CommandItem
              key={tpl.id}
              data-omnibar-action={`create-template-${tpl.id}`}
              value={`template new note ${tpl.id} ${tpl.label} ${tpl.mode}`}
              onSelect={() => c.createNoteFromTemplate(tpl.id, tpl.label)}
            >
              <FilePlus2 className="mr-2 h-3.5 w-3.5 text-primary" />
              <span>{tpl.label}</span>
              <CommandShortcut>{tpl.mode}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>

        {/* Cross-Vault Cite */}
        {c.crossVaultCitations.length > 0 && (
          <CommandGroup heading={c.t("omnibar.groupCrossVaultCite")}>
            {c.crossVaultCitations.slice(0, 8).map((item) => (
              <CommandItem
                key={item.nodeId}
                data-omnibar-action={`cite-${item.nodeId}`}
                value={`cite cross vault ${item.name} ${item.citation}`}
                onSelect={() => c.insertCrossVaultCite(item.citation)}
              >
                <Quote className="mr-2 h-3.5 w-3.5 text-primary" />
                <span className="truncate font-mono sidra-text-2xs">{item.citation}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {/* Workspace Settings Catalog (17 items) */}
        {c.workspaceSettingHits.length > 0 && (
          <CommandGroup heading={c.t("omnibar.groupWorkspaceSettings")}>
            {c.workspaceSettingHits.map((hit) => {
              const SubIcon = hit.sub.icon;
              return (
                <CommandItem
                  key={`setting-${hit.sub.id}`}
                  data-omnibar-action={`open-setting-${hit.sub.id}`}
                  value={`settings ${hit.sub.categoryId} ${hit.sub.id} ${hit.sub.label} ${hit.sub.keywords.join(" ")} ${hit.matchedSection?.label ?? ""}`}
                  onSelect={() =>
                    c.openWorkspaceSetting(hit.sub.id, hit.matchedSection?.id)
                  }
                >
                  <SubIcon className="mr-2 h-3.5 w-3.5 text-primary" />
                  <span className="truncate">{hit.sub.label}</span>
                  <CommandShortcut className="capitalize">
                    {hit.matchedSection ? hit.matchedSection.symbol : hit.sub.categoryId}
                  </CommandShortcut>
                </CommandItem>
              );
            })}
          </CommandGroup>
        )}

        {/* Registered Commands */}
        {c.groupedCommands.map(([section, items]) => (
          <CommandGroup key={section} heading={section}>
            {items.map((command) => (
              <CommandItem
                key={command.id}
                value={`${section} ${command.name}`}
                onSelect={() => c.runRegisteredCommand(command)}
              >
                <span>{command.name}</span>
                {command.hotkey && (
                  <CommandShortcut>{formatHotkey(command.hotkey)}</CommandShortcut>
                )}
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  );
};
