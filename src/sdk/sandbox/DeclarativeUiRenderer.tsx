/**
 * Declarative Native UI Schema Renderer for Tier 1 Sandboxed Plugins (`@sidra/sdk`, ADR-0022).
 * Inherits `--sidra-*` semantic theme tokens automatically without arbitrary DOM injection.
 */

import { cn } from '@/global/utils';
import { Badge } from '@/global/ui/badge';
import { Button } from '@/global/ui/button';
import { Input } from '@/global/ui/input';
import { validateDeclarativeUiTree, type DeclarativeUiNode } from './sandbox.types';

export interface DeclarativeUiRendererProps {
  tree: unknown;
  validationError?: string | null;
  onAction: (actionId: string, payload?: unknown) => void;
}

const TONE_CLASSES: Record<'default' | 'muted' | 'primary' | 'danger', string> = {
  default: 'text-foreground',
  muted: 'text-muted-foreground',
  primary: 'text-primary font-medium',
  danger: 'text-danger font-medium',
};

function renderUiNode(
  node: DeclarativeUiNode,
  key: string,
  onAction: (actionId: string, payload?: unknown) => void,
) {
  switch (node.kind) {
    case 'stack':
      return (
        <div
          key={key}
          className={cn(
            'flex',
            node.direction === 'horizontal' ? 'flex-row flex-wrap items-center' : 'flex-col',
            node.gap === 'md' ? 'gap-3' : 'gap-2',
          )}
        >
          {node.children.map((child, idx) => renderUiNode(child, `${key}-${idx}`, onAction))}
        </div>
      );

    case 'card':
      return (
        <div key={key} className="rounded-lg border border-border bg-background/70 p-3 space-y-2">
          {(node.title || node.subtitle) && (
            <div>
              {node.title && <p className="sidra-text-xs font-semibold text-foreground">{node.title}</p>}
              {node.subtitle && <p className="sidra-text-2xs text-muted-foreground">{node.subtitle}</p>}
            </div>
          )}
          <div className="space-y-2">
            {node.children.map((child, idx) => renderUiNode(child, `${key}-c${idx}`, onAction))}
          </div>
        </div>
      );

    case 'text':
      return (
        <p key={key} className={cn('sidra-text-xs', TONE_CLASSES[node.tone ?? 'default'])}>
          {node.content}
        </p>
      );

    case 'badge':
      return (
        <Badge key={key} variant={node.variant ?? 'default'} className="sidra-text-2xs">
          {node.label}
        </Badge>
      );

    case 'button':
      return (
        <Button
          key={key}
          type="button"
          size="sm"
          variant={node.variant ?? 'outline'}
          data-declarative-action={node.actionId}
          onClick={() => onAction(node.actionId)}
          className="h-7 px-2.5 sidra-text-xs"
        >
          {node.label}
        </Button>
      );

    case 'input':
      return (
        <label key={key} className="block space-y-1">
          {node.label && <span className="sidra-text-2xs text-muted-foreground">{node.label}</span>}
          <Input
            type="text"
            value={node.value ?? ''}
            placeholder={node.placeholder}
            data-declarative-input={node.actionId}
            onChange={(e) => onAction(node.actionId, e.target.value)}
            className="h-7 sidra-text-xs"
          />
        </label>
      );

    case 'stat':
      return (
        <div key={key} className="rounded border border-border/80 bg-muted/30 px-2.5 py-1.5">
          <p className="sidra-text-2xs text-muted-foreground">{node.label}</p>
          <p className="sidra-text-sm font-semibold font-mono text-foreground">{node.value}</p>
        </div>
      );

    case 'divider':
      return <hr key={key} className="border-border/70" />;
  }
}

export function DeclarativeUiRenderer({
  tree,
  validationError,
  onAction,
}: DeclarativeUiRendererProps) {
  if (validationError) {
    return (
      <div
        role="alert"
        data-testid="declarative-ui-invalid"
        className="rounded-md border border-danger/40 bg-danger/10 p-3 sidra-text-xs text-danger"
      >
        Declarative UI rejected: {validationError}
      </div>
    );
  }

  if (!tree) {
    return (
      <div className="p-2 sidra-text-2xs text-muted-foreground">
        Waiting for sandbox worker render...
      </div>
    );
  }

  const check = validateDeclarativeUiTree(tree);
  if (check.valid === false) {
    return (
      <div
        role="alert"
        data-testid="declarative-ui-invalid"
        className="rounded-md border border-danger/40 bg-danger/10 p-3 sidra-text-xs text-danger"
      >
        Declarative UI schema violation: {check.error}
      </div>
    );
  }

  return (
    <div data-testid="declarative-ui-root" className="space-y-2">
      {renderUiNode(check.tree, 'root', onAction)}
    </div>
  );
}
