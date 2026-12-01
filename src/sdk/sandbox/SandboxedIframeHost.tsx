/**
 * CSP `<iframe sandbox="allow-scripts">` Host with `--sidra-*` Live Theme Bridge (`@sidra/sdk`, ADR-0022 AC-9).
 * Strictly omits `allow-same-origin` and `allow-top-navigation`, verifying `event.source === contentWindow`.
 */

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { resolveEffectivePalette } from '@/domains/settings/shared/api/ThemeStudioService';
import { useSidraConfigStore } from '@/domains/settings/shared/stores/useSidraConfigStore';
import { buildSandboxedIframeSrcDoc } from './sandboxIframeUtils';

export interface SandboxedIframeHostProps {
  title: string;
  bodyHtml: string;
  onAction?: (actionId: string, payload?: unknown) => void;
  className?: string;
}

export function SandboxedIframeHost({
  title,
  bodyHtml,
  onAction,
  className,
}: SandboxedIframeHostProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const config = useSidraConfigStore((s) => s.config);
  const palette = useMemo(() => resolveEffectivePalette(config), [config]);
  const srcDoc = useMemo(() => buildSandboxedIframeSrcDoc(bodyHtml), [bodyHtml]);

  const pushThemeTokens = useCallback(() => {
    const targetWindow = iframeRef.current?.contentWindow;
    if (!targetWindow) return;
    targetWindow.postMessage(
      {
        type: 'sidra:theme-tokens',
        themeId: config.appearance.theme,
        mode: config.appearance.mode,
        tokens: palette,
      },
      '*',
    );
  }, [config.appearance.mode, config.appearance.theme, palette]);

  useEffect(() => {
    pushThemeTokens();
  }, [pushThemeTokens]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleMessage = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const data = event.data as { type?: string; actionId?: string; payload?: unknown } | null;
      if (data?.type === 'sidra:iframe-action' && data.actionId) {
        onAction?.(data.actionId, data.payload);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onAction]);

  return (
    <iframe
      ref={iframeRef}
      title={title}
      sandbox="allow-scripts"
      srcDoc={srcDoc}
      onLoad={pushThemeTokens}
      data-testid="sandboxed-plugin-iframe"
      className={className ?? 'w-full h-14 rounded-md border border-border/70 bg-background'}
    />
  );
}
