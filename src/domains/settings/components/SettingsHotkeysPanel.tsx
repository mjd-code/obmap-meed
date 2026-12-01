/**
 * Custom Hotkeys Engine Settings Panel (`#custom-hotkeys`, <= 200 lines).
 * Displays registered `@sidra/sdk` commands, inline shortcut editor, conflict detector, and `.sidra/config.json` reset.
 */

import { useState } from 'react';
import { AlertTriangle, Check, Keyboard, RotateCcw, Search } from 'lucide-react';
import { hotkeysEngine, useExtensionHostSnapshot, useHotkeysVersion } from '@sidra/sdk';
import { useUserPreferencesStore } from '@/domains/settings/shared/stores/useUserPreferencesStore';
import { SettingsSectionCard } from '@/domains/settings/components/SettingsSectionCard';
import { Badge } from '@/global/ui/badge';
import { Button } from '@/global/ui/button';
import { Input } from '@/global/ui/input';

export function SettingsHotkeysPanel() {
  useHotkeysVersion();
  useExtensionHostSnapshot();
  useUserPreferencesStore((s) => s.preferences.hotkeys);

  const [query, setQuery] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const bindings = hotkeysEngine.listBindings();
  const conflicts = hotkeysEngine.detectConflicts();
  const q = query.trim().toLowerCase();
  const filtered = q
    ? bindings.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.id.toLowerCase().includes(q) ||
          b.effectiveHotkey.toLowerCase().includes(q),
      )
    : bindings;

  const handleSave = (id: string, fallbackValue: string) => {
    const nextValue = drafts[id] ?? fallbackValue;
    hotkeysEngine.setHotkey(id, nextValue);
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleResetOne = (id: string) => {
    hotkeysEngine.resetHotkey(id);
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  return (
    <SettingsSectionCard
      id="custom-hotkeys"
      icon={Keyboard}
      title="Custom Hotkeys Engine"
      description="Atur pintasan keyboard pribadi per perintah (Scope A · `UserPreferencesStore.hotkeys`) dengan deteksi konflik."
      actions={
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-testid="hotkeys-reset-all"
          onClick={() => {
            setDrafts({});
            hotkeysEngine.resetAllHotkeys();
          }}
          className="h-7 gap-1 text-xs"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset All Hotkeys
        </Button>
      }
    >

      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        <Input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="hotkey-search-input"
          placeholder="Cari perintah atau kombinasi tombol (mis. Mod-Shift-W)..."
          className="h-8 pl-8 sidra-text-xs"
        />
      </div>

      <div className="space-y-2">
        {filtered.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-3 sidra-text-xs text-muted-foreground">
            Tidak ada perintah yang cocok dengan pencarian.
          </p>
        ) : (
          filtered.map((binding) => {
            const hasConflict =
              Boolean(binding.effectiveHotkey) &&
              (conflicts[binding.effectiveHotkey]?.length ?? 0) > 1;
            const inputValue = drafts[binding.id] ?? binding.effectiveHotkey;
            return (
              <div
                key={binding.id}
                data-hotkey-row={binding.id}
                className="rounded-lg border border-border/80 bg-background/60 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="sidra-text-xs font-semibold truncate">{binding.title}</span>
                    {binding.isCustomized && (
                      <Badge variant="info" className="sidra-text-2xs">Custom</Badge>
                    )}
                    {hasConflict && (
                      <Badge variant="destructive" data-testid="hotkey-conflict-badge" className="sidra-text-2xs gap-1">
                        <AlertTriangle className="h-3 w-3" />
                        Conflict ({binding.effectiveHotkey})
                      </Badge>
                    )}
                  </div>
                  <p className="sidra-text-2xs font-mono text-muted-foreground truncate">{binding.id}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Input
                    type="text"
                    value={inputValue}
                    placeholder="None (e.g. Mod-Shift-K)"
                    data-hotkey-input={binding.id}
                    aria-label={`Hotkey for ${binding.title}`}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [binding.id]: e.target.value }))}
                    className="h-7 w-40 font-mono sidra-text-2xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    data-hotkey-save={binding.id}
                    aria-label={`Save hotkey for ${binding.title}`}
                    onClick={() => handleSave(binding.id, binding.effectiveHotkey)}
                    className="h-7 px-2 sidra-text-2xs gap-1"
                  >
                    <Check className="h-3 w-3" />
                    Save
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    data-hotkey-reset={binding.id}
                    aria-label={`Reset hotkey for ${binding.title}`}
                    onClick={() => handleResetOne(binding.id)}
                    className="h-7 px-2 sidra-text-2xs"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </SettingsSectionCard>
  );
}
