import type { AnimationItem, LottiePlayer } from "lottie-web";

export type SidraLoaderStyle = "lottie" | "progression";

export const SIDRA_LOADER_STYLE_STORAGE_KEY = "sidra:loader-style";
export const SIDRA_LOTTIE_JSON_PATH = "/animations/sidra-loader.json";
export const SIDRA_LOTTIE_TOTAL_FRAMES = 144;
export const SIDRA_LOTTIE_BLOOM_FRAME = 108;
const LOADER_STYLE_EVENT = "sidra:loader-style-change";

let runtimePromise: Promise<LottiePlayer> | null = null;
let cachedAnimationData: Record<string, unknown> | null = null;
let animationDataPromise: Promise<Record<string, unknown>> | null = null;

/** Reads persisted loader style synchronously for zero-flash startup paint. */
export function getStoredLoaderStyle(): SidraLoaderStyle {
  if (typeof window === "undefined") return "lottie";
  try {
    return window.localStorage.getItem(SIDRA_LOADER_STYLE_STORAGE_KEY) === "progression"
      ? "progression"
      : "lottie";
  } catch {
    return "lottie";
  }
}

/** Persists loader style and notifies active SidraLoader instances across domains. */
export function setStoredLoaderStyle(style: SidraLoaderStyle): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SIDRA_LOADER_STYLE_STORAGE_KEY, style);
    window.dispatchEvent(new CustomEvent<SidraLoaderStyle>(LOADER_STYLE_EVENT, { detail: style }));
  } catch {
    // Ignore storage failures in restricted browsing contexts.
  }
}

/** Subscribes to live loader style changes from Settings or hydration bridge. */
export function subscribeLoaderStyle(onChange: (style: SidraLoaderStyle) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handleCustom = (event: Event) => {
    const custom = event as CustomEvent<SidraLoaderStyle>;
    if (custom.detail === "lottie" || custom.detail === "progression") {
      onChange(custom.detail);
    } else {
      onChange(getStoredLoaderStyle());
    }
  };
  const handleStorage = (event: StorageEvent) => {
    if (event.key === SIDRA_LOADER_STYLE_STORAGE_KEY) {
      onChange(getStoredLoaderStyle());
    }
  };
  window.addEventListener(LOADER_STYLE_EVENT, handleCustom);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(LOADER_STYLE_EVENT, handleCustom);
    window.removeEventListener("storage", handleStorage);
  };
}

/** Lazily loads `lottie_light` (no `eval()` expressions, ~45 KB gzipped) on demand. */
export async function loadSidraLottieRuntime(): Promise<LottiePlayer> {
  if (!runtimePromise) {
    runtimePromise = import("lottie-web/build/player/lottie_light")
      .then((mod) => {
        const candidate = (mod as unknown as { default?: LottiePlayer }).default ?? (mod as unknown as LottiePlayer);
        return candidate;
      })
      .catch((err) => {
        runtimePromise = null;
        throw err;
      });
  }
  return runtimePromise;
}

/** Fetches and caches `/animations/sidra-loader.json` across loader mounts. */
export async function loadSidraLoaderData(): Promise<Record<string, unknown>> {
  if (cachedAnimationData) return cachedAnimationData;
  if (!animationDataPromise) {
    animationDataPromise = fetch(SIDRA_LOTTIE_JSON_PATH)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load Lottie asset (${res.status})`);
        }
        return res.json() as Promise<Record<string, unknown>>;
      })
      .then((json) => {
        cachedAnimationData = json;
        return json;
      })
      .catch((err) => {
        animationDataPromise = null;
        throw err;
      });
  }
  return animationDataPromise;
}

/**
 * Maps deterministic progress (0..100) into center-out organic bloom envelope:
 * emerges smoothly from faded central bud toward crystal-clear full canopy at frame 108.
 */
export function computeSidraLoaderVisualState(progress?: number): {
  targetFrame: number;
  opacity: number;
  scale: number;
  blurPx: number;
} {
  const clamped = Math.max(0, Math.min(100, progress ?? 100));
  const t = clamped / 100;
  const eased = 1 - Math.pow(1 - t, 1.8);
  return {
    targetFrame: t * SIDRA_LOTTIE_BLOOM_FRAME,
    opacity: Number((0.24 + 0.76 * eased).toFixed(3)),
    scale: Number((0.86 + 0.14 * eased).toFixed(4)),
    blurPx: Number(((1 - eased) * 2.2).toFixed(2)),
  };
}

export type SidraLottieAnimationItem = AnimationItem;
