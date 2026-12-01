import React, { useState } from "react";
import { Check, Copy, Terminal } from "lucide-react";
import { useTranslation } from "@/global/i18n";
import { cn } from "@/global/utils";

interface MarkdownCodeBlockProps {
  language?: string;
  rawText: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Single-container Markdown code block with language header, 1-click copy,
 * and smooth horizontal overflow without double-boxed background padding.
 */
export const MarkdownCodeBlock: React.FC<MarkdownCodeBlockProps> = ({
  language,
  rawText,
  children,
  className,
}) => {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(rawText).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      data-testid="markdown-code-block"
      className={cn(
        "sidra-code-block not-prose my-4 rounded-xl border border-border/65 bg-muted/30 overflow-hidden",
        className,
      )}
    >
      <div className="flex items-center justify-between px-3 py-1.5 bg-muted/45 border-b border-border/45">
        <span className="inline-flex items-center gap-1.5 font-mono sidra-text-2xs uppercase tracking-wider text-muted-foreground">
          <Terminal className="w-3 h-3 opacity-75" />
          <span>{language || t("editor.codeLanguageFallback")}</span>
        </span>
        <button
          type="button"
          onClick={handleCopy}
          data-testid="code-block-copy-btn"
          aria-label={copied ? t("editor.codeCopied") : t("editor.codeCopy")}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 sidra-text-2xs font-medium text-muted-foreground hover:text-foreground hover:bg-background/70 transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-success" />
              <span className="text-success">{t("editor.codeCopied")}</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>{t("editor.codeCopy")}</span>
            </>
          )}
        </button>
      </div>
      <pre className="m-0 p-3.5 overflow-x-auto overscroll-x-contain text-xs sm:text-sm leading-relaxed font-mono text-foreground bg-transparent">
        {children}
      </pre>
    </div>
  );
};
