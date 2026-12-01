#!/usr/bin/env node
/**
 * Deterministic Brand Asset Generator for Sidra (`public/`)
 *
 * Single source of truth: `public/animations/sidra-loader.svg`
 * Generates optimized SVG & PNG/ICO icons + `og-image.png` with zero heavy runtime deps.
 *
 * Usage: `node scripts/brand/build-brand-assets.mjs`
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const PUBLIC_DIR = path.join(ROOT, "public");
const SOURCE_SVG_PATH = path.join(PUBLIC_DIR, "animations", "sidra-loader.svg");

const PALETTE = {
  obsidianBg: [13, 20, 17],
  obsidianCard: [18, 26, 22],
  creamBg: [244, 239, 230],
  creamBorder: [216, 208, 194],
  stemDark: [27, 59, 43],
  stemLightPlate: [27, 59, 43],
  stemOnDark: [45, 98, 72],
  forest: [30, 77, 54],
  sage: [67, 141, 104],
  mint: [118, 200, 147],
  creamText: [237, 243, 239],
  mutedText: [152, 173, 161],
};

// ---------- Math & Color Utilities ----------

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function parseHex(hex) {
  const clean = hex.replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const num = Number.parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

// ---------- SVG Path Parser & Transform Baker ----------

function parseTransform(attr) {
  let tx = 0;
  let ty = 0;
  let deg = 0;
  if (attr) {
    const tMatch = attr.match(/translate\(\s*([+-]?[\d.]+)(?:[\s,]+([+-]?[\d.]+))?\s*\)/i);
    if (tMatch) {
      tx = Number(tMatch[1]) || 0;
      ty = Number(tMatch[2]) || 0;
    }
    const rMatch = attr.match(/rotate\(\s*([+-]?[\d.]+)\s*\)/i);
    if (rMatch) {
      deg = Number(rMatch[1]) || 0;
    }
  }
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return (x, y) => [tx + x * cos - y * sin, ty + x * sin + y * cos];
}

function parseCubicCommands(d) {
  const tokens = d.match(/[a-zA-Z]|[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi) || [];
  let idx = 0;
  const nextNum = () => Number(tokens[idx++]);
  const segments = [];
  let cur = [0, 0];
  let start = [0, 0];
  let cmd = "";

  while (idx < tokens.length) {
    const tok = tokens[idx];
    if (/^[a-zA-Z]$/.test(tok)) {
      cmd = tok;
      idx++;
      if (cmd === "Z" || cmd === "z") {
        segments.push({ type: "L", from: cur, to: start });
        cur = start;
        continue;
      }
    }
    if (cmd === "M") {
      cur = [nextNum(), nextNum()];
      start = cur;
      cmd = "L";
    } else if (cmd === "L") {
      const next = [nextNum(), nextNum()];
      segments.push({ type: "L", from: cur, to: next });
      cur = next;
    } else if (cmd === "C") {
      const p1 = [nextNum(), nextNum()];
      const p2 = [nextNum(), nextNum()];
      const p3 = [nextNum(), nextNum()];
      segments.push({ type: "C", p0: cur, p1, p2, p3 });
      cur = p3;
    } else {
      throw new Error(`Unsupported SVG command "${cmd}" in ${SOURCE_SVG_PATH}`);
    }
  }
  return segments;
}

function flattenSegments(segments, transformPt, curveSteps = 18) {
  const pts = [];
  for (const seg of segments) {
    if (seg.type === "L") {
      if (pts.length === 0) pts.push(transformPt(seg.from[0], seg.from[1]));
      pts.push(transformPt(seg.to[0], seg.to[1]));
    } else if (seg.type === "C") {
      const p0 = transformPt(seg.p0[0], seg.p0[1]);
      const p1 = transformPt(seg.p1[0], seg.p1[1]);
      const p2 = transformPt(seg.p2[0], seg.p2[1]);
      const p3 = transformPt(seg.p3[0], seg.p3[1]);
      if (pts.length === 0) pts.push(p0);
      for (let s = 1; s <= curveSteps; s++) {
        const t = s / curveSteps;
        const u = 1 - t;
        const x =
          u * u * u * p0[0] +
          3 * u * u * t * p1[0] +
          3 * u * t * t * p2[0] +
          t * t * t * p3[0];
        const y =
          u * u * u * p0[1] +
          3 * u * u * t * p1[1] +
          3 * u * t * t * p2[1] +
          t * t * t * p3[1];
        pts.push([x, y]);
      }
    }
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { pts, bounds: { minX, minY, maxX, maxY } };
}

function segmentsToWorldSvgPath(segments, transformPt, scaleAroundCenter = 1, center = 256) {
  const mapPt = ([x, y]) => {
    const [wx, wy] = transformPt(x, y);
    return [
      round1(center + (wx - center) * scaleAroundCenter),
      round1(center + (wy - center) * scaleAroundCenter),
    ];
  };
  let out = "";
  let started = false;
  for (const seg of segments) {
    if (seg.type === "C") {
      const p0 = mapPt(seg.p0);
      const p1 = mapPt(seg.p1);
      const p2 = mapPt(seg.p2);
      const p3 = mapPt(seg.p3);
      if (!started) {
        out += `M${p0[0]} ${p0[1]}`;
        started = true;
      }
      out += `C${p1[0]} ${p1[1]} ${p2[0]} ${p2[1]} ${p3[0]} ${p3[1]}`;
    } else if (seg.type === "L") {
      const from = mapPt(seg.from);
      const to = mapPt(seg.to);
      if (!started) {
        out += `M${from[0]} ${from[1]}`;
        started = true;
      }
      if (from[0] !== to[0] || from[1] !== to[1]) {
        out += `L${to[0]} ${to[1]}`;
      }
    }
  }
  return started ? `${out}Z` : "";
}

function loadCanonicalShapes() {
  const raw = fs.readFileSync(SOURCE_SVG_PATH, "utf8");
  const shapes = [];
  const tagRegex = /<(circle|path)\b([^>]*)\/>/gi;
  let match;
  while ((match = tagRegex.exec(raw)) !== null) {
    const tag = match[1].toLowerCase();
    const attrs = match[2];
    const readAttr = (name) => {
      const m = attrs.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`, "i"));
      return m ? m[1] : "";
    };
    const fillHex = readAttr("fill") || "#1B3B2B";
    const id = readAttr("id") || "";
    const kind = id === "center-hub" || id.startsWith("stem-") ? "stem" : "leaf";

    if (tag === "circle") {
      const cx = Number(readAttr("cx"));
      const cy = Number(readAttr("cy"));
      const r = Number(readAttr("r"));
      shapes.push({
        id,
        kind,
        type: "circle",
        cx,
        cy,
        r,
        fillHex,
        fillRgb: parseHex(fillHex),
      });
    } else {
      const d = readAttr("d");
      const tfAttr = readAttr("transform");
      const tf = parseTransform(tfAttr);
      const segments = parseCubicCommands(d);
      shapes.push({
        id,
        kind,
        type: "path",
        segments,
        tf,
        fillHex,
        fillRgb: parseHex(fillHex),
      });
    }
  }
  return shapes;
}

// ---------- SVG Generators ----------

function combineColorPaths(shapes, colorHex, scale) {
  const parts = [];
  for (const s of shapes) {
    if (s.fillHex.toUpperCase() !== colorHex.toUpperCase()) continue;
    if (s.type === "circle") {
      const r = round1(s.r * scale);
      const cx = round1(s.cx);
      const cy = round1(s.cy);
      parts.push(
        `M${round1(cx - r)} ${cy}A${r} ${r} 0 1 0 ${round1(cx + r)} ${cy}A${r} ${r} 0 1 0 ${round1(cx - r)} ${cy}Z`,
      );
    } else {
      parts.push(segmentsToWorldSvgPath(s.segments, s.tf, scale, 256));
    }
  }
  return parts.join("");
}

function generateSvgs(shapes) {
  const scaleLogo = 1.15;
  const stemD = combineColorPaths(shapes, "#1B3B2B", scaleLogo);
  const forestD = combineColorPaths(shapes, "#1E4D36", scaleLogo);
  const sageD = combineColorPaths(shapes, "#438D68", scaleLogo);
  const mintD = combineColorPaths(shapes, "#76C893", scaleLogo);

  const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">\n` +
    `<path fill="#1B3B2B" d="${stemD}"/>\n` +
    `<path fill="#1E4D36" d="${forestD}"/>\n` +
    `<path fill="#438D68" d="${sageD}"/>\n` +
    `<path fill="#76C893" d="${mintD}"/>\n` +
    `</svg>\n`;

  const scaleBadge = 1.08;
  const badgeStemD = combineColorPaths(shapes, "#1B3B2B", scaleBadge);
  const badgeForestD = combineColorPaths(shapes, "#1E4D36", scaleBadge);
  const badgeSageD = combineColorPaths(shapes, "#438D68", scaleBadge);
  const badgeMintD = combineColorPaths(shapes, "#76C893", scaleBadge);

  const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">\n` +
    `<rect x="16" y="16" width="480" height="480" rx="112" fill="#F4EFE6" stroke="#D8D0C2" stroke-width="10"/>\n` +
    `<path fill="#1B3B2B" d="${badgeStemD}"/>\n` +
    `<path fill="#1E4D36" d="${badgeForestD}"/>\n` +
    `<path fill="#438D68" d="${badgeSageD}"/>\n` +
    `<path fill="#76C893" d="${badgeMintD}"/>\n` +
    `</svg>\n`;

  const monoD = `${stemD}${forestD}${sageD}${mintD}`;
  const safariSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">\n` +
    `<path fill="#000000" d="${monoD}"/>\n` +
    `</svg>\n`;

  return { logoSvg, faviconSvg, safariSvg };
}

// ---------- Analytical 4x4 SSAA Rasterizer ----------

function createBuffer(width, height, bgRgba = [0, 0, 0, 0]) {
  const buf = new Uint8ClampedArray(width * height * 4);
  if (bgRgba[3] > 0) {
    for (let i = 0; i < width * height; i++) {
      const idx = i * 4;
      buf[idx] = bgRgba[0];
      buf[idx + 1] = bgRgba[1];
      buf[idx + 2] = bgRgba[2];
      buf[idx + 3] = bgRgba[3];
    }
  }
  return buf;
}

function blendPixel(buf, idx, r, g, b, alpha01) {
  if (alpha01 <= 0) return;
  const a = clamp(alpha01, 0, 1);
  const dstA = buf[idx + 3] / 255;
  const outA = a + dstA * (1 - a);
  if (outA <= 0) return;
  const rOut = (r * a + buf[idx] * dstA * (1 - a)) / outA;
  const gOut = (g * a + buf[idx + 1] * dstA * (1 - a)) / outA;
  const bOut = (b * a + buf[idx + 2] * dstA * (1 - a)) / outA;
  buf[idx] = Math.round(rOut);
  buf[idx + 1] = Math.round(gOut);
  buf[idx + 2] = Math.round(bOut);
  buf[idx + 3] = Math.round(outA * 255);
}

function pointInPolygon(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const yi = pts[i][1];
    const xj = pts[j][0];
    const yj = pts[j][1];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

const SS4_OFFSETS = [0.125, 0.375, 0.625, 0.875];

function drawPolygonSSAA(buf, width, height, pts, bounds, rgb, opacity = 1) {
  const x0 = Math.max(0, Math.floor(bounds.minX) - 1);
  const y0 = Math.max(0, Math.floor(bounds.minY) - 1);
  const x1 = Math.min(width - 1, Math.ceil(bounds.maxX) + 1);
  const y1 = Math.min(height - 1, Math.ceil(bounds.maxY) + 1);
  const [r, g, b] = rgb;

  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      let hits = 0;
      for (let sy = 0; sy < 4; sy++) {
        const y = py + SS4_OFFSETS[sy];
        for (let sx = 0; sx < 4; sx++) {
          if (pointInPolygon(px + SS4_OFFSETS[sx], y, pts)) hits++;
        }
      }
      if (hits > 0) {
        blendPixel(buf, (py * width + px) * 4, r, g, b, (hits / 16) * opacity);
      }
    }
  }
}

function drawRoundedRect(buf, width, height, x, y, w, h, radius, fillRgb, strokeRgb = null, strokeWidth = 0) {
  const x0 = Math.max(0, Math.floor(x) - 2);
  const y0 = Math.max(0, Math.floor(y) - 2);
  const x1 = Math.min(width - 1, Math.ceil(x + w) + 2);
  const y1 = Math.min(height - 1, Math.ceil(y + h) + 2);
  const halfW = w / 2;
  const halfH = h / 2;
  const cx = x + halfW;
  const cy = y + halfH;
  const innerHalfW = halfW - radius;
  const innerHalfH = halfH - radius;

  const sdfRoundBox = (sx, sy) => {
    const qx = Math.abs(sx - cx) - innerHalfW;
    const qy = Math.abs(sy - cy) - innerHalfH;
    const outDist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
    const inDist = Math.min(Math.max(qx, qy), 0);
    return outDist + inDist - radius;
  };

  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      let fillHits = 0;
      let strokeHits = 0;
      for (let sy = 0; sy < 4; sy++) {
        const yy = py + SS4_OFFSETS[sy];
        for (let sx = 0; sx < 4; sx++) {
          const d = sdfRoundBox(px + SS4_OFFSETS[sx], yy);
          if (d <= 0) fillHits++;
          if (strokeRgb && d <= strokeWidth * 0.5 && d >= -strokeWidth * 0.5) strokeHits++;
        }
      }
      const idx = (py * width + px) * 4;
      if (fillHits > 0) blendPixel(buf, idx, fillRgb[0], fillRgb[1], fillRgb[2], fillHits / 16);
      if (strokeHits > 0 && strokeRgb) {
        blendPixel(buf, idx, strokeRgb[0], strokeRgb[1], strokeRgb[2], strokeHits / 16);
      }
    }
  }
}

function drawRadialGlow(buf, width, height, cx, cy, maxR, rgb, maxAlpha) {
  const x0 = Math.max(0, Math.floor(cx - maxR));
  const y0 = Math.max(0, Math.floor(cy - maxR));
  const x1 = Math.min(width - 1, Math.ceil(cx + maxR));
  const y1 = Math.min(height - 1, Math.ceil(cy + maxR));
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const dist = Math.hypot(px + 0.5 - cx, py + 0.5 - cy);
      if (dist >= maxR) continue;
      const t = 1 - dist / maxR;
      const a = t * t * maxAlpha;
      blendPixel(buf, (py * width + px) * 4, rgb[0], rgb[1], rgb[2], a);
    }
  }
}

function rasterizeEmblem(buf, width, height, shapes, {
  targetCenterX = width / 2,
  targetCenterY = height / 2,
  scale = width / 512,
  stemColor = null,
}) {
  const mapToTarget = (tf) => (x, y) => {
    const [wx, wy] = tf(x, y);
    return [
      targetCenterX + (wx - 256) * scale,
      targetCenterY + (wy - 256) * scale,
    ];
  };

  for (const s of shapes) {
    const rgb = s.kind === "stem" && stemColor ? stemColor : s.fillRgb;
    if (s.type === "circle") {
      const cx = targetCenterX + (s.cx - 256) * scale;
      const cy = targetCenterY + (s.cy - 256) * scale;
      const r = s.r * scale;
      const pts = [];
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      drawPolygonSSAA(buf, width, height, pts, {
        minX: cx - r,
        minY: cy - r,
        maxX: cx + r,
        maxY: cy + r,
      }, rgb);
    } else {
      const { pts, bounds } = flattenSegments(s.segments, mapToTarget(s.tf), 20);
      drawPolygonSSAA(buf, width, height, pts, bounds, rgb);
    }
  }
}

// ---------- Geometric SDF Typography for OG Card ----------

const GLYPH_STROKES = {
  S: [[[0.84, 0.22], [0.68, 0.12], [0.3, 0.12], [0.14, 0.26], [0.16, 0.42], [0.84, 0.56], [0.86, 0.74], [0.7, 0.88], [0.3, 0.88], [0.14, 0.76]]],
  I: [[[0.5, 0.12], [0.5, 0.88]], [[0.2, 0.12], [0.8, 0.12]], [[0.2, 0.88], [0.8, 0.88]]],
  D: [[[0.15, 0.12], [0.15, 0.88]], [[0.15, 0.12], [0.7, 0.12], [0.9, 0.34], [0.9, 0.66], [0.7, 0.88], [0.15, 0.88]]],
  R: [[[0.15, 0.88], [0.15, 0.12], [0.74, 0.12], [0.88, 0.3], [0.88, 0.44], [0.72, 0.52], [0.15, 0.52]], [[0.56, 0.52], [0.88, 0.88]]],
  A: [[[0.1, 0.88], [0.5, 0.12], [0.9, 0.88]], [[0.25, 0.62], [0.75, 0.62]]],
  V: [[[0.12, 0.12], [0.5, 0.88], [0.88, 0.12]]],
  U: [[[0.15, 0.12], [0.15, 0.72], [0.35, 0.88], [0.65, 0.88], [0.85, 0.72], [0.85, 0.12]]],
  L: [[[0.18, 0.12], [0.18, 0.88], [0.85, 0.88]]],
  K: [[[0.15, 0.12], [0.15, 0.88]], [[0.85, 0.12], [0.22, 0.52], [0.88, 0.88]]],
  N: [[[0.15, 0.88], [0.15, 0.12], [0.85, 0.88], [0.85, 0.12]]],
  O: [[[0.3, 0.12], [0.7, 0.12], [0.88, 0.32], [0.88, 0.68], [0.7, 0.88], [0.3, 0.88], [0.12, 0.68], [0.12, 0.32], [0.3, 0.12]]],
  W: [[[0.08, 0.12], [0.28, 0.88], [0.5, 0.36], [0.72, 0.88], [0.92, 0.12]]],
  E: [[[0.82, 0.12], [0.18, 0.12], [0.18, 0.88], [0.82, 0.88]], [[0.18, 0.5], [0.7, 0.5]]],
  G: [[[0.84, 0.24], [0.68, 0.12], [0.32, 0.12], [0.14, 0.34], [0.14, 0.68], [0.32, 0.88], [0.74, 0.88], [0.86, 0.7], [0.86, 0.52], [0.54, 0.52]]],
  C: [[[0.84, 0.24], [0.68, 0.12], [0.32, 0.12], [0.14, 0.34], [0.14, 0.68], [0.32, 0.88], [0.68, 0.88], [0.84, 0.74]]],
  F: [[[0.82, 0.12], [0.18, 0.12], [0.18, 0.88]], [[0.18, 0.5], [0.68, 0.5]]],
  T: [[[0.1, 0.12], [0.9, 0.12]], [[0.5, 0.12], [0.5, 0.88]]],
  "-": [[[0.2, 0.52], [0.8, 0.52]]],
  " ": [],
};

function distSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq > 0 ? clamp((wx * vx + wy * vy) / lenSq, 0, 1) : 0;
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function drawCapsuleText(buf, width, height, text, startX, startY, glyphW, glyphH, gap, strokeWidth, rgb) {
  let cursorX = startX;
  const rad = strokeWidth * 0.5;
  for (const ch of text.toUpperCase()) {
    const polylines = GLYPH_STROKES[ch] || [];
    if (polylines.length > 0) {
      const segs = [];
      for (const line of polylines) {
        for (let k = 0; k < line.length - 1; k++) {
          segs.push([
            cursorX + line[k][0] * glyphW,
            startY + line[k][1] * glyphH,
            cursorX + line[k + 1][0] * glyphW,
            startY + line[k + 1][1] * glyphH,
          ]);
        }
      }
      const x0 = Math.max(0, Math.floor(cursorX - rad - 2));
      const y0 = Math.max(0, Math.floor(startY - rad - 2));
      const x1 = Math.min(width - 1, Math.ceil(cursorX + glyphW + rad + 2));
      const y1 = Math.min(height - 1, Math.ceil(startY + glyphH + rad + 2));
      for (let py = y0; py <= y1; py++) {
        for (let px = x0; px <= x1; px++) {
          let hits = 0;
          for (let sy = 0; sy < 4; sy++) {
            const yy = py + SS4_OFFSETS[sy];
            for (let sx = 0; sx < 4; sx++) {
              const xx = px + SS4_OFFSETS[sx];
              let inside = false;
              for (const s of segs) {
                if (distSegment(xx, yy, s[0], s[1], s[2], s[3]) <= rad) {
                  inside = true;
                  break;
                }
              }
              if (inside) hits++;
            }
          }
          if (hits > 0) blendPixel(buf, (py * width + px) * 4, rgb[0], rgb[1], rgb[2], hits / 16);
        }
      }
    }
    cursorX += glyphW + gap;
  }
}

// ---------- PNG & ICO Encoders ----------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(typeStr, data) {
  const typeBytes = Buffer.from(typeStr, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBytes, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBytes, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc(height * (1 + stride));

  for (let y = 0; y < height; y++) {
    const rowOff = y * stride;
    const prevOff = (y - 1) * stride;
    const candidates = [0, 1, 2, 3, 4].map((ftype) => {
      const scan = Buffer.alloc(stride);
      let score = 0;
      for (let x = 0; x < stride; x++) {
        const cur = rgba[rowOff + x];
        const left = x >= 4 ? rgba[rowOff + x - 4] : 0;
        const up = y > 0 ? rgba[prevOff + x] : 0;
        const upLeft = y > 0 && x >= 4 ? rgba[prevOff + x - 4] : 0;
        let pred = 0;
        if (ftype === 1) pred = left;
        else if (ftype === 2) pred = up;
        else if (ftype === 3) pred = (left + up) >> 1;
        else if (ftype === 4) {
          const p = left + up - upLeft;
          const pa = Math.abs(p - left);
          const pb = Math.abs(p - up);
          const pc = Math.abs(p - upLeft);
          pred = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
        }
        const val = (cur - pred) & 0xff;
        scan[x] = val;
        score += val < 128 ? val : 256 - val;
      }
      return { ftype, scan, score };
    });

    candidates.sort((a, b) => a.score - b.score);
    const best = candidates[0];
    const outRow = y * (1 + stride);
    raw[outRow] = best.ftype;
    best.scan.copy(raw, outRow + 1);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function encodeIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);

  const dir = Buffer.alloc(16 * entries.length);
  let offset = 6 + dir.length;

  entries.forEach((entry, idx) => {
    const pos = idx * 16;
    dir[pos] = entry.size >= 256 ? 0 : entry.size;
    dir[pos + 1] = entry.size >= 256 ? 0 : entry.size;
    dir[pos + 2] = 0;
    dir[pos + 3] = 0;
    dir.writeUInt16LE(1, pos + 4);
    dir.writeUInt16LE(32, pos + 6);
    dir.writeUInt32LE(entry.png.length, pos + 8);
    dir.writeUInt32LE(offset, pos + 12);
    offset += entry.png.length;
  });

  return Buffer.concat([header, dir, ...entries.map((e) => e.png)]);
}

// ---------- Asset Renderers ----------

function renderSquircleBadgePng(size, shapes, { scaleFactor = 1.08, radiusRatio = 0.22 } = {}) {
  const buf = createBuffer(size, size, [0, 0, 0, 0]);
  const pad = Math.max(0.5, size * 0.03);
  const boxSize = size - pad * 2;
  const strokeW = size >= 64 ? Math.max(1.5, size * 0.018) : 0;
  drawRoundedRect(
    buf,
    size,
    size,
    pad,
    pad,
    boxSize,
    boxSize,
    size * radiusRatio,
    PALETTE.creamBg,
    strokeW > 0 ? PALETTE.creamBorder : null,
    strokeW,
  );
  rasterizeEmblem(buf, size, size, shapes, {
    scale: (size / 512) * scaleFactor,
  });
  return encodePng(size, size, buf);
}

function renderFullBleedCardPng(size, shapes, { scaleFactor = 1.05 } = {}) {
  const buf = createBuffer(size, size, [...PALETTE.creamBg, 255]);
  drawRadialGlow(buf, size, size, size * 0.5, size * 0.5, size * 0.55, PALETTE.mint, 0.1);
  rasterizeEmblem(buf, size, size, shapes, {
    scale: (size / 512) * scaleFactor,
  });
  return encodePng(size, size, buf);
}

function renderOgImagePng(shapes) {
  const width = 1200;
  const height = 630;
  const buf = createBuffer(width, height, [13, 20, 17, 255]);

  // Subtle forest gradient sweep + radial ambient emerald glow behind emblem
  for (let y = 0; y < height; y++) {
    const t = y / height;
    const r = Math.round(13 + t * 5);
    const g = Math.round(20 + t * 7);
    const b = Math.round(17 + t * 5);
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = 255;
    }
  }

  drawRadialGlow(buf, width, height, 315, 315, 295, PALETTE.sage, 0.24);
  drawRadialGlow(buf, width, height, 315, 315, 165, PALETTE.mint, 0.14);

  // Subtle warm botanical badge frame behind emblem so #1B3B2B dark stems remain rich & authentic
  drawRoundedRect(
    buf,
    width,
    height,
    130,
    130,
    370,
    370,
    92,
    PALETTE.creamBg,
    PALETTE.sage,
    3,
  );
  rasterizeEmblem(buf, width, height, shapes, {
    targetCenterX: 315,
    targetCenterY: 315,
    scale: (370 / 512) * 1.12,
  });

  // Right column crisp geometric wordmark + tagline
  drawCapsuleText(buf, width, height, "SIDRA", 575, 215, 58, 86, 22, 13, PALETTE.creamText);
  drawRoundedRect(buf, width, height, 575, 336, 128, 6, 3, PALETTE.mint);
  drawCapsuleText(buf, width, height, "LOCAL-FIRST", 575, 376, 18, 28, 9, 4.2, PALETTE.mint);
  drawCapsuleText(buf, width, height, "VISUAL KNOWLEDGE OS", 575, 424, 18, 28, 9, 4.2, PALETTE.mutedText);

  return encodePng(width, height, buf);
}

// ---------- Main Execution ----------

function main() {
  if (!fs.existsSync(SOURCE_SVG_PATH)) {
    throw new Error(`Missing canonical vector source: ${SOURCE_SVG_PATH}`);
  }
  const shapes = loadCanonicalShapes();
  const { logoSvg, faviconSvg, safariSvg } = generateSvgs(shapes);

  const png16 = renderSquircleBadgePng(16, shapes, { scaleFactor: 1.15, radiusRatio: 0.24 });
  const png32 = renderSquircleBadgePng(32, shapes, { scaleFactor: 1.12, radiusRatio: 0.23 });
  const png48 = renderSquircleBadgePng(48, shapes, { scaleFactor: 1.1, radiusRatio: 0.22 });
  const ico = encodeIco([
    { size: 16, png: png16 },
    { size: 32, png: png32 },
    { size: 48, png: png48 },
  ]);

  const outputs = [
    ["logo.svg", Buffer.from(logoSvg, "utf8")],
    ["favicon.svg", Buffer.from(faviconSvg, "utf8")],
    ["safari-pinned-tab.svg", Buffer.from(safariSvg, "utf8")],
    ["favicon-16x16.png", png16],
    ["favicon-32x32.png", png32],
    ["favicon.ico", ico],
    ["apple-touch-icon.png", renderFullBleedCardPng(180, shapes, { scaleFactor: 1.08 })],
    ["pwa-192x192.png", renderSquircleBadgePng(192, shapes, { scaleFactor: 1.1, radiusRatio: 0.22 })],
    ["pwa-512x512.png", renderSquircleBadgePng(512, shapes, { scaleFactor: 1.1, radiusRatio: 0.22 })],
    ["pwa-maskable-192x192.png", renderFullBleedCardPng(192, shapes, { scaleFactor: 0.92 })],
    ["pwa-maskable-512x512.png", renderFullBleedCardPng(512, shapes, { scaleFactor: 0.92 })],
    ["og-image.png", renderOgImagePng(shapes)],
  ];

  let totalBytes = 0;
  for (const [filename, buf] of outputs) {
    const outPath = path.join(PUBLIC_DIR, filename);
    fs.writeFileSync(outPath, buf);
    totalBytes += buf.length;
    console.log(`  ✓ public/${filename.padEnd(28)} ${(buf.length / 1024).toFixed(2)} KB`);
  }
  console.log(`\nGenerated ${outputs.length} brand assets (${(totalBytes / 1024).toFixed(2)} KB total).`);
}

main();
