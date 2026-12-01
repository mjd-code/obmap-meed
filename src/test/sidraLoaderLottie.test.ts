// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(TEST_DIR, "../..");
const ANIM_DIR = path.join(WORKSPACE_ROOT, "public", "animations");
const LOTTIE_PATH = path.join(ANIM_DIR, "sidra-loader.json");
const SVG_PATH = path.join(ANIM_DIR, "sidra-loader.svg");

interface LottieLayer {
  ty: number;
  nm?: string;
  ks?: {
    a?: { a?: number; k?: number[] };
    p?: { a?: number; k?: number[] };
    s?: { a?: number; k?: unknown[] };
  };
  shapes?: Array<{
    ty?: string;
    it?: Array<{ ty?: string }>;
  }>;
}

interface LottieJson {
  v: string;
  fr: number;
  ip: number;
  op: number;
  w: number;
  h: number;
  layers: LottieLayer[];
}

describe("sidra-loader Lottie & SVG assets", () => {
  it("produces a valid, lightweight Lottie v5.9.0 JSON under 40 KB with transparent alpha", () => {
    expect(fs.existsSync(LOTTIE_PATH)).toBe(true);
    const stat = fs.statSync(LOTTIE_PATH);
    expect(stat.size).toBeLessThan(40 * 1024);

    const data = JSON.parse(fs.readFileSync(LOTTIE_PATH, "utf8")) as LottieJson;
    expect(data.v).toBe("5.9.0");
    expect(data.fr).toBe(60);
    expect(data.ip).toBe(0);
    expect(data.op).toBe(144);
    expect(data.w).toBe(512);
    expect(data.h).toBe(512);

    // Zero solid background layers (ty === 1)
    const solidLayers = data.layers.filter((l) => l.ty === 1);
    expect(solidLayers).toHaveLength(0);
  });

  it("contains 10 stem/sub-branch Trim Path layers and 30 pivot-anchored leaf layers", () => {
    const data = JSON.parse(fs.readFileSync(LOTTIE_PATH, "utf8")) as LottieJson;

    const stemLayers = data.layers.filter(
      (l) => typeof l.nm === "string" && (l.nm.startsWith("stem-main-") || l.nm.startsWith("stem-sub-")),
    );
    expect(stemLayers).toHaveLength(10);

    for (const stem of stemLayers) {
      const hasTrim = (stem.shapes ?? []).some((group) =>
        (group.it ?? []).some((item) => item.ty === "tm"),
      );
      expect(hasTrim).toBe(true);
    }

    const leafLayers = data.layers.filter(
      (l) => typeof l.nm === "string" && l.nm.startsWith("leaf-"),
    );
    expect(leafLayers).toHaveLength(30);

    for (const leaf of leafLayers) {
      expect(leaf.ks?.a).toEqual({ a: 0, k: [0, 0, 0] });
      expect(leaf.ks?.p?.a).toBe(0);
      expect(Array.isArray(leaf.ks?.p?.k)).toBe(true);
      expect(leaf.ks?.s?.a).toBe(1);
      expect(Array.isArray(leaf.ks?.s?.k)).toBe(true);
      expect((leaf.ks?.s?.k ?? []).length).toBeGreaterThanOrEqual(4);
    }
  });

  it("produces semantic sidra-loader.svg with stems, leaves, and ring/origin metadata", () => {
    expect(fs.existsSync(SVG_PATH)).toBe(true);
    const svg = fs.readFileSync(SVG_PATH, "utf8");

    expect(svg).toContain('viewBox="0 0 512 512"');
    expect(svg).toContain('<g id="stems">');
    expect(svg).toContain('<g id="leaves">');
    expect(svg).not.toMatch(/<rect[^>]*fill="#F4EFE/i);

    const leafMatches = [...svg.matchAll(/<path[^>]*data-ring="([1-4])"[^>]*data-origin="([^"]+)"/g)];
    expect(leafMatches).toHaveLength(30);
  });
});
