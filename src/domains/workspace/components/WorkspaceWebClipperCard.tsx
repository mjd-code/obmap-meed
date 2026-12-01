import { useState } from 'react';
import { BookOpen, Globe, Plus } from 'lucide-react';
import { translate, useTranslation } from '@/global/i18n';
import { toast } from 'sonner';
import { Button } from '@/global/ui/button';
import { Input } from '@/global/ui/input';
import { Textarea } from '@/global/ui/textarea';
import {
  clipWebArticle,
  importWikipediaArticle,
} from '@/domains/vault/shared/api/WebAndWikipediaImporter';
import type { ImportExportNode } from '@/domains/workspace/shared/hooks/useWorkspaceImportExportController';

export interface WorkspaceWebClipperCardProps {
  onClippedNode: (node: ImportExportNode) => void;
}

export function WorkspaceWebClipperCard({
  onClippedNode,
}: WorkspaceWebClipperCardProps) {
  const { t, locale } = useTranslation();
  const [sourceKind, setSourceKind] = useState<'web' | 'wikipedia'>('web');
  const [urlOrTitle, setUrlOrTitle] = useState('');
  const [titleOverride, setTitleOverride] = useState('');
  const [rawBody, setRawBody] = useState('');
  const [wikiLang, setWikiLang] = useState<'en' | 'id'>('en');
  const [isBusy, setIsBusy] = useState(false);

  const handleImport = async () => {
    if (!urlOrTitle.trim() || isBusy) return;
    setIsBusy(true);
    try {
      const node =
        sourceKind === 'wikipedia'
          ? await importWikipediaArticle({ titleOrUrl: urlOrTitle, lang: wikiLang })
          : await clipWebArticle({
              url: urlOrTitle,
              title: titleOverride || undefined,
              rawText: rawBody || undefined,
            });
      onClippedNode(node);
      toast.success(translate('importer.web.success', locale, { name: node.name }));
      setUrlOrTitle('');
      setTitleOverride('');
      setRawBody('');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to clip source.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className="rounded-lg border border-border bg-muted/20 p-3 space-y-2.5"
      data-testid="workspace-web-clipper-card"
    >
      <div className="space-y-0.5">
        <p className="text-xs font-semibold text-foreground">{t('importer.web.title')}</p>
        <p className="text-[11px] text-muted-foreground">{t('importer.web.subtitle')}</p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Button
          type="button"
          size="sm"
          variant={sourceKind === 'web' ? 'default' : 'outline'}
          data-testid="clipper-mode-web"
          onClick={() => setSourceKind('web')}
          className="h-7 text-xs gap-1"
        >
          <Globe className="w-3.5 h-3.5" />
          {t('importer.web.modeWeb')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={sourceKind === 'wikipedia' ? 'default' : 'outline'}
          data-testid="clipper-mode-wiki"
          onClick={() => setSourceKind('wikipedia')}
          className="h-7 text-xs gap-1"
        >
          <BookOpen className="w-3.5 h-3.5" />
          {t('importer.web.modeWiki')}
        </Button>
      </div>

      <div className="space-y-2">
        <div className="flex gap-2">
          <Input
            type="text"
            value={urlOrTitle}
            data-testid="clipper-query-input"
            onChange={(e) => setUrlOrTitle(e.target.value)}
            placeholder={
              sourceKind === 'wikipedia'
                ? t('importer.wikipedia.queryPlaceholder')
                : t('importer.web.urlPlaceholder')
            }
            className="h-8 text-xs flex-1"
          />
          {sourceKind === 'wikipedia' && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setWikiLang((l) => (l === 'en' ? 'id' : 'en'))}
              className="h-8 text-xs uppercase w-12 shrink-0"
            >
              {wikiLang}
            </Button>
          )}
        </div>

        {sourceKind === 'web' && (
          <>
            <Input
              type="text"
              value={titleOverride}
              onChange={(e) => setTitleOverride(e.target.value)}
              placeholder={t('importer.web.titlePlaceholder')}
              className="h-8 text-xs"
            />
            <Textarea
              value={rawBody}
              data-testid="clipper-body-input"
              onChange={(e) => setRawBody(e.target.value)}
              placeholder={t('importer.web.bodyPlaceholder')}
              rows={2}
              className="text-xs resize-none"
            />
          </>
        )}

        <Button
          type="button"
          size="sm"
          disabled={!urlOrTitle.trim() || isBusy}
          data-testid="clipper-submit-btn"
          onClick={() => void handleImport()}
          className="h-8 text-xs w-full gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          {isBusy
            ? t('importer.web.importingBtn')
            : sourceKind === 'wikipedia'
              ? t('importer.wikipedia.importBtn')
              : t('importer.web.importBtn')}
        </Button>
      </div>
    </div>
  );
}
