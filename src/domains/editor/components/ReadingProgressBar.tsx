import React from "react";

interface ReadingProgressBarProps {
  progress: number;
  visible: boolean;
}

/**
 * 2px GPU-accelerated reading progress hairline mounted just beneath the sticky
 * workbench header in Reading Mode when the document overflows the viewport.
 */
export const ReadingProgressBar: React.FC<ReadingProgressBarProps> = ({
  progress,
  visible,
}) => {
  if (!visible) return null;

  const clamped = Math.min(1, Math.max(0, progress));

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      data-testid="reading-progress-bar"
      className="h-[2px] w-full bg-border/30 shrink-0 overflow-hidden pointer-events-none"
    >
      <div
        className="h-full w-full origin-left bg-primary/85 transition-transform duration-100 ease-out motion-reduce:transition-none"
        style={{ transform: `scaleX(${clamped})` }}
      />
    </div>
  );
};
