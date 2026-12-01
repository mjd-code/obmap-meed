import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  computeSidraLoaderVisualState,
  getStoredLoaderStyle,
  setStoredLoaderStyle,
  SIDRA_LOADER_STYLE_STORAGE_KEY,
} from "@/global/utils/sidraLottieRuntime";
import {
  appearancePreferencesSchema,
  DEFAULT_APPEARANCE_CONFIG_V4,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import { resolveThemePreset } from "@/domains/settings/shared/utils/themePresets";
import { evaluateContrastCompliance } from "@/global/utils/color-utils";

const PUBLIC_DIR = path.resolve(process.cwd(), "public");

const EXPECTED_BRAND_ASSETS = [
  "logo.svg",
  "favicon.svg",
  "safari-pinned-tab.svg",
  "favicon-16x16.png",
  "favicon-32x32.png",
  "favicon.ico",
  "apple-touch-icon.png",
  "pwa-192x192.png",
  "pwa-512x512.png",
  "pwa-maskable-192x192.png",
  "pwa-maskable-512x512.png",
  "og-image.png",
] as const;

describe("Brand assets, unified loader runtime, and Bidara themes", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("keeps all 12 generated brand assets present, valid, and compact (< 250 KB total)", () => {
    let totalBytes = 0;

    for (const fileName of EXPECTED_BRAND_ASSETS) {
      const fullPath = path.join(PUBLIC_DIR, fileName);
      expect(fs.existsSync(fullPath), `${fileName} must exist`).toBe(true);
      const buf = fs.readFileSync(fullPath);
      expect(buf.length).toBeGreaterThan(200);
      totalBytes += buf.length;

      if (fileName.endsWith(".png")) {
        expect(buf.subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
      } else if (fileName.endsWith(".ico")) {
        expect(buf.subarray(0, 4)).toEqual(Buffer.from([0x00, 0x00, 0x01, 0x00]));
      } else if (fileName.endsWith(".svg")) {
        const text = buf.toString("utf8");
        expect(text).toContain("<svg");
        expect(text).toContain('viewBox="0 0 512 512"');
      }
    }

    const safariText = fs.readFileSync(path.join(PUBLIC_DIR, "safari-pinned-tab.svg"), "utf8");
    expect(safariText).toContain('fill="#000000"');
    expect(totalBytes).toBeLessThan(250 * 1024);
  });

  it("maps determinate progress cleanly from faded central bud to crystal-clear bloom", () => {
    const start = computeSidraLoaderVisualState(0);
    const mid = computeSidraLoaderVisualState(50);
    const end = computeSidraLoaderVisualState(100);

    expect(start.targetFrame).toBe(0);
    expect(start.opacity).toBeLessThan(0.3);
    expect(start.scale).toBeLessThan(0.9);
    expect(start.blurPx).toBeGreaterThan(1.5);

    expect(mid.targetFrame).toBe(54);
    expect(mid.opacity).toBeGreaterThan(start.opacity);
    expect(mid.scale).toBeGreaterThan(start.scale);
    expect(mid.blurPx).toBeLessThan(start.blurPx);

    expect(end).toEqual({
      targetFrame: 108,
      opacity: 1,
      scale: 1,
      blurPx: 0,
    });

    expect(computeSidraLoaderVisualState(-20)).toEqual(start);
    expect(computeSidraLoaderVisualState(140)).toEqual(end);
  });

  it("defaults loader style to lottie and persists Scope A progression choice", () => {
    expect(getStoredLoaderStyle()).toBe("lottie");

    let observedEvent: string | null = null;
    const handler = (ev: Event) => {
      observedEvent = (ev as CustomEvent<string>).detail;
    };
    window.addEventListener("sidra:loader-style-change", handler);
    setStoredLoaderStyle("progression");
    window.removeEventListener("sidra:loader-style-change", handler);

    expect(window.localStorage.getItem(SIDRA_LOADER_STYLE_STORAGE_KEY)).toBe("progression");
    expect(getStoredLoaderStyle()).toBe("progression");
    expect(observedEvent).toBe("progression");

    const migratedPrefs = appearancePreferencesSchema.parse({
      ...DEFAULT_APPEARANCE_CONFIG_V4,
      accessibility: {
        reduced_motion: false,
        high_contrast: false,
        glass_effects: true,
        screen_reader_hints: true,
        colorblind_preview: "none",
      },
    });
    expect(migratedPrefs.accessibility.loader_style).toBe("lottie");

    const parsedProgression = appearancePreferencesSchema.parse({
      ...DEFAULT_APPEARANCE_CONFIG_V4,
      accessibility: {
        ...DEFAULT_APPEARANCE_CONFIG_V4.accessibility,
        loader_style: "progression",
      },
    });
    expect(parsedProgression.accessibility.loader_style).toBe("progression");
  });

  it("sets Bidara emerald defaults with WCAG AA+ contrast for Sidra Midnight & Daylight Paper", () => {
    const midnight = resolveThemePreset("sidra-midnight");
    const daylight = resolveThemePreset("daylight-paper");

    expect(midnight.mode).toBe("dark");
    expect(midnight.colors.primary).toBe("141 44% 62%");
    expect(daylight.mode).toBe("light");
    expect(daylight.colors.primary).toBe("150 41% 31%");

    const midnightContrast = evaluateContrastCompliance(
      midnight.colors.foreground,
      midnight.colors.background,
    );
    const daylightContrast = evaluateContrastCompliance(
      daylight.colors.foreground,
      daylight.colors.background,
    );
    expect(midnightContrast.ratio).toBeGreaterThanOrEqual(7);
    expect(daylightContrast.ratio).toBeGreaterThanOrEqual(7);
  });
});
