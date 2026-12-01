/**
 * Deterministic SVG & Lottie JSON compiler for the Sidra organic growth loader.
 * Geometry calibrated directly against the 5-arm spiral bidara reference emblem.
 *
 * Outputs:
 *   - public/animations/sidra-loader.svg  (semantic <g id="stems"> + <g id="leaves">)
 *   - public/animations/sidra-loader.json (Lottie v5.9.0, 60fps, 144f / 2.4s, < 40 KB)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const OUT_DIR = path.join(ROOT, "public", "animations");

const CANVAS = 512;
const CENTER = 256;
const FPS = 60;
const TOTAL_FRAMES = 144; // 2.40s @ 60fps

const COLORS = {
  stem: "#1B3B2B",
  forest: "#1E4D36",
  sage: "#438D68",
  mint: "#76C893",
};

const round1 = (n) => Math.round(n * 10) / 10;
const round2 = round1;
const round3 = (n) => Math.round(n * 1000) / 1000;

function hexToLottieRgba(hex) {
  const raw = hex.replace("#", "");
  const r = parseInt(raw.slice(0, 2), 16) / 255;
  const g = parseInt(raw.slice(2, 4), 16) / 255;
  const b = parseInt(raw.slice(4, 6), 16) / 255;
  return [round3(r), round3(g), round3(b), 1];
}

function rotatePoint(pt, deg, cx = CENTER, cy = CENTER) {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = pt[0] - cx;
  const dy = pt[1] - cy;
  return [round2(cx + dx * cos - dy * sin), round2(cy + dx * sin + dy * cos)];
}

function evalCubic(c, t) {
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  const uuu = uu * u;
  const ttt = tt * t;
  const x = uuu * c[0][0] + 3 * uu * t * c[1][0] + 3 * u * tt * c[2][0] + ttt * c[3][0];
  const y = uuu * c[0][1] + 3 * uu * t * c[1][1] + 3 * u * tt * c[2][1] + ttt * c[3][1];
  return [x, y];
}

function evalCubicTangent(c, t) {
  const u = 1 - t;
  const dx =
    3 * u * u * (c[1][0] - c[0][0]) +
    6 * u * t * (c[2][0] - c[1][0]) +
    3 * t * t * (c[3][0] - c[2][0]);
  const dy =
    3 * u * u * (c[1][1] - c[0][1]) +
    6 * u * t * (c[2][1] - c[1][1]) +
    3 * t * t * (c[3][1] - c[2][1]);
  const len = Math.hypot(dx, dy) || 1;
  return [dx / len, dy / len];
}

/**
 * Arc-length lookup across a multi-segment cubic Bezier chain.
 */
function samplePolylineArcLength(cubics, stepsPerSeg = 60) {
  const table = [];
  let totalLen = 0;
  let prev = evalCubic(cubics[0], 0);
  table.push({ s: 0, segIdx: 0, t: 0, pt: prev, tan: evalCubicTangent(cubics[0], 0) });

  for (let segIdx = 0; segIdx < cubics.length; segIdx++) {
    const seg = cubics[segIdx];
    for (let k = 1; k <= stepsPerSeg; k++) {
      const t = k / stepsPerSeg;
      const pt = evalCubic(seg, t);
      totalLen += Math.hypot(pt[0] - prev[0], pt[1] - prev[1]);
      table.push({ s: totalLen, segIdx, t, pt, tan: evalCubicTangent(seg, t) });
      prev = pt;
    }
  }
  return { table, totalLen };
}

function evalAtArcFraction(arcData, u) {
  const target = Math.max(0, Math.min(1, u)) * arcData.totalLen;
  const { table } = arcData;
  let lo = 0;
  let hi = table.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (table[mid].s < target) lo = mid;
    else hi = mid;
  }
  const a = table[lo];
  const b = table[hi];
  const span = b.s - a.s || 1;
  const alpha = Math.max(0, Math.min(1, (target - a.s) / span));
  const pt = [a.pt[0] + (b.pt[0] - a.pt[0]) * alpha, a.pt[1] + (b.pt[1] - a.pt[1]) * alpha];
  const tx = a.tan[0] + (b.tan[0] - a.tan[0]) * alpha;
  const ty = a.tan[1] + (b.tan[1] - a.tan[1]) * alpha;
  const tLen = Math.hypot(tx, ty) || 1;
  return { pt, tan: [tx / tLen, ty / tLen] };
}

/**
 * Convert an open point list into smooth cubic Beziers via Catmull-Rom tangents.
 */
function pointsToSmoothCubics(pts) {
  const n = pts.length;
  const cubics = [];
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];

    const c1 = [round2(p1[0] + (p2[0] - p0[0]) / 6), round2(p1[1] + (p2[1] - p0[1]) / 6)];
    const c2 = [round2(p2[0] - (p3[0] - p1[0]) / 6), round2(p2[1] - (p3[1] - p1[1]) / 6)];
    cubics.push([
      [round2(p1[0]), round2(p1[1])],
      c1,
      c2,
      [round2(p2[0]), round2(p2[1])],
    ]);
  }
  return cubics;
}

/**
 * Build a continuous, razor-tipped calligraphic tapered polygon (closed cubic Bezier loop)
 * from a centerline cubic chain and an analytic half-width profile `halfWidthFn(u)`.
 */
function buildTaperedSilhouette(cubics, halfWidthFn, samples = 6) {
  const arc = samplePolylineArcLength(cubics);
  const leftPts = [];
  const rightPts = [];

  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const { pt, tan } = evalAtArcFraction(arc, u);
    const r = halfWidthFn(u);
    // Left normal in screen coordinates (+x right, +y down) is (tan.y, -tan.x)
    const nx = tan[1];
    const ny = -tan[0];
    leftPts.push([pt[0] + nx * r, pt[1] + ny * r]);
    rightPts.push([pt[0] - nx * r, pt[1] - ny * r]);
  }

  const tip = evalAtArcFraction(arc, 1).pt;
  leftPts[samples] = tip;
  rightPts[samples] = tip;

  const leftCubics = pointsToSmoothCubics(leftPts);
  const rightCubics = pointsToSmoothCubics([...rightPts].reverse());

  // Close the base smoothly behind the start point with a gentle rounded cap
  const start = evalAtArcFraction(arc, 0);
  const r0 = halfWidthFn(0);
  const backOffset = r0 * 0.65;
  const rStart = rightPts[0];
  const lStart = leftPts[0];
  const baseCap = [
    [round2(rStart[0]), round2(rStart[1])],
    [round2(rStart[0] - start.tan[0] * backOffset), round2(rStart[1] - start.tan[1] * backOffset)],
    [round2(lStart[0] - start.tan[0] * backOffset), round2(lStart[1] - start.tan[1] * backOffset)],
    [round2(lStart[0]), round2(lStart[1])],
  ];

  return [...leftCubics, ...rightCubics, baseCap];
}

/**
 * Extend the end of an open cubic chain along its final tangent so a butt-capped
 * Trim-Path matte cleanly reveals 100% of the pointed calligraphic tip without clipping.
 */
function extendEndCubic(cubics, extraPx = 6) {
  const last = cubics[cubics.length - 1];
  const endPt = last[3];
  const [tx, ty] = evalCubicTangent(last, 1);
  const extPt = [round2(endPt[0] + tx * extraPx), round2(endPt[1] + ty * extraPx)];
  const extSeg = [
    [round2(endPt[0]), round2(endPt[1])],
    [round2(endPt[0] + tx * (extraPx * 0.33)), round2(endPt[1] + ty * (extraPx * 0.33))],
    [round2(endPt[0] + tx * (extraPx * 0.66)), round2(endPt[1] + ty * (extraPx * 0.66))],
    extPt,
  ];
  return [...cubics, extSeg];
}

function cubicsToLottieShape(cubics, closed = false) {
  const v = [[round2(cubics[0][0][0]), round2(cubics[0][0][1])]];
  const i = [[0, 0]];
  const o = [];

  for (let idx = 0; idx < cubics.length; idx++) {
    const seg = cubics[idx];
    const p0 = seg[0];
    const p1 = seg[1];
    const p2 = seg[2];
    const p3 = seg[3];
    o.push([round2(p1[0] - p0[0]), round2(p1[1] - p0[1])]);
    if (idx < cubics.length - 1 || !closed) {
      v.push([round2(p3[0]), round2(p3[1])]);
      i.push([round2(p2[0] - p3[0]), round2(p2[1] - p3[1])]);
    } else {
      i[0] = [round2(p2[0] - p3[0]), round2(p2[1] - p3[1])];
    }
  }
  if (!closed) {
    o.push([0, 0]);
  }
  return { c: closed, v, i, o };
}

function cubicsToSvgPath(cubics, closed = false) {
  let d = `M${round2(cubics[0][0][0])} ${round2(cubics[0][0][1])}`;
  for (const seg of cubics) {
    d += ` C${round2(seg[1][0])} ${round2(seg[1][1])} ${round2(seg[2][0])} ${round2(seg[2][1])} ${round2(seg[3][0])} ${round2(seg[3][1])}`;
  }
  return closed ? `${d} Z` : d;
}

/**
 * Sculpted pointed ovate bidara leaf anchored strictly at its base pivot (0, 0),
 * extending along +X to (length, 0) with subtle organic curvature.
 */
function buildLeafCubics(length, halfWidth, curve = 0) {
  const upper = [
    [0, 0],
    [round2(length * 0.27), round2(-halfWidth * 1.46 + curve)],
    [round2(length * 0.67), round2(-halfWidth * 1.18 + curve)],
    [round2(length), 0],
  ];
  const lower = [
    [round2(length), 0],
    [round2(length * 0.67), round2(halfWidth * 1.18 + curve)],
    [round2(length * 0.27), round2(halfWidth * 1.46 + curve)],
    [0, 0],
  ];
  return [upper, lower];
}

// ---------- Calibrated Master Arm 0 Geometry (12 o'clock spiral arm in 512x512) ----------

// Main spiral stem centerline: sweeps left from center -> arcs through fork (260, 154) -> sharp tip (253, 92)
const MAIN_SEG_1 = [
  [256, 256],
  [238, 228],
  [239, 186],
  [260, 154],
];
const MAIN_SEG_2 = [
  [260, 154],
  [268, 141.8],
  [266, 114],
  [253, 92],
];

// Secondary sub-branch emerging smoothly out of the main stem fork (258, 156) -> sharp tip (317, 129)
const SUB_SEG = [
  [258, 156],
  [272, 141],
  [294, 131],
  [317, 129],
];

// Continuous calligraphic half-width profiles calibrated to the reference logo
const mainHalfWidth = (u) => Math.max(0, 7.3 * (1 - 0.3 * u - 0.7 * Math.pow(u, 2.4)));
const subHalfWidth = (u) => Math.max(0, 4.2 * (1 - 0.35 * u - 0.65 * Math.pow(u, 1.9)));

// 6 leaves on Arm 0 calibrated to measured reference positions, angles, proportions, and crisp air-gaps
const MASTER_LEAVES = [
  {
    id: "inner-main-sage",
    ring: 1,
    origin: [249, 151],
    angle: -148,
    unfurlDelta: 9,
    length: 43,
    halfWidth: 14.5,
    curve: -2.2,
    color: COLORS.sage,
  },
  {
    id: "inner-sub-sage",
    ring: 1,
    origin: [270, 169],
    angle: -11,
    unfurlDelta: -9,
    length: 46,
    halfWidth: 14.5,
    curve: 2.4,
    color: COLORS.sage,
  },
  {
    id: "outer-main-forest",
    ring: 2,
    origin: [250, 113],
    angle: -136,
    unfurlDelta: 10,
    length: 48,
    halfWidth: 16,
    curve: -2.0,
    color: COLORS.forest,
  },
  {
    id: "upper-sub-mint",
    ring: 2,
    origin: [292, 126],
    angle: -65,
    unfurlDelta: 10,
    length: 46,
    halfWidth: 14.5,
    curve: -2.2,
    color: COLORS.mint,
  },
  {
    id: "outer-sub-sage",
    ring: 3,
    origin: [314, 139],
    angle: 17,
    unfurlDelta: -9,
    length: 39,
    halfWidth: 12.8,
    curve: 1.8,
    color: COLORS.sage,
  },
  {
    id: "tip-sub-mint",
    ring: 4,
    origin: [317, 128],
    angle: -27,
    unfurlDelta: 8,
    length: 47,
    halfWidth: 14.5,
    curve: -2.0,
    color: COLORS.mint,
  },
];

// Build rotated geometry for all 5 arms (0, 72, 144, 216, 288 deg)
const ARM_COUNT = 5;
const masterMainSilhouette = buildTaperedSilhouette([MAIN_SEG_1, MAIN_SEG_2], mainHalfWidth, 5);
const masterSubSilhouette = buildTaperedSilhouette([SUB_SEG], subHalfWidth, 3);
const masterMainMatte = extendEndCubic([MAIN_SEG_1, MAIN_SEG_2], 6);
const masterSubMatte = extendEndCubic([SUB_SEG], 6);

const arms = [];
for (let k = 0; k < ARM_COUNT; k++) {
  const deg = k * 72;
  const rotCubics = (list) => list.map((seg) => seg.map((p) => rotatePoint(p, deg)));
  const leaves = MASTER_LEAVES.map((leaf) => ({
    ...leaf,
    armIndex: k,
    origin: rotatePoint(leaf.origin, deg),
    angle: round2(leaf.angle + deg),
  }));
  arms.push({
    armIndex: k,
    deg,
    mainCenterline: rotCubics([MAIN_SEG_1, MAIN_SEG_2]),
    subCenterline: rotCubics([SUB_SEG]),
    mainSilhouette: rotCubics(masterMainSilhouette),
    subSilhouette: rotCubics(masterSubSilhouette),
    mainMatte: rotCubics(masterMainMatte),
    subMatte: rotCubics(masterSubMatte),
    leaves,
  });
}

// ---------- 1. Generate Semantic SVG (`public/animations/sidra-loader.svg`) ----------

function buildSvg() {
  const stemElements = [
    `    <circle id="center-hub" cx="${CENTER}" cy="${CENTER}" r="8.5" fill="${COLORS.stem}" />`,
  ];

  for (const arm of arms) {
    const num = arm.armIndex + 1;
    stemElements.push(
      `    <path id="stem-main-${num}" data-centerline="${cubicsToSvgPath(arm.mainCenterline)}" d="${cubicsToSvgPath(arm.mainSilhouette, true)}" fill="${COLORS.stem}" />`
    );
    stemElements.push(
      `    <path id="stem-sub-${num}" data-centerline="${cubicsToSvgPath(arm.subCenterline)}" d="${cubicsToSvgPath(arm.subSilhouette, true)}" fill="${COLORS.stem}" />`
    );
  }

  const orderedLeaves = arms
    .flatMap((a) => a.leaves)
    .sort((a, b) => a.ring - b.ring || a.armIndex - b.armIndex);

  const leafElements = orderedLeaves.map((leaf, idx) => {
    const cubics = buildLeafCubics(leaf.length, leaf.halfWidth, leaf.curve);
    const d = cubicsToSvgPath(cubics, true);
    const [ox, oy] = leaf.origin;
    return `    <path id="leaf-${idx + 1}" data-ring="${leaf.ring}" data-arm="${leaf.armIndex + 1}" data-origin="${ox} ${oy}" d="${d}" fill="${leaf.color}" transform="translate(${ox} ${oy}) rotate(${leaf.angle})" />`;
  });

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CANVAS} ${CANVAS}" width="${CANVAS}" height="${CANVAS}" fill="none">`,
    `  <g id="stems">`,
    ...stemElements,
    `  </g>`,
    `  <g id="leaves">`,
    ...leafElements,
    `  </g>`,
    `</svg>`,
    "",
  ].join("\n");
}

// ---------- 2. Generate Lottie JSON v5.9.0 (`public/animations/sidra-loader.json`) ----------

const staticProp = (k) => ({ a: 0, k });
const shortProp = (k) => ({ k });

function kfScalar(keyframes) {
  return {
    a: 1,
    k: keyframes.map((kf, idx) => {
      if (idx === keyframes.length - 1) return { t: kf.t, s: [kf.v] };
      if (kf.h) return { t: kf.t, s: [kf.v], h: 1 };
      const o = kf.o || [0.33, 0];
      const i = kf.i || [0.67, 1];
      return { t: kf.t, s: [kf.v], o: { x: [o[0]], y: [o[1]] }, i: { x: [i[0]], y: [i[1]] } };
    }),
  };
}

function kfScale(keyframes) {
  return {
    a: 1,
    k: keyframes.map((kf, idx) => {
      const sVal = [kf.s[0], kf.s[1], 100];
      if (idx === keyframes.length - 1) return { t: kf.t, s: sVal };
      if (kf.h) return { t: kf.t, s: sVal, h: 1 };
      const o = kf.o || [0.33, 0];
      const i = kf.i || [0.67, 1];
      return { t: kf.t, s: sVal, o: { x: [o[0]], y: [o[1]] }, i: { x: [i[0]], y: [i[1]] } };
    }),
  };
}

function makeTransform({ a, p, s, r, o } = {}) {
  return {
    o: o ?? shortProp(100),
    r: r ?? shortProp(0),
    p: p ?? staticProp([0, 0, 0]),
    a: a ?? staticProp([0, 0, 0]),
    s: s ?? staticProp([100, 100, 100]),
  };
}

function makeIdentityGroupTransform() {
  return {
    ty: "tr",
    p: shortProp([0, 0]),
    a: shortProp([0, 0]),
    s: shortProp([100, 100]),
    r: shortProp(0),
    o: shortProp(100),
  };
}

function makeFillGroup(shapeObj, colorHex) {
  return {
    ty: "gr",
    it: [
      { ty: "sh", ks: shortProp(shapeObj) },
      { ty: "fl", c: shortProp(hexToLottieRgba(colorHex)), o: shortProp(100), r: 1 },
      makeIdentityGroupTransform(),
    ],
  };
}

function makeMatteStrokeGroup(shapeObj, strokeWidth, endKeyframes) {
  return {
    ty: "gr",
    it: [
      { ty: "sh", ks: shortProp(shapeObj) },
      {
        ty: "tm",
        s: shortProp(0),
        e: kfScalar(endKeyframes),
        o: shortProp(0),
        m: 1,
      },
      {
        ty: "st",
        c: shortProp([1, 1, 1, 1]),
        o: shortProp(100),
        w: shortProp(strokeWidth),
        lc: 1, // butt cap => zero bleed at e=0 and crisp directional reveal
        lj: 2,
      },
      makeIdentityGroupTransform(),
    ],
  };
}

function buildLottie() {
  const layers = [];
  let indCounter = 1;

  // 1. Parent Null Layer (ind: 1) — silky botanical breath & slow organic rotational drift
  const parentInd = indCounter++;
  layers.push({
    ind: parentInd,
    ty: 3,
    nm: "root",
    ks: makeTransform({
      a: staticProp([CENTER, CENTER, 0]),
      p: staticProp([CENTER, CENTER, 0]),
      s: kfScale([
        { t: 96, s: [100, 100], o: [0.45, 0], i: [0.55, 1] },
        { t: 108, s: [103, 103], o: [0.45, 0], i: [0.55, 1] },
        { t: 120, s: [100, 100] },
      ]),
      r: kfScalar([
        { t: 0, v: 0, o: [0.42, 0], i: [0.58, 1] },
        { t: 106, v: 5, o: [0.45, 0], i: [0.55, 1] },
        { t: TOTAL_FRAMES, v: 0 },
      ]),
    }),
    ip: 0,
    op: TOTAL_FRAMES,
    st: 0,
  });

  // Leaf choreography:
  // Sprout 25%..75% (f: 36..106) via exact cubic-bezier(0.34, 1.56, 0.64, 1) + subtle unfurl rotation
  // Reverse retract 77%..91% (f: 111..131) outer rings -> inner rings
  const ringGrowStart = { 1: 36, 2: 50, 3: 65, 4: 80 };
  const ringRetractStart = { 4: 111, 3: 114, 2: 117, 1: 120 };

  const orderedLeaves = arms
    .flatMap((a) => a.leaves)
    .sort((a, b) => b.ring - a.ring || a.armIndex - b.armIndex);

  // 2. 30 Leaf Layers anchored strictly at (0,0) base pivot
  for (const leaf of orderedLeaves) {
    const t0 = ringGrowStart[leaf.ring] + leaf.armIndex * 1.2;
    const tSettle = round2(t0 + 20); // max = 80 + 4.8 + 20 = 104.8 (< 108)
    const tRet0 = ringRetractStart[leaf.ring] + leaf.armIndex * 0.5;
    const tRet1 = round2(tRet0 + 10); // max = 132

    const cubics = buildLeafCubics(leaf.length, leaf.halfWidth, leaf.curve);
    const shapeObj = cubicsToLottieShape(cubics, true);

    layers.push({
      ind: indCounter++,
      ty: 4,
      nm: `leaf-r${leaf.ring}-a${leaf.armIndex + 1}`,
      parent: parentInd,
      ks: makeTransform({
        a: staticProp([0, 0, 0]),
        p: staticProp([leaf.origin[0], leaf.origin[1], 0]),
        r: kfScalar([
          { t: round2(t0), v: round2(leaf.angle + leaf.unfurlDelta), o: [0.22, 1], i: [0.36, 1] },
          { t: tSettle, v: leaf.angle },
        ]),
        s: kfScale([
          { t: round2(t0), s: [0, 0], o: [0.34, 1.56], i: [0.64, 1] },
          { t: tSettle, s: [100, 100], h: 1 },
          { t: round2(tRet0), s: [100, 100], o: [0.55, 0], i: [0.75, 1] },
          { t: tRet1, s: [0, 0] },
        ]),
      }),
      shapes: [makeFillGroup(shapeObj, leaf.color)],
      ip: 0,
      op: TOTAL_FRAMES,
      st: 0,
    });
  }

  // 3. 5 Secondary Sub-Branches: Alpha Track Matte (Trim Paths) + Continuous Calligraphic Taper Fill
  for (const arm of arms) {
    const delay = arm.armIndex * 1.2;
    const startF = round2(19 + delay);
    const endF = round2(59 + delay); // finishes cleanly within 0..45% (<= f65)
    const ret0 = round2(115 + arm.armIndex * 0.5);
    const ret1 = round2(131 + arm.armIndex * 0.5);

    const matteShape = cubicsToLottieShape(arm.subMatte, false);
    const fillShape = cubicsToLottieShape(arm.subSilhouette, true);

    // Matte layer (td: 1) with native Trim Paths
    layers.push({
      ind: indCounter++,
      ty: 4,
      nm: `stem-sub-${arm.armIndex + 1}`,
      parent: parentInd,
      td: 1,
      ks: makeTransform(),
      shapes: [
        makeMatteStrokeGroup(matteShape, 14, [
          { t: startF, v: 0, o: [0.16, 1], i: [0.3, 1] },
          { t: endF, v: 100, h: 1 },
          { t: ret0, v: 100, o: [0.55, 0], i: [0.75, 1] },
          { t: ret1, v: 0 },
        ]),
      ],
      ip: 0,
      op: TOTAL_FRAMES,
      st: 0,
    });

    // Calligraphic tapered fill layer (tt: 1 alpha matte)
    layers.push({
      ind: indCounter++,
      ty: 4,
      nm: `taper-sub-${arm.armIndex + 1}`,
      parent: parentInd,
      tt: 1,
      ks: makeTransform(),
      shapes: [makeFillGroup(fillShape, COLORS.stem)],
      ip: 0,
      op: TOTAL_FRAMES,
      st: 0,
    });
  }

  // 4. 5 Main Curved Spiral Stems: Alpha Track Matte (Trim Paths) + Continuous Calligraphic Taper Fill
  for (const arm of arms) {
    const delay = arm.armIndex * 1.2;
    const endF = round2(52 + delay); // finishes ~39%
    const ret0 = round2(119 + arm.armIndex * 0.5);
    const ret1 = round2(139 + arm.armIndex * 0.4); // finishes by f141

    const matteShape = cubicsToLottieShape(arm.mainMatte, false);
    const fillShape = cubicsToLottieShape(arm.mainSilhouette, true);

    // Matte layer (td: 1) with native Trim Paths
    layers.push({
      ind: indCounter++,
      ty: 4,
      nm: `stem-main-${arm.armIndex + 1}`,
      parent: parentInd,
      td: 1,
      ks: makeTransform(),
      shapes: [
        makeMatteStrokeGroup(matteShape, 22, [
          { t: round2(delay), v: 0, o: [0.16, 1], i: [0.3, 1] },
          { t: endF, v: 100, h: 1 },
          { t: ret0, v: 100, o: [0.55, 0], i: [0.75, 1] },
          { t: ret1, v: 0 },
        ]),
      ],
      ip: 0,
      op: TOTAL_FRAMES,
      st: 0,
    });

    // Calligraphic tapered fill layer (tt: 1 alpha matte)
    layers.push({
      ind: indCounter++,
      ty: 4,
      nm: `taper-main-${arm.armIndex + 1}`,
      parent: parentInd,
      tt: 1,
      ks: makeTransform(),
      shapes: [makeFillGroup(fillShape, COLORS.stem)],
      ip: 0,
      op: TOTAL_FRAMES,
      st: 0,
    });
  }

  // 5. Central Seed Hub Layer (organic seed pulse at loop seam)
  layers.push({
    ind: indCounter++,
    ty: 4,
    nm: "hub",
    parent: parentInd,
    ks: makeTransform({
      a: staticProp([0, 0, 0]),
      p: staticProp([CENTER, CENTER, 0]),
      s: kfScale([
        { t: 0, s: [32, 32], o: [0.22, 1], i: [0.36, 1] },
        { t: 10, s: [104, 104], o: [0.42, 0], i: [0.58, 1] },
        { t: 18, s: [100, 100], h: 1 },
        { t: 132, s: [100, 100], o: [0.55, 0], i: [0.75, 1] },
        { t: TOTAL_FRAMES, s: [32, 32] },
      ]),
    }),
    shapes: [
      {
        ty: "gr",
        it: [
          { d: 1, ty: "el", s: shortProp([18, 18]), p: shortProp([0, 0]) },
          { ty: "fl", c: shortProp(hexToLottieRgba(COLORS.stem)), o: shortProp(100), r: 1 },
          makeIdentityGroupTransform(),
        ],
      },
    ],
    ip: 0,
    op: TOTAL_FRAMES,
    st: 0,
  });

  return {
    v: "5.9.0",
    fr: FPS,
    ip: 0,
    op: TOTAL_FRAMES,
    w: CANVAS,
    h: CANVAS,
    nm: "sidra-loader",
    ddd: 0,
    assets: [],
    layers,
  };
}

fs.mkdirSync(OUT_DIR, { recursive: true });

const svgPath = path.join(OUT_DIR, "sidra-loader.svg");
const lottiePath = path.join(OUT_DIR, "sidra-loader.json");

const svgContent = buildSvg();
const lottieJson = JSON.stringify(buildLottie());

fs.writeFileSync(svgPath, svgContent, "utf8");
fs.writeFileSync(lottiePath, lottieJson, "utf8");

console.log(`Generated ${svgPath} (${Buffer.byteLength(svgContent)} bytes)`);
console.log(`Generated ${lottiePath} (${Buffer.byteLength(lottieJson)} bytes)`);
