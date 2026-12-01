/**
 * Editor Settings Store - Reactive view projection for the markdown editor,
 * synchronized cleanly with `UnifiedConfigEngine` (zero split-brain `editor-settings` storage, ADR-0019).
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import {
  unifiedConfigEngine,
  type EditorBridgePayload,
} from '@/domains/settings/shared/api/UnifiedConfigEngine';

export type EditorFontFamily = 'sans' | 'serif' | 'mono' | (string & {});
export type EditorDefaultViewMode = 'reading' | 'live' | 'source';
export type EditorLayoutWidth = 'readable' | 'wide';

export interface EditorAppearanceConfig {
  fontFamily: EditorFontFamily;
  fontSize: number; // px
  lineHeight: number;
  contentWidth: number; // characters
  limitContentWidth: boolean;
  layoutWidth: EditorLayoutWidth;
  showReadingProgress: boolean;
  showReadingMeta: boolean;
  showLineNumbers: boolean;
  highlightActiveLine: boolean;
  highlightSelectionMatches: boolean;
}

export interface EditorBehaviorConfig {
  defaultViewMode: EditorDefaultViewMode;
  doubleClickToEdit: boolean;
  lineWrapping: boolean;
  indentUnit: number; // spaces
  tabIndents: boolean;
  autoCloseBrackets: boolean;
  bracketMatching: boolean;
  indentOnInput: boolean;
  spellcheck: boolean;
  autoSaveDelay: number; // ms
}

export interface EditorSuggestionsConfig {
  enabled: boolean;
  activateOnTyping: boolean;
  wikilinks: boolean;
  tags: boolean;
  properties: boolean;
  slashCommands: boolean;
}

export interface EditorToolbarConfig {
  showToolbar: boolean;
  floatingToolbar: boolean;
  showProperties: boolean;
  showWordCount: boolean;
  groups: {
    format: boolean;
    headings: boolean;
    blocks: boolean;
    insert: boolean;
  };
}

export interface EditorSettingsState {
  appearance: EditorAppearanceConfig;
  behavior: EditorBehaviorConfig;
  suggestions: EditorSuggestionsConfig;
  toolbar: EditorToolbarConfig;

  applyProjection: (payload: EditorBridgePayload) => void;
  updateAppearance: (updates: Partial<EditorAppearanceConfig>) => void;
  updateBehavior: (updates: Partial<EditorBehaviorConfig>) => void;
  updateSuggestions: (updates: Partial<EditorSuggestionsConfig>) => void;
  updateToolbar: (updates: Partial<Omit<EditorToolbarConfig, 'groups'>>) => void;
  updateToolbarGroup: (group: keyof EditorToolbarConfig['groups'], enabled: boolean) => void;
  reset: () => void;
}

export const defaultAppearanceConfig: EditorAppearanceConfig = {
  fontFamily: 'sans',
  fontSize: 15,
  lineHeight: 1.7,
  contentWidth: 72,
  limitContentWidth: true,
  layoutWidth: 'readable',
  showReadingProgress: true,
  showReadingMeta: true,
  showLineNumbers: false,
  highlightActiveLine: true,
  highlightSelectionMatches: true,
};

export const defaultBehaviorConfig: EditorBehaviorConfig = {
  defaultViewMode: 'reading',
  doubleClickToEdit: true,
  lineWrapping: true,
  indentUnit: 2,
  tabIndents: true,
  autoCloseBrackets: true,
  bracketMatching: true,
  indentOnInput: true,
  spellcheck: false,
  autoSaveDelay: 800,
};

export const defaultSuggestionsConfig: EditorSuggestionsConfig = {
  enabled: true,
  activateOnTyping: true,
  wikilinks: true,
  tags: true,
  properties: true,
  slashCommands: true,
};

export const defaultToolbarConfig: EditorToolbarConfig = {
  showToolbar: true,
  floatingToolbar: true,
  showProperties: true,
  showWordCount: true,
  groups: { format: true, headings: true, blocks: true, insert: true },
};

export const useEditorSettingsStore = create<EditorSettingsState>()(
  devtools(
    (set) => ({
      appearance: defaultAppearanceConfig,
      behavior: defaultBehaviorConfig,
      suggestions: defaultSuggestionsConfig,
      toolbar: defaultToolbarConfig,

      applyProjection: (payload) =>
        set(
          {
            appearance: payload.appearance,
            behavior: payload.behavior,
            suggestions: payload.suggestions,
            toolbar: payload.toolbar,
          },
          false,
          'applyProjection',
        ),

      updateAppearance: (updates) => {
        set(
          (s) => ({ appearance: { ...s.appearance, ...updates } }),
          false,
          'updateAppearance',
        );
        if (!unifiedConfigEngine.isProjecting) {
          unifiedConfigEngine.patchEditorFromEditorStore({ appearancePatch: updates });
        }
      },

      updateBehavior: (updates) => {
        set(
          (s) => ({ behavior: { ...s.behavior, ...updates } }),
          false,
          'updateBehavior',
        );
        if (!unifiedConfigEngine.isProjecting) {
          unifiedConfigEngine.patchEditorFromEditorStore({ behaviorPatch: updates });
        }
      },

      updateSuggestions: (updates) => {
        set(
          (s) => ({ suggestions: { ...s.suggestions, ...updates } }),
          false,
          'updateSuggestions',
        );
        if (!unifiedConfigEngine.isProjecting) {
          unifiedConfigEngine.patchEditorFromEditorStore({ suggestionsPatch: updates });
        }
      },

      updateToolbar: (updates) => {
        set(
          (s) => ({ toolbar: { ...s.toolbar, ...updates } }),
          false,
          'updateToolbar',
        );
        if (!unifiedConfigEngine.isProjecting) {
          unifiedConfigEngine.patchEditorFromEditorStore({ toolbarPatch: updates });
        }
      },

      updateToolbarGroup: (group, enabled) => {
        set(
          (s) => ({
            toolbar: { ...s.toolbar, groups: { ...s.toolbar.groups, [group]: enabled } },
          }),
          false,
          'updateToolbarGroup',
        );
        if (!unifiedConfigEngine.isProjecting) {
          unifiedConfigEngine.patchEditorFromEditorStore({
            toolbarGroupPatch: { group, enabled },
          });
        }
      },

      reset: () => {
        set(
          {
            appearance: defaultAppearanceConfig,
            behavior: defaultBehaviorConfig,
            suggestions: defaultSuggestionsConfig,
            toolbar: defaultToolbarConfig,
          },
          false,
          'resetEditorSettings',
        );
        if (!unifiedConfigEngine.isProjecting) {
          unifiedConfigEngine.patchEditorFromEditorStore({ resetAllEditor: true });
        }
      },
    }),
    { name: 'EditorSettingsStore' },
  ),
);

unifiedConfigEngine.registerEditorBridge((payload) => {
  useEditorSettingsStore.getState().applyProjection(payload);
});

export const FONT_FAMILY_CSS: Record<string, string> = {
  sans: 'var(--sidra-font-sans, inherit)',
  serif: 'var(--sidra-font-prose, Georgia, "Iowan Old Style", "Times New Roman", serif)',
  mono: 'var(--sidra-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)',
};
