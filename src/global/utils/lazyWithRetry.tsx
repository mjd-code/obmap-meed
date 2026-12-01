import { createElement, lazy, type ComponentType, type LazyExoticComponent } from "react";

const CHUNK_RELOAD_GUARD_PREFIX = "sidra:chunk-reload-guard:";
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

const DYNAMIC_IMPORT_ERROR_PATTERNS = [
  "failed to fetch dynamically imported module",
  "importing a module script failed",
  "loading chunk",
  "chunkloaderror",
  "loading css chunk",
  "outdated optimize dep",
  "504",
  "failed to fetch",
  "networkerror",
  "load failed",
] as const;

export interface ImportWithRetryOptions {
  moduleName?: string;
  retries?: number;
  baseDelayMs?: number;
  autoReloadOnChunkError?: boolean;
  reloadFn?: () => void;
}

export interface LazyWithRetryOptions extends ImportWithRetryOptions {
  name?: string;
}

type VitePreloadErrorEvent = Event & { payload?: unknown };

const failedLazyResetters = new Set<() => void>();

function extractErrorText(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name} ${error.message}`.toLowerCase();
  }
  if (typeof error === "object" && error !== null) {
    const maybeErr = error as { name?: unknown; message?: unknown };
    const name = typeof maybeErr.name === "string" ? maybeErr.name : "";
    const message = typeof maybeErr.message === "string" ? maybeErr.message : "";
    if (name || message) {
      return `${name} ${message}`.toLowerCase();
    }
  }
  return String(error ?? "").toLowerCase();
}

/** Checks whether an error indicates a transient dynamic import, Vite optimize-dep 504, or chunk fetch failure. */
export function isDynamicImportError(error: unknown): boolean {
  const text = extractErrorText(error);
  return DYNAMIC_IMPORT_ERROR_PATTERNS.some((pattern) => text.includes(pattern));
}

/** Triggers at most one page reload per cooldown window (15s) to break infinite chunk-reload loops. */
export function tryGuardedReload(key?: string, reloadFn?: () => void): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  const scopeKey = key ?? (window.location?.pathname || "global");
  const storageKey = `${CHUNK_RELOAD_GUARD_PREFIX}${scopeKey}`;
  const now = Date.now();

  try {
    const storage = window.sessionStorage;
    const rawPrev = storage?.getItem(storageKey);
    if (rawPrev) {
      const prevTime = Number(rawPrev);
      if (Number.isFinite(prevTime) && now - prevTime < CHUNK_RELOAD_COOLDOWN_MS) {
        return false;
      }
    }
    storage?.setItem(storageKey, String(now));
  } catch {
    // Proceed cleanly even if sessionStorage is restricted or disabled.
  }

  if (reloadFn) {
    reloadFn();
  } else {
    window.location.reload();
  }
  return true;
}

/** Resets failed `React.lazy` caches so a subsequent Retry remount performs a fresh import attempt. */
export function resetFailedLazyModules(): void {
  const resetters = Array.from(failedLazyResetters);
  failedLazyResetters.clear();
  for (const reset of resetters) {
    reset();
  }
}

/** Clears session reload-guard timestamps and failed lazy module caches (intended for automated tests). */
export function resetChunkReloadGuardForTesting(): void {
  resetFailedLazyModules();
  if (typeof window === "undefined") return;
  try {
    const storage = window.sessionStorage;
    if (!storage) return;
    const keysToRemove: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key && key.startsWith(CHUNK_RELOAD_GUARD_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      storage.removeItem(key);
    }
  } catch {
    // Ignore restricted sessionStorage in non-standard environments.
  }
}

/** Retries a dynamic `import()` on transient chunk/network failures with exponential backoff. */
export async function importWithRetry<T>(
  importer: () => Promise<T>,
  options: ImportWithRetryOptions = {},
): Promise<T> {
  const retries = options.retries ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 250;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await importer();
    } catch (error) {
      lastError = error;
      if (!isDynamicImportError(error) || attempt === retries) {
        break;
      }
      const delayMs = baseDelayMs * Math.pow(2, attempt);
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  if (options.autoReloadOnChunkError && isDynamicImportError(lastError)) {
    const triggered = tryGuardedReload(options.moduleName, options.reloadFn);
    if (triggered) {
      console.warn(
        `[lazyWithRetry] Triggered guarded reload after chunk failure for ${options.moduleName ?? "module"}`,
      );
    }
  }

  throw lastError;
}

/** Wraps `React.lazy` with retry, non-permanent error caching, and ErrorBoundary reset support. */
export function lazyWithRetry<P extends object>(
  importer: () => Promise<{ default: ComponentType<P> }>,
  options: LazyWithRetryOptions = {},
): ComponentType<P> {
  const moduleName = options.moduleName ?? options.name;
  let currentLazy: LazyExoticComponent<ComponentType<P>>;

  const reset = () => {
    currentLazy = createInnerLazy();
  };

  const createInnerLazy = () =>
    lazy(() =>
      importWithRetry(importer, {
        ...options,
        moduleName,
        autoReloadOnChunkError: options.autoReloadOnChunkError ?? true,
      }).catch((err) => {
        failedLazyResetters.add(reset);
        throw err;
      }),
    );

  currentLazy = createInnerLazy();

  const LazyRetryWrapper = (props: P) =>
    createElement(currentLazy as unknown as ComponentType<P>, props);

  LazyRetryWrapper.displayName = `LazyWithRetry(${moduleName ?? "Component"})`;
  return LazyRetryWrapper;
}

/** Subscribes to Vite's `vite:preloadError` event for single-shot guarded chunk preload recovery. */
export function installChunkLoadRecovery(reloadFn?: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const handlePreloadError = (event: Event) => {
    const preloadEvent = event as VitePreloadErrorEvent;
    console.warn(
      "[ChunkRecovery] vite:preloadError detected:",
      preloadEvent.payload ?? "unknown payload",
    );
    event.preventDefault();
    tryGuardedReload("vite-preload", reloadFn);
  };

  window.addEventListener("vite:preloadError", handlePreloadError);
  return () => {
    window.removeEventListener("vite:preloadError", handlePreloadError);
  };
}
