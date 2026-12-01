import { Suspense, act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { RouteChunkErrorBoundary } from "@/global/components/RouteChunkErrorBoundary";
import {
  importWithRetry,
  installChunkLoadRecovery,
  isDynamicImportError,
  lazyWithRetry,
  resetChunkReloadGuardForTesting,
  tryGuardedReload,
} from "@/global/utils/lazyWithRetry";

async function flushAsyncFrames(ticks = 6): Promise<void> {
  for (let i = 0; i < ticks; i += 1) {
    await act(async () => {
      await Promise.resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

describe("lazyWithRetry & dynamic chunk recovery", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    sessionStorage.clear();
    resetChunkReloadGuardForTesting();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    resetChunkReloadGuardForTesting();
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("identifies dynamic import, Vite 504 optimize dep, and chunk errors vs runtime bugs", () => {
    expect(
      isDynamicImportError(
        new TypeError(
          "Failed to fetch dynamically imported module: http://localhost:8081/src/pages/PublicReader.tsx",
        ),
      ),
    ).toBe(true);
    expect(isDynamicImportError(new Error("Importing a module script failed"))).toBe(true);
    expect(isDynamicImportError(new Error("504 (Outdated Optimize Dep)"))).toBe(true);
    expect(isDynamicImportError(new Error("ChunkLoadError: Loading chunk 42 failed"))).toBe(true);

    expect(
      isDynamicImportError(new TypeError("Cannot read properties of undefined (reading 'id')")),
    ).toBe(false);
    expect(isDynamicImportError(new SyntaxError("Unexpected token '<'"))).toBe(false);
  });

  it("retries transient dynamic import failures and resolves when a retry succeeds", async () => {
    const importer = vi
      .fn<() => Promise<{ ok: true }>>()
      .mockRejectedValueOnce(
        new TypeError(
          "Failed to fetch dynamically imported module: http://localhost:8081/src/pages/PublicReader.tsx",
        ),
      )
      .mockRejectedValueOnce(new Error("504 (Outdated Optimize Dep)"))
      .mockResolvedValueOnce({ ok: true });

    const result = await importWithRetry(importer, {
      moduleName: "PublicReader",
      retries: 3,
      baseDelayMs: 0,
      autoReloadOnChunkError: false,
    });

    expect(result).toEqual({ ok: true });
    expect(importer).toHaveBeenCalledTimes(3);
  });

  it("fails immediately without retrying non-chunk runtime errors", async () => {
    const importer = vi
      .fn<() => Promise<unknown>>()
      .mockRejectedValue(new TypeError("Cannot read properties of undefined (reading 'foo')"));

    await expect(
      importWithRetry(importer, {
        moduleName: "BrokenComponent",
        retries: 3,
        baseDelayMs: 0,
        autoReloadOnChunkError: false,
      }),
    ).rejects.toThrow("Cannot read properties of undefined");

    expect(importer).toHaveBeenCalledTimes(1);
  });

  it("enforces single-shot cooldown reload guard via tryGuardedReload", () => {
    const reloadFn = vi.fn();

    expect(tryGuardedReload("PublicReader", reloadFn)).toBe(true);
    expect(reloadFn).toHaveBeenCalledTimes(1);

    // Second call within cooldown window must be suppressed to prevent reload loops
    expect(tryGuardedReload("PublicReader", reloadFn)).toBe(false);
    expect(reloadFn).toHaveBeenCalledTimes(1);

    // Different module key is guarded independently
    expect(tryGuardedReload("Admin", reloadFn)).toBe(true);
    expect(reloadFn).toHaveBeenCalledTimes(2);
  });

  it("recovers via RouteChunkErrorBoundary retry button without permanent dead-cache", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    let shouldFail = true;
    const importer = vi.fn(async () => {
      if (shouldFail) {
        throw new TypeError(
          "Failed to fetch dynamically imported module: http://localhost:8081/src/pages/PublicReader.tsx",
        );
      }
      return {
        default: function RecoveredPage() {
          return <div data-testid="recovered-page">PublicReader Loaded Cleanly</div>;
        },
      };
    });

    const reloadFn = vi.fn();
    const LazyPage = lazyWithRetry(importer, {
      name: "PublicReader",
      retries: 1,
      baseDelayMs: 0,
      autoReloadOnChunkError: true,
      reloadFn,
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/@jankiwe"]}>
          <RouteChunkErrorBoundary>
            <Suspense fallback={<div>Loading...</div>}>
              <LazyPage />
            </Suspense>
          </RouteChunkErrorBoundary>
        </MemoryRouter>,
      );
    });
    await flushAsyncFrames();

    expect(reloadFn).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain("Gagal Memuat Modul Halaman");
    expect(container.textContent).toContain("PublicReader.tsx");
    expect(importer).toHaveBeenCalledTimes(2);

    // Simulate transient error resolved (dev server / network recovered) and click Retry
    shouldFail = false;
    const retryButton = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Coba Muat Ulang Modul"),
    );
    expect(retryButton).toBeTruthy();

    await act(async () => {
      retryButton!.click();
    });
    await flushAsyncFrames();

    expect(container.querySelector('[data-testid="recovered-page"]')?.textContent).toBe(
      "PublicReader Loaded Cleanly",
    );
    expect(importer).toHaveBeenCalledTimes(3);
    consoleErrorSpy.mockRestore();
  });

  it("handles Vite vite:preloadError globally with preventDefault and guarded reload", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const reloadFn = vi.fn();
    const cleanup = installChunkLoadRecovery(reloadFn);

    const firstEvent = new Event("vite:preloadError", { cancelable: true });
    window.dispatchEvent(firstEvent);
    expect(firstEvent.defaultPrevented).toBe(true);
    expect(reloadFn).toHaveBeenCalledTimes(1);

    const secondEvent = new Event("vite:preloadError", { cancelable: true });
    window.dispatchEvent(secondEvent);
    expect(secondEvent.defaultPrevented).toBe(true);
    expect(reloadFn).toHaveBeenCalledTimes(1);

    cleanup();
    warnSpy.mockRestore();
  });
});
