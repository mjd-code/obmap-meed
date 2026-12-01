import React, { useEffect, useRef, useState } from "react";
import type { AnimationItem } from "lottie-web";
import { SidraBrandMark } from "@/global/components/SidraBrandMark";
import { useSidraLoaderStyle } from "@/global/hooks/useSidraLoaderStyle";
import { cn } from "@/global/utils/cn";
import {
  computeSidraLoaderVisualState,
  loadSidraLoaderData,
  loadSidraLottieRuntime,
  type SidraLoaderStyle,
} from "@/global/utils/sidraLottieRuntime";

export interface SidraLoaderProps {
  mode?: SidraLoaderStyle;
  progress?: number;
  size?: number;
  label?: string;
  showPercent?: boolean;
  className?: string;
  "aria-label"?: string;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  if (document.documentElement.classList.contains("reduce-motion")) return true;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

/**
 * Unified Sidra botanical loader.
 * - `lottie` (default): center-out organic growth & fade-to-clarity bloom powered by lazy `lottie_light`.
 * - `progression`: classic geometric progress indicator / ring spinner for users preferring minimal progression bars.
 */
export const SidraLoader: React.FC<SidraLoaderProps> = ({
  mode,
  progress,
  size = 88,
  label,
  showPercent = false,
  className,
  "aria-label": ariaLabel,
}) => {
  const activeMode = useSidraLoaderStyle(mode);
  const isDeterminate = typeof progress === "number" && Number.isFinite(progress);
  const clampedProgress = isDeterminate ? Math.max(0, Math.min(100, progress)) : undefined;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const animRef = useRef<AnimationItem | null>(null);
  const targetFrameRef = useRef<number>(
    isDeterminate ? computeSidraLoaderVisualState(clampedProgress).targetFrame : 0,
  );
  const renderedFrameRef = useRef<number>(targetFrameRef.current);

  const [lottieReady, setLottieReady] = useState(false);
  const [lottieFailed, setLottieFailed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(prefersReducedMotion);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReducedMotion(prefersReducedMotion());
    mq?.addEventListener("change", syncMotion);
    const observer = new MutationObserver(syncMotion);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      mq?.removeEventListener("change", syncMotion);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (isDeterminate) {
      targetFrameRef.current = computeSidraLoaderVisualState(clampedProgress).targetFrame;
    }
  }, [isDeterminate, clampedProgress]);

  useEffect(() => {
    if (activeMode !== "lottie" || reducedMotion) {
      setLottieReady(false);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let rafId = 0;

    Promise.all([loadSidraLottieRuntime(), loadSidraLoaderData()])
      .then(([lottie, animationData]) => {
        if (cancelled || !containerRef.current) return;
        const anim = lottie.loadAnimation({
          container: containerRef.current,
          renderer: "svg",
          loop: !isDeterminate,
          autoplay: !isDeterminate,
          animationData,
        });
        animRef.current = anim;

        const handleReady = () => {
          if (cancelled) return;
          setLottieReady(true);
          if (isDeterminate) {
            renderedFrameRef.current = targetFrameRef.current;
            anim.goToAndStop(renderedFrameRef.current, true);
          }
        };

        anim.addEventListener("DOMLoaded", handleReady);

        if (isDeterminate) {
          const tick = () => {
            if (cancelled || !animRef.current) return;
            const diff = targetFrameRef.current - renderedFrameRef.current;
            if (Math.abs(diff) > 0.12) {
              renderedFrameRef.current += diff * 0.22;
              animRef.current.goToAndStop(renderedFrameRef.current, true);
            } else if (renderedFrameRef.current !== targetFrameRef.current) {
              renderedFrameRef.current = targetFrameRef.current;
              animRef.current.goToAndStop(renderedFrameRef.current, true);
            }
            rafId = window.requestAnimationFrame(tick);
          };
          rafId = window.requestAnimationFrame(tick);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLottieFailed(true);
        }
      });

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      setLottieReady(false);
      animRef.current?.destroy();
      animRef.current = null;
    };
  }, [activeMode, isDeterminate, reducedMotion]);

  if (activeMode === "progression") {
    const badgeMarkSize = Math.max(20, Math.round(size * 0.42));
    return (
      <div
        role="status"
        aria-label={ariaLabel || label || "Loading"}
        className={cn("inline-flex flex-col items-center justify-center gap-3", className)}
      >
        {isDeterminate ? (
          <div className="flex flex-col items-center gap-2 w-48 sm:w-56">
            <div className="flex items-center justify-between w-full text-xs text-muted-foreground font-mono">
              <span className="inline-flex items-center gap-1.5 text-foreground font-medium">
                <SidraBrandMark size={16} />
                <span>Sidra</span>
              </span>
              {showPercent && <span className="tabular-nums">{Math.round(clampedProgress!)}%</span>}
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-secondary border border-border/60 p-0.5">
              <div
                className="h-full rounded-full bg-primary transition-all duration-150 ease-out motion-reduce:transition-none"
                style={{ width: `${clampedProgress}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
            <div
              className="absolute inset-0 rounded-full border-2 border-primary/20 border-t-primary animate-spin motion-reduce:animate-none"
            />
            <SidraBrandMark size={badgeMarkSize} />
          </div>
        )}
        {label && <p className="text-xs text-muted-foreground text-center">{label}</p>}
      </div>
    );
  }

  const visual = isDeterminate
    ? computeSidraLoaderVisualState(clampedProgress)
    : { opacity: 1, scale: 1, blurPx: 0 };

  const emblemStyle: React.CSSProperties = isDeterminate
    ? {
        width: size,
        height: size,
        opacity: visual.opacity,
        transform: `scale(${visual.scale})`,
        filter: visual.blurPx > 0.08 ? `blur(${visual.blurPx}px)` : undefined,
        transition: "opacity 140ms ease-out, transform 180ms ease-out, filter 180ms ease-out",
      }
    : {
        width: size,
        height: size,
      };

  const showStaticFallback = !lottieReady || lottieFailed || reducedMotion;

  return (
    <div
      role="status"
      aria-label={ariaLabel || label || "Loading"}
      className={cn("inline-flex flex-col items-center justify-center gap-2.5 select-none", className)}
    >
      <div
        className={cn(
          "relative flex items-center justify-center rounded-full",
          activeMode === "lottie" &&
            "dark:bg-[radial-gradient(circle,rgba(244,239,230,0.12)_0%,rgba(118,200,147,0.07)_50%,transparent_72%)]",
        )}
        style={emblemStyle}
      >
        {showStaticFallback && (
          <SidraBrandMark
            size={size}
            className={cn(
              "transition-opacity duration-200",
              lottieReady ? "opacity-0" : "opacity-100",
            )}
          />
        )}
        <div
          ref={containerRef}
          aria-hidden="true"
          className={cn(
            "absolute inset-0 transition-opacity duration-200",
            lottieReady && !reducedMotion && !lottieFailed ? "opacity-100" : "opacity-0 pointer-events-none",
          )}
        />
      </div>
      {(label || (isDeterminate && showPercent)) && (
        <div className="flex flex-col items-center gap-0.5 text-center">
          {isDeterminate && showPercent && (
            <span className="text-xs font-mono font-semibold tabular-nums text-primary">
              {Math.round(clampedProgress!)}%
            </span>
          )}
          {label && <p className="text-xs text-muted-foreground">{label}</p>}
        </div>
      )}
    </div>
  );
};
