// Pencil sketch engine for the room.
// Every edge is emitted as fat screen-space line segments (LineSegments2), drawn
// in two passes with a small, seeded jitter, a slight bow and an overshoot at
// the ends, so the room reads as a pencil drawing that is stable between loads.

import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

export const HEX = {
  bg: '#0d0f14',
  bg2: '#141821',
  glass: '#0a0c11',
  ink: '#e7e2d4',
  ink2: '#a9a497',
  ink3: '#6b675e',
  accent: '#f2b544',
  neon: '#ff5a5f',
  screen: '#8fe3c0',
  sky: '#24365e',
  red: '#d9534f',
};

// Fill shades for the occluding solids (slightly lighter than the paper).
export const SHADES = {
  wall: '#12151c',
  wallSide: '#101319',
  floor: '#0f1217',
  ceil: '#0b0d11',
  obj: '#141821',
  objLight: '#181c26',
  objDark: '#0c0e13',
  black: '#060709',
};

const COLORS = Object.fromEntries(Object.entries(HEX).map(([k, v]) => [k, new THREE.Color(v)]));

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;

export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry(seed) {
  let t = seed >>> 0;
  return function () {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// Stroke styles: w = CSS px width, c = colour key, a = alpha.
export const STYLES = {
  heavy: { w: 2.0, c: 'ink', a: 1.0 },
  primary: { w: 1.55, c: 'ink', a: 0.9 },
  secondary: { w: 1.2, c: 'ink', a: 0.78 },
  detail: { w: 1.1, c: 'ink2', a: 0.85 },
  fine: { w: 1.0, c: 'ink2', a: 0.62 },
  faint: { w: 1.0, c: 'ink3', a: 0.7 },
  hatch: { w: 0.9, c: 'ink2', a: 0.26, passes: 1, jitter: 0.004, over: 0.0, bow: 0.006 },
  hatchSoft: { w: 0.9, c: 'ink3', a: 0.4, passes: 1, jitter: 0.004, over: 0.0, bow: 0.006 },
  accent: { w: 1.4, c: 'accent', a: 0.95 },
  accentFine: { w: 1.0, c: 'accent', a: 0.75 },
  neon: { w: 1.3, c: 'neon', a: 0.85 },
  screen: { w: 1.2, c: 'screen', a: 0.85 },
};

function resolveStyle(s) {
  if (!s) return STYLES.primary;
  if (typeof s === 'string') return STYLES[s] || STYLES.primary;
  if (s.style) return { ...(STYLES[s.style] || STYLES.primary), ...s };
  return { ...STYLES.primary, ...s };
}

// ---------------------------------------------------------------------------
// Material: LineMaterial + per-instance width/alpha + tint/dim uniforms.
export class PencilMaterial extends LineMaterial {
  constructor() {
    super({ vertexColors: true, transparent: true, depthWrite: false, worldUnits: false, linewidth: 1 });
    this.isPencilMaterial = true;
    this.uniforms.uTint = { value: new THREE.Color(HEX.accent) };
    this.uniforms.uTintAmt = { value: 0 };
    this.uniforms.uPaper = { value: new THREE.Color(HEX.bg) };
    this.uniforms.uDim = { value: 0 };
    this.vertexShader = this.vertexShader
      .replace('attribute vec3 instanceColorEnd;', 'attribute vec3 instanceColorEnd;\nattribute vec2 instanceStyle;\nvarying float vPAlpha;')
      .replace('void main() {', 'void main() {\n\tvPAlpha = instanceStyle.y;')
      .replace('offset *= linewidth;', 'offset *= linewidth * instanceStyle.x;');
    this.fragmentShader = this.fragmentShader
      .replace(
        'uniform float linewidth;',
        'uniform float linewidth;\nuniform vec3 uTint;\nuniform float uTintAmt;\nuniform vec3 uPaper;\nuniform float uDim;\nvarying float vPAlpha;'
      )
      .replace('float alpha = opacity;', 'float alpha = opacity * vPAlpha;')
      .replace(
        'gl_FragColor = vec4( diffuseColor.rgb, alpha );',
        'diffuseColor.rgb = mix( diffuseColor.rgb, uTint, uTintAmt );\n\t\t\tdiffuseColor.rgb = mix( diffuseColor.rgb, uPaper, uDim );\n\t\t\tgl_FragColor = vec4( diffuseColor.rgb, min( 1.0, alpha * ( 1.0 + uTintAmt * 0.9 ) ) );'
      );
  }
}

export function makeLineMesh(data) {
  if (!data || data.pos.length === 0) return null;
  const g = new LineSegmentsGeometry();
  g.setPositions(data.pos);
  g.setColors(data.col);
  g.setAttribute('instanceStyle', new THREE.InstancedBufferAttribute(new Float32Array(data.sty), 2));
  const m = new PencilMaterial();
  const l = new LineSegments2(g, m);
  l.renderOrder = 2;
  return l;
}

const fillMats = new Map();
export function fillMaterial(shade = 'obj') {
  const key = shade;
  if (!fillMats.has(key)) {
    fillMats.set(
      key,
      new THREE.MeshBasicMaterial({
        color: SHADES[shade] || shade,
        polygonOffset: true,
        polygonOffsetFactor: 1.5,
        polygonOffsetUnits: 2,
        side: THREE.DoubleSide,
      })
    );
  }
  return fillMats.get(key);
}
export function disposeFillMaterials() {
  for (const m of fillMats.values()) m.dispose();
  fillMats.clear();
}

// ---------------------------------------------------------------------------
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();

export class Sketch {
  constructor(name, { quality = 1 } = {}) {
    this.name = name;
    this.rng = mulberry(hashStr(name));
    this.m = new THREE.Matrix4();
    this.stack = [];
    this.pos = [];
    this.col = [];
    this.sty = [];
    this.fills = new Map(); // shade -> geometries
    this.quality = quality;
  }

  // --- transforms ----------------------------------------------------------
  push(pos = [0, 0, 0], rot = [0, 0, 0], scale = 1) {
    this.stack.push(this.m.clone());
    _e.set(rot[0] || 0, rot[1] || 0, rot[2] || 0, rot[3] || 'YXZ');
    _q.setFromEuler(_e);
    if (typeof scale === 'number') _s.set(scale, scale, scale);
    else _s.set(scale[0], scale[1], scale[2]);
    const t = new THREE.Matrix4().compose(new THREE.Vector3(pos[0], pos[1], pos[2] || 0), _q, _s);
    this.m.multiply(t);
    return this;
  }
  pushMatrix(mat) {
    this.stack.push(this.m.clone());
    this.m.multiply(mat);
    return this;
  }
  // Local frame whose +Y points along `dir` (world-ish, in current frame), origin at `from`.
  pushAlong(from, dir) {
    const d = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    return this.pushMatrix(new THREE.Matrix4().compose(new THREE.Vector3(from[0], from[1], from[2]), q, new THREE.Vector3(1, 1, 1)));
  }
  pop() {
    this.m.copy(this.stack.pop());
    return this;
  }
  at(pos, rot, fn) {
    this.push(pos, rot);
    fn(this);
    this.pop();
    return this;
  }
  tp(p) {
    _v.set(p[0], p[1], p[2] || 0).applyMatrix4(this.m);
    return [_v.x, _v.y, _v.z];
  }

  // --- stroke emission -----------------------------------------------------
  _seg(a, b, w, al, c) {
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    this.col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    this.sty.push(w, al);
  }

  _emit(ptsLocal, style, closed = false) {
    if (ptsLocal.length < 2) return this;
    const st = resolveStyle(style);
    const pts = ptsLocal.map((p) => this.tp(p));
    const r = this.rng;
    const c = COLORS[st.c] || COLORS.ink;
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += dist(pts[i - 1], pts[i]);
    if (closed) len += dist(pts[pts.length - 1], pts[0]);
    const passes = st.passes ?? 2;
    const baseJ = st.jitter ?? clamp(0.003 + len * 0.0025, 0.003, 0.009);
    const bowAmp = st.bow ?? clamp(0.004 + len * 0.004, 0.004, 0.012);
    const over = st.over ?? clamp(len * 0.03, 0.006, 0.026);
    const sub = st.sub ?? 0.14;
    for (let p = 0; p < passes; p++) {
      const j = baseJ * (p === 0 ? 0.45 : 1.25);
      const w = st.w * (p === 0 ? 1 : 0.78);
      const a = st.a * (p === 0 ? 1 : 0.42);
      const q = pts.map((v) => [v[0] + (r() * 2 - 1) * j, v[1] + (r() * 2 - 1) * j, v[2] + (r() * 2 - 1) * j]);
      if (closed) {
        const first = q[0].slice();
        // close slightly past the start, like a hand closing a loop
        const d = sub3(q[1], q[0]);
        const dl = Math.hypot(d[0], d[1], d[2]) || 1;
        const o = over * 0.5 * r();
        q.push(first);
        q.push([first[0] + (d[0] / dl) * o, first[1] + (d[1] / dl) * o, first[2] + (d[2] / dl) * o]);
      } else if (over > 0) {
        extend(q, 0, 1, over * (0.25 + r() * 0.75));
        extend(q, q.length - 1, q.length - 2, over * (0.25 + r() * 0.75));
      }
      for (let k = 0; k < q.length - 1; k++) {
        const A = q[k];
        const B = q[k + 1];
        const L = dist(A, B);
        if (L < 1e-6) continue;
        const n = Math.max(1, Math.ceil(L / sub));
        const perp = randPerp(sub3(B, A), r);
        const bow = bowAmp * (r() * 2 - 1) * Math.min(1, L / 0.35 + 0.15);
        let prev = A;
        for (let i = 1; i <= n; i++) {
          const t = i / n;
          const s = Math.sin(Math.PI * t) * bow;
          const P = [A[0] + (B[0] - A[0]) * t + perp[0] * s, A[1] + (B[1] - A[1]) * t + perp[1] * s, A[2] + (B[2] - A[2]) * t + perp[2] * s];
          this._seg(prev, P, w, a, c);
          prev = P;
        }
      }
    }
    return this;
  }

  // Exact, no jitter (used for tiny details like LED bezels or text-ish marks).
  _exact(ptsLocal, style, closed = false) {
    const st = resolveStyle(style);
    const c = COLORS[st.c] || COLORS.ink;
    const pts = ptsLocal.map((p) => this.tp(p));
    if (closed) pts.push(pts[0]);
    for (let i = 0; i < pts.length - 1; i++) this._seg(pts[i], pts[i + 1], st.w, st.a, c);
    return this;
  }

  // --- primitives ----------------------------------------------------------
  line(a, b, s = 'primary') {
    return this._emit([a, b], s);
  }
  lines(pairs, s = 'primary') {
    for (const [a, b] of pairs) this._emit([a, b], s);
    return this;
  }
  poly(pts, s = 'primary', closed = false) {
    return this._emit(pts, s, closed);
  }
  exact(pts, s = 'fine', closed = false) {
    return this._exact(pts, s, closed);
  }
  curve(pts, s = 'primary', { closed = false, per = 6, tension = 0.5 } = {}) {
    const vs = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2] || 0));
    const cv = new THREE.CatmullRomCurve3(vs, closed, 'catmullrom', tension);
    const n = Math.max(2, (pts.length - (closed ? 0 : 1)) * per);
    const out = cv.getPoints(n).map((v) => [v.x, v.y, v.z]);
    if (closed) out.pop();
    return this._emit(out, { ...resolveStyle(s), sub: 1 }, closed);
  }
  ellipse(rx, ry, s = 'primary', { cx = 0, cy = 0, z = 0, seg = 36, arc = TAU, start = 0, plane = 'xy' } = {}) {
    const n = Math.max(4, Math.round((seg * arc) / TAU));
    const out = [];
    const full = Math.abs(arc - TAU) < 1e-6;
    for (let i = 0; i < (full ? n : n + 1); i++) {
      const a = start + (arc * i) / n;
      const x = cx + Math.cos(a) * rx;
      const y = cy + Math.sin(a) * ry;
      out.push(plane === 'xz' ? [x, z, y] : [x, y, z]);
    }
    return this._emit(out, { ...resolveStyle(s), sub: 1 }, full);
  }
  circle(r, s = 'primary', o = {}) {
    return this.ellipse(r, r, s, o);
  }
  rect(w, h, s = 'primary', { cx = 0, cy = 0, z = 0 } = {}) {
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const y0 = cy - h / 2;
    const y1 = cy + h / 2;
    // four separate strokes so corners overshoot like a hand drawing
    this._emit([[x0, y0, z], [x1, y0, z]], s);
    this._emit([[x1, y0, z], [x1, y1, z]], s);
    this._emit([[x1, y1, z], [x0, y1, z]], s);
    this._emit([[x0, y1, z], [x0, y0, z]], s);
    return this;
  }
  // Box edges (12) + optional fill
  box(w, h, d, { pos = [0, 0, 0], rot = [0, 0, 0], s = 'primary', origin = 'center', fill = 'obj', edges = true, back = true } = {}) {
    this.push(pos, rot);
    const oy = origin === 'bottom' ? h / 2 : 0;
    const x = w / 2;
    const y = h / 2;
    const z = d / 2;
    if (edges) {
      const P = (a, b, c) => [a, b + oy, c];
      const E = [
        [P(-x, -y, z), P(x, -y, z)], [P(x, -y, z), P(x, y, z)], [P(x, y, z), P(-x, y, z)], [P(-x, y, z), P(-x, -y, z)],
        [P(-x, y, -z), P(x, y, -z)], [P(-x, y, z), P(-x, y, -z)], [P(x, y, z), P(x, y, -z)],
        [P(-x, -y, z), P(-x, -y, -z)], [P(x, -y, z), P(x, -y, -z)],
      ];
      if (back) E.push([P(-x, -y, -z), P(x, -y, -z)], [P(-x, -y, -z), P(-x, y, -z)], [P(x, -y, -z), P(x, y, -z)]);
      for (const e of E) this._emit(e, s);
    }
    if (fill) {
      const g = new THREE.BoxGeometry(w, h, d);
      if (oy) g.translate(0, oy, 0);
      this.fill(g, fill);
    }
    this.pop();
    return this;
  }
  // Vertical cylinder / cone frustum. Silhouettes drawn at x = ±r (front view).
  cyl(rTop, rBot, h, { pos = [0, 0, 0], rot = [0, 0, 0], s = 'primary', fill = 'obj', seg = 28, top = true, bottom = true, sil = true } = {}) {
    this.push(pos, rot);
    if (top) this.ellipse(rTop, rTop, s, { plane: 'xz', z: h, seg });
    if (bottom) this.ellipse(rBot, rBot, s, { plane: 'xz', z: 0, seg, arc: Math.PI, start: 0 });
    if (bottom) this.ellipse(rBot, rBot, { ...resolveStyle(s), a: resolveStyle(s).a * 0.4 }, { plane: 'xz', z: 0, seg, arc: Math.PI, start: Math.PI });
    if (sil) {
      this._emit([[rBot, 0, 0], [rTop, h, 0]], s);
      this._emit([[-rBot, 0, 0], [-rTop, h, 0]], s);
    }
    if (fill) {
      const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, false);
      g.translate(0, h / 2, 0);
      this.fill(g, fill);
    }
    this.pop();
    return this;
  }
  // Crisp feature edges of any geometry.
  edges(geom, s = 'primary', thresh = 25) {
    const eg = new THREE.EdgesGeometry(geom, thresh);
    const a = eg.attributes.position.array;
    for (let i = 0; i < a.length; i += 6) this._emit([[a[i], a[i + 1], a[i + 2]], [a[i + 3], a[i + 4], a[i + 5]]], s);
    eg.dispose();
    return this;
  }
  fill(geom, shade = 'obj') {
    let g = geom.index ? geom.toNonIndexed() : geom.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    g.clearGroups();
    g.applyMatrix4(this.m);
    if (!this.fills.has(shade)) this.fills.set(shade, []);
    this.fills.get(shade).push(g);
    if (g !== geom) geom.dispose();
    return this;
  }
  // Flat polygon fill in local XY (z = const)
  fillShape(pts2, shade = 'obj', z = 0) {
    const shape = new THREE.Shape(pts2.map((p) => new THREE.Vector2(p[0], p[1])));
    const g = new THREE.ShapeGeometry(shape);
    if (z) g.translate(0, 0, z);
    return this.fill(g, shade);
  }

  // Parallel hatching clipped to a local-XY rectangle.
  hatchRect(w, h, { s = 'hatch', angle = Math.PI / 4, gap = 0.04, cx = 0, cy = 0, z = 0, keep = 1, ragged = 0.15 } = {}) {
    const r = this.rng;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const nx = -dy;
    const ny = dx;
    const half = Math.hypot(w, h) / 2;
    for (let o = -half; o <= half; o += gap * (0.8 + r() * 0.4)) {
      if (r() > keep) continue;
      // line: p = c + n*o + d*t ; clip t so point inside rect
      const px = cx + nx * o;
      const py = cy + ny * o;
      let t0 = -Infinity;
      let t1 = Infinity;
      const clipAxis = (p, d, lo, hi) => {
        if (Math.abs(d) < 1e-9) {
          if (p < lo || p > hi) t0 = Infinity;
          return;
        }
        let a = (lo - p) / d;
        let b = (hi - p) / d;
        if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a);
        t1 = Math.min(t1, b);
      };
      clipAxis(px, dx, cx - w / 2, cx + w / 2);
      clipAxis(py, dy, cy - h / 2, cy + h / 2);
      if (!(t1 > t0)) continue;
      const L = t1 - t0;
      const a0 = t0 + L * ragged * r();
      const a1 = t1 - L * ragged * r();
      if (a1 - a0 < 0.01) continue;
      this._emit([[px + dx * a0, py + dy * a0, z], [px + dx * a1, py + dy * a1, z]], s);
    }
    return this;
  }
  // A patch of short hatch strokes (a pencil "shading" cluster).
  hatchPatch(cx, cy, size, { s = 'hatch', angle = Math.PI / 4, gap = 0.035, z = 0, lenVar = 0.5 } = {}) {
    const r = this.rng;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const nx = -dy;
    const ny = dx;
    const n = Math.max(3, Math.round(size / gap));
    for (let i = 0; i < n; i++) {
      const o = (i / (n - 1) - 0.5) * size;
      const fall = 1 - Math.abs(o) / (size * 0.5);
      const L = size * (0.35 + 0.65 * fall) * (1 - lenVar * 0.5 + r() * lenVar * 0.5);
      const sh = (r() - 0.5) * size * 0.2;
      const px = cx + nx * o + dx * sh;
      const py = cy + ny * o + dy * sh;
      this._emit([[px - (dx * L) / 2, py - (dy * L) / 2, z], [px + (dx * L) / 2, py + (dy * L) / 2, z]], s);
    }
    return this;
  }

  // --- output --------------------------------------------------------------
  data() {
    return { pos: this.pos, col: this.col, sty: this.sty };
  }
  buildLines() {
    return makeLineMesh(this.data());
  }
  // Merge fills into meshes (one per shade). Returns array of meshes.
  buildFills(merge) {
    const out = [];
    for (const [shade, geoms] of this.fills) {
      if (!geoms.length) continue;
      const g = merge(geoms);
      for (const x of geoms) if (x !== g) x.dispose();
      const mesh = new THREE.Mesh(g, fillMaterial(shade));
      mesh.renderOrder = 0;
      out.push(mesh);
    }
    return out;
  }
}

function dist(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
function sub3(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function extend(q, i, j, amt) {
  const d = sub3(q[i], q[j]);
  const l = Math.hypot(d[0], d[1], d[2]);
  if (l < 1e-6) return;
  q[i] = [q[i][0] + (d[0] / l) * amt, q[i][1] + (d[1] / l) * amt, q[i][2] + (d[2] / l) * amt];
}
function randPerp(d, r) {
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  const u = [d[0] / l, d[1] / l, d[2] / l];
  let v = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1];
  const dot = v[0] * u[0] + v[1] * u[1] + v[2] * u[2];
  v = [v[0] - u[0] * dot, v[1] - u[1] * dot, v[2] - u[2] * dot];
  const vl = Math.hypot(v[0], v[1], v[2]);
  if (vl < 1e-6) return [u[1], -u[0], 0];
  return [v[0] / vl, v[1] / vl, v[2] / vl];
}

// ---------------------------------------------------------------------------
// 2D canvas pencil (for textures)
export function canvasPen(ctx, seed = 1) {
  const r = mulberry(seed);
  const pen = {
    r,
    line(x1, y1, x2, y2, o = {}) {
      return pen.poly([[x1, y1], [x2, y2]], o);
    },
    poly(pts, { w = 2, color = HEX.ink, alpha = 0.9, passes = 2, jitter = 1.2, bow = 1.2, closed = false, over = 3 } = {}) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = color;
      for (let p = 0; p < passes; p++) {
        const j = jitter * (p === 0 ? 0.5 : 1.3);
        ctx.globalAlpha = alpha * (p === 0 ? 1 : 0.4);
        ctx.lineWidth = w * (p === 0 ? 1 : 0.75);
        const q = pts.map(([x, y]) => [x + (r() * 2 - 1) * j, y + (r() * 2 - 1) * j]);
        if (closed) q.push([q[0][0] + (r() - 0.5) * 2, q[0][1] + (r() - 0.5) * 2]);
        else if (q.length >= 2 && over) {
          ext2(q, 0, 1, over * r());
          ext2(q, q.length - 1, q.length - 2, over * r());
        }
        ctx.beginPath();
        ctx.moveTo(q[0][0], q[0][1]);
        for (let i = 1; i < q.length; i++) {
          const [ax, ay] = q[i - 1];
          const [bx, by] = q[i];
          const L = Math.hypot(bx - ax, by - ay);
          const b = (r() * 2 - 1) * bow * Math.min(1, L / 80);
          const mx = (ax + bx) / 2 - ((by - ay) / (L || 1)) * b;
          const my = (ay + by) / 2 + ((bx - ax) / (L || 1)) * b;
          ctx.quadraticCurveTo(mx, my, bx, by);
        }
        ctx.stroke();
      }
      ctx.restore();
      return pen;
    },
    rect(x, y, w, h, o = {}) {
      pen.poly([[x, y], [x + w, y]], o);
      pen.poly([[x + w, y], [x + w, y + h]], o);
      pen.poly([[x + w, y + h], [x, y + h]], o);
      pen.poly([[x, y + h], [x, y]], o);
      return pen;
    },
    circle(cx, cy, rad, o = {}) {
      const n = Math.max(12, Math.round(rad / 2));
      const pts = [];
      const a0 = r() * TAU;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * TAU;
        pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
      }
      return pen.poly(pts, { ...o, closed: true, bow: 0 });
    },
    smooth(pts, o = {}) {
      // catmull-rom through points
      const out = [];
      const P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
        for (let t = 0; t < 1; t += 0.2) {
          const t2 = t * t, t3 = t2 * t;
          out.push([
            0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
            0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
          ]);
        }
      }
      out.push(pts[pts.length - 1]);
      return pen.poly(out, { ...o, bow: 0 });
    },
    hatch(x, y, w, h, { angle = Math.PI / 4, gap = 8, ...o } = {}) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const nx = -dy, ny = dx;
      const cx = x + w / 2, cy = y + h / 2;
      const half = Math.hypot(w, h) / 2;
      for (let s = -half; s <= half; s += gap * (0.8 + r() * 0.4)) {
        const px = cx + nx * s, py = cy + ny * s;
        pen.line(px - dx * half, py - dy * half, px + dx * half, py + dy * half, { passes: 1, w: 1, alpha: 0.25, ...o });
      }
      ctx.restore();
      return pen;
    },
  };
  return pen;
}
function ext2(q, i, j, amt) {
  const dx = q[i][0] - q[j][0];
  const dy = q[i][1] - q[j][1];
  const l = Math.hypot(dx, dy);
  if (l < 1e-6) return;
  q[i] = [q[i][0] + (dx / l) * amt, q[i][1] + (dy / l) * amt];
}
