/**
 * Protocol & Declarative Native UI contracts for `@sidra/sdk` Tier 1 Sandboxed Plugins (ADR-0022).
 */

import { z } from 'zod';

export const MAX_DECLARATIVE_UI_DEPTH = 12;

export type DeclarativeUiNode =
  | { kind: 'stack'; direction?: 'vertical' | 'horizontal'; gap?: 'sm' | 'md'; children: DeclarativeUiNode[] }
  | { kind: 'card'; title?: string; subtitle?: string; children: DeclarativeUiNode[] }
  | { kind: 'text'; content: string; tone?: 'default' | 'muted' | 'primary' | 'danger' }
  | { kind: 'badge'; label: string; variant?: 'default' | 'success' | 'warning' | 'info' }
  | { kind: 'button'; actionId: string; label: string; variant?: 'default' | 'outline' | 'secondary' }
  | { kind: 'input'; actionId: string; label?: string; placeholder?: string; value?: string }
  | { kind: 'stat'; label: string; value: string }
  | { kind: 'divider' };

export const declarativeUiNodeSchema: z.ZodType<DeclarativeUiNode> = z.lazy(() =>
  z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('stack'),
      direction: z.enum(['vertical', 'horizontal']).optional(),
      gap: z.enum(['sm', 'md']).optional(),
      children: z.array(declarativeUiNodeSchema),
    }),
    z.object({
      kind: z.literal('card'),
      title: z.string().optional(),
      subtitle: z.string().optional(),
      children: z.array(declarativeUiNodeSchema),
    }),
    z.object({
      kind: z.literal('text'),
      content: z.string(),
      tone: z.enum(['default', 'muted', 'primary', 'danger']).optional(),
    }),
    z.object({
      kind: z.literal('badge'),
      label: z.string(),
      variant: z.enum(['default', 'success', 'warning', 'info']).optional(),
    }),
    z.object({
      kind: z.literal('button'),
      actionId: z.string().min(1),
      label: z.string(),
      variant: z.enum(['default', 'outline', 'secondary']).optional(),
    }),
    z.object({
      kind: z.literal('input'),
      actionId: z.string().min(1),
      label: z.string().optional(),
      placeholder: z.string().optional(),
      value: z.string().optional(),
    }),
    z.object({
      kind: z.literal('stat'),
      label: z.string(),
      value: z.string(),
    }),
    z.object({
      kind: z.literal('divider'),
    }),
  ]) as z.ZodType<DeclarativeUiNode>,
);

function measureUiDepth(node: DeclarativeUiNode, depth = 1): number {
  if (node.kind === 'stack' || node.kind === 'card') {
    let max = depth;
    for (const child of node.children) {
      const childDepth = measureUiDepth(child, depth + 1);
      if (childDepth > max) max = childDepth;
    }
    return max;
  }
  return depth;
}

export function validateDeclarativeUiTree(
  input: unknown,
  maxDepth = MAX_DECLARATIVE_UI_DEPTH,
): { valid: true; tree: DeclarativeUiNode } | { valid: false; error: string } {
  const parsed = declarativeUiNodeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      valid: false,
      error: parsed.error.issues.map((i) => `${i.path.join('.') || 'root'}: ${i.message}`).join('; '),
    };
  }
  const depth = measureUiDepth(parsed.data);
  if (depth > maxDepth) {
    return {
      valid: false,
      error: `Declarative UI depth ${depth} exceeds safety limit of ${maxDepth}.`,
    };
  }
  return { valid: true, tree: parsed.data };
}

export interface SandboxRpcRequest {
  type: 'rpc:request';
  id: string;
  method: string;
  params?: unknown[];
}

export interface SandboxRpcResponse {
  type: 'rpc:response';
  id: string;
  ok: boolean;
  result?: unknown;
  error?: string;
}

export interface SandboxUiTreeUpdate {
  type: 'ui:render';
  surfaceId: string;
  tree: DeclarativeUiNode;
}

export interface SandboxUiActionMessage {
  type: 'ui:action';
  surfaceId: string;
  actionId: string;
  payload?: unknown;
}

export interface SandboxRpcEvent {
  type: 'rpc:event';
  event: string;
  payload?: unknown;
}

export type SandboxProtocolMessage =
  | SandboxRpcRequest
  | SandboxRpcResponse
  | SandboxUiTreeUpdate
  | SandboxUiActionMessage
  | SandboxRpcEvent;

export interface SandboxRpcTransport {
  postMessage(message: SandboxProtocolMessage): void;
  onMessage(listener: (message: SandboxProtocolMessage) => void): () => void;
  terminate(): void;
}
