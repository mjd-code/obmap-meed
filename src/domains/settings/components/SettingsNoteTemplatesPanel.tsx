/**
 * Vault Note Templates Manager (`.sidra/templates/*.md`, Wave 2B `v0.2.2`, `ADR-0028`).
 *
 * Allows users to inspect, select the default template for `.sidra/config.json` (`schema.default_template`),
 * edit or create `.sidra/templates/<id>.md` files with `{{title}}`, `{{date}}`, `{{mode}}`, `{{author}}`
 * placeholders, and test live interpolation preview.
 */

import { useMemo, useState } from "react";
import { Check, FileCode2, Plus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useVaultStore } from "@/global/stores";
import { useTranslation } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Input } from "@/global/ui/input";
import { Label } from "@/global/ui/label";
import { cn } from "@/global/utils";
import {
  getVaultNoteTemplateSync,
  interpolateNoteTemplate,
  listVaultNoteTemplatesSync,
  normalizeTemplateId,
  upsertVaultNoteTemplate,
} from "@/global/utils/noteTemplateBuilder";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { addNodeAction } from "@/domains/workspace/shared/api/workspaceActions";

export function SettingsNoteTemplatesPanel() {
  const { t } = useTranslation();
  const vaultId = useVaultStore((s) => s.currentVaultId);
  const config = useSidraConfigStore((s) => s.config);
  const patchSchema = useSidraConfigStore((s) => s.patchSchema);

  const [revision, setRevision] = useState(0);
  const templates = useMemo(() => {
    void revision;
    return listVaultNoteTemplatesSync(vaultId);
  }, [revision, vaultId]);

  const [selectedId, setSelectedId] = useState<string>(
    config.schema.default_template || "atomic-note",
  );
  const activeTpl = useMemo(() => {
    void revision;
    return getVaultNoteTemplateSync(selectedId, vaultId);
  }, [revision, selectedId, vaultId]);

  const [draftId, setDraftId] = useState(activeTpl.id);
  const [draftLabel, setDraftLabel] = useState(activeTpl.label);
  const [draftMarkdown, setDraftMarkdown] = useState(activeTpl.markdown);

  const handleSelectTemplate = (id: string) => {
    const tpl = getVaultNoteTemplateSync(id, vaultId);
    setSelectedId(tpl.id);
    setDraftId(tpl.id);
    setDraftLabel(tpl.label);
    setDraftMarkdown(tpl.markdown);
  };

  const handleSetAsDefault = (id: string) => {
    patchSchema({ default_template: id });
    toast.success(`Template default diatur ke ".sidra/templates/${id}.md".`);
  };

  const handleSaveTemplate = async () => {
    const cleanId = normalizeTemplateId(draftId);
    const saved = await upsertVaultNoteTemplate({
      vaultId,
      id: cleanId,
      label: draftLabel,
      mode: config.mode.primary_mode === "academy" ? "study" : config.mode.primary_mode,
      markdown: draftMarkdown,
    });
    setRevision((r) => r + 1);
    setSelectedId(saved.id);
    toast.success(`Template disimpan ke .sidra/${saved.relPath}`);
  };

  const handleCreateNoteFromTemplate = async () => {
    await addNodeAction("file", false, { templateId: activeTpl.id });
    toast.success(`Catatan baru dibuat dari template "${activeTpl.label}".`);
  };

  const previewText = useMemo(
    () =>
      interpolateNoteTemplate(draftMarkdown, {
        title: "Contoh Catatan Riset",
        mode: config.mode.primary_mode,
        author: config.access.owner_handle,
      }),
    [config.access.owner_handle, config.mode.primary_mode, draftMarkdown],
  );

  return (
    <div
      id="note-templates-manager"
      data-testid="note-templates-manager"
      className="rounded-xl border border-border/80 bg-card/60 p-3.5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileCode2 className="h-4 w-4 text-primary shrink-0" />
          <div>
            <p className="text-xs font-semibold text-foreground">
              Level 1 Note Templates (<code>.sidra/templates/*.md</code>)
            </p>
            <p className="sidra-text-2xs text-muted-foreground">
              Mendukung variabel <code>{"{{title}}"}</code>, <code>{"{{date}}"}</code>,{" "}
              <code>{"{{mode}}"}</code>, <code>{"{{author}}"}</code> &amp; slash command{" "}
              <code>/template</code>.
            </p>
          </div>
        </div>
        <Badge variant="outline" className="sidra-text-2xs font-mono">
          default: {config.schema.default_template}
        </Badge>
      </div>

      <div className="space-y-2">
        {[
          {
            id: "core",
            heading: t("templates.groupCore"),
            items: templates.filter((tpl) => tpl.category !== "epistemic"),
          },
          {
            id: "epistemic",
            heading: t("templates.groupEpistemic"),
            items: templates.filter((tpl) => tpl.category === "epistemic"),
          },
        ]
          .filter((group) => group.items.length > 0)
          .map((group) => (
            <div key={group.id} className="space-y-1">
              <p className="sidra-text-2xs font-medium text-muted-foreground">{group.heading}</p>
              <div className="flex flex-wrap gap-1.5">
                {group.items.map((tpl) => {
                  const isSelected = tpl.id === selectedId;
                  const isDefault = tpl.id === config.schema.default_template;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      data-template-chip={tpl.id}
                      onClick={() => handleSelectTemplate(tpl.id)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 sidra-text-2xs font-medium transition-colors",
                        isSelected
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border bg-background text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <span>{tpl.label}</span>
                      {isDefault && <Check className="h-3 w-3 text-success" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="sidra-text-2xs text-muted-foreground">ID Berkas (.sidra/templates/&lt;id&gt;.md)</Label>
          <Input
            value={draftId}
            onChange={(e) => setDraftId(e.target.value)}
            aria-label="Template file ID"
            className="h-7 font-mono text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="sidra-text-2xs text-muted-foreground">Label Template</Label>
          <Input
            value={draftLabel}
            onChange={(e) => setDraftLabel(e.target.value)}
            aria-label="Template label"
            className="h-7 text-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <Label className="sidra-text-2xs text-muted-foreground">
            Isi Markdown Template (YAML + Heading + Body)
          </Label>
          <textarea
            value={draftMarkdown}
            onChange={(e) => setDraftMarkdown(e.target.value)}
            aria-label="Template markdown source"
            rows={6}
            className="w-full rounded-lg border border-border bg-background p-2 font-mono sidra-text-2xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
        <div className="space-y-1">
          <Label className="sidra-text-2xs text-muted-foreground flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-primary" /> Pratinjau Interpolasi Variabel
          </Label>
          <pre
            data-testid="note-template-interpolated-preview"
            className="h-[132px] overflow-y-auto rounded-lg border border-border/70 bg-muted/30 p-2 font-mono sidra-text-2xs text-foreground whitespace-pre-wrap"
          >
            {previewText}
          </pre>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-testid="save-note-template-btn"
            className="h-7 px-2.5 sidra-text-2xs"
            onClick={() => void handleSaveTemplate()}
          >
            Simpan Template (.md)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-testid="set-default-template-btn"
            className="h-7 px-2.5 sidra-text-2xs"
            onClick={() => handleSetAsDefault(normalizeTemplateId(draftId))}
          >
            Jadikan Default Vault
          </Button>
        </div>
        <Button
          type="button"
          size="sm"
          data-testid="create-note-from-template-btn"
          className="h-7 px-2.5 sidra-text-2xs gap-1"
          onClick={() => void handleCreateNoteFromTemplate()}
        >
          <Plus className="h-3 w-3" /> Buat Catatan dari Template Ini
        </Button>
      </div>
    </div>
  );
}
