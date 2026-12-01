/**
 * CSP and HTML template builder utilities for Tier 1 Sandboxed Iframe Host (`@sidra/sdk`, ADR-0022).
 */

export const SANDBOX_IFRAME_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:;";

export function buildSandboxedIframeSrcDoc(bodyHtml: string): string {
  return [
    '<!DOCTYPE html>',
    '<html>',
    '<head>',
    '<meta charset="utf-8" />',
    `<meta http-equiv="Content-Security-Policy" content="${SANDBOX_IFRAME_CSP}" />`,
    '<style>',
    'html, body { margin: 0; padding: 6px 10px; font-family: system-ui, sans-serif; font-size: 12px;',
    'background: hsl(var(--sidra-bg, 154 21% 7%)); color: hsl(var(--sidra-fg, 140 20% 94%)); }',
    '.sidra-card { border: 1px solid hsl(var(--sidra-primary, 141 44% 62%) / 0.35); border-radius: 6px; padding: 6px 10px; }',
    '</style>',
    '<script>',
    'window.addEventListener("message", function (ev) {',
    '  if (!ev.data || ev.data.type !== "sidra:theme-tokens") return;',
    '  var root = document.documentElement;',
    '  root.setAttribute("data-theme", ev.data.themeId || "");',
    '  var t = ev.data.tokens || {};',
    '  if (t.background) root.style.setProperty("--sidra-bg", t.background);',
    '  if (t.foreground) root.style.setProperty("--sidra-fg", t.foreground);',
    '  if (t.primary) root.style.setProperty("--sidra-primary", t.primary);',
    '});',
    '</script>',
    '</head>',
    '<body>',
    bodyHtml,
    '</body>',
    '</html>',
  ].join('\n');
}
