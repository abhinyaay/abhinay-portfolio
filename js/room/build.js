// Builds the pencil-drawn room: shell, hotspot objects and set dressing.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Sketch, HEX, TAU, fillMaterial, mulberry } from './sketch.js';
import * as TX from './textures.js';

export const ROOM = { x0: -4.5, x1: 4.5, z0: -2.5, z1: 1.6, h: 3.1 };
const DY = 0.76; // desk top
const PI = Math.PI;

export function buildScene({ data, glowTex, poolTex }) {
  const root = new THREE.Group();
  root.name = 'room';
  const hitGroup = new THREE.Group();
  root.add(hitGroup);
  const staticFills = new Map();
  const staticMats = [];
  const allPlanes = []; // { mesh, id, base }
  const glows = []; // { obj, base, kind }
  const textures = [];
  const hot = new Map();
  const props = new Map(); // clickable dressing (lamp, fan): no panel, just a reaction
  const propHits = [];
  const anim = {};
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  // ---------------------------------------------------------------- helpers
  function addSketch(sk, { id = null, parent = root, fills = 'static' } = {}) {
    const lines = sk.buildLines();
    if (lines) {
      parent.add(lines);
      if (id) (hot.get(id) || props.get(id)).mats.push(lines.material);
      else staticMats.push(lines.material);
    }
    if (fills === 'static') {
      for (const [shade, gs] of sk.fills) {
        if (!staticFills.has(shade)) staticFills.set(shade, []);
        staticFills.get(shade).push(...gs);
      }
    } else {
      for (const m of sk.buildFills(mergeGeometries)) parent.add(m);
    }
    return lines;
  }
  function reg(id, label, spec) {
    hot.set(id, { id, label, mats: [], planes: [], hits: [], ...spec });
  }
  function hit(id, center, size, rotY = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), hitMat);
    m.position.set(center[0], center[1], center[2]);
    m.rotation.y = rotY;
    m.userData.id = id;
    hitGroup.add(m);
    if (hot.has(id)) hot.get(id).hits.push(m);
    return m;
  }
  function prop(id, anchor, center) {
    props.set(id, { id, mats: [], anchor, center, tint: 0 });
  }
  function propHit(id, center, size, parent = root) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), hitMat);
    m.position.set(center[0], center[1], center[2]);
    m.userData.prop = id;
    parent.add(m);
    propHits.push(m);
    return m;
  }
  function tex(api) {
    textures.push(api);
    return api;
  }
  function plane(api, w, h, { pos = [0, 0, 0], rot = [0, 0, 0], parent = root, id = null, additive = false, transparent = false, opacity = 1, color = 0xffffff, order = 1, uv = null } = {}) {
    const mat = new THREE.MeshBasicMaterial({
      map: api.tex || api,
      color,
      transparent: transparent || additive,
      opacity,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: !(additive || transparent),
      toneMapped: false,
    });
    const geo = new THREE.PlaneGeometry(w, h);
    if (uv) {
      const at = geo.attributes.uv;
      for (let i = 0; i < at.count; i++) at.setXY(i, uv[0] + at.getX(i) * uv[2], uv[1] + at.getY(i) * uv[3]);
    }
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0, 'YXZ');
    m.renderOrder = order;
    parent.add(m);
    const entry = { mesh: m, id, base: mat.color.clone(), additive };
    allPlanes.push(entry);
    m.userData.plane = entry;
    if (id && hot.has(id)) hot.get(id).planes.push(m);
    return m;
  }
  function glow(color, scale, pos, { opacity = 1, parent = root, kind = 'misc', sx = null } = {}) {
    const m = new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity, toneMapped: false });
    const s = new THREE.Sprite(m);
    s.scale.set(sx || scale, scale, 1);
    s.position.set(pos[0], pos[1], pos[2]);
    s.renderOrder = 4;
    parent.add(s);
    glows.push({ obj: s, base: opacity, kind });
    return s;
  }
  function pool(color, w, h, pos, rot, opacity, kind = 'lamp', parent = root) {
    const p = plane(poolTex, w, h, { pos, rot, additive: true, opacity, color, order: 3, parent });
    glows.push({ obj: p, base: opacity, kind });
    return p;
  }
  // wall frames
  const BACK = (x, y, off = 0) => [[x, y, ROOM.z0 + off], [0, 0, 0]];
  const LEFT = (z, y, off = 0) => [[ROOM.x0 + off, y, z], [0, PI / 2, 0]];
  const RIGHT = (z, y, off = 0) => [[ROOM.x1 - off, y, z], [0, -PI / 2, 0]];

  // ================================================================== SHELL
  {
    const sh = new Sketch('room-shell');
    const { x0: L, x1: R, z0: B, z1: F, h: H } = ROOM;
    const W = R - L;
    const D = F - B;
    const cz = (B + F) / 2;
    const fp = (w, h, pos, rot, shade) => {
      sh.push(pos, rot);
      sh.fill(new THREE.PlaneGeometry(w, h), shade);
      sh.pop();
    };
    fp(W, H, [0, H / 2, B], [0, 0, 0], 'wall');
    fp(W, D, [0, 0, cz], [-PI / 2, 0, 0], 'floor');
    fp(D, H, [L, H / 2, cz], [0, PI / 2, 0], 'wallSide');
    fp(D, H, [R, H / 2, cz], [0, -PI / 2, 0], 'wallSide');
    fp(W, D, [0, H, cz], [PI / 2, 0, 0], 'ceil');

    sh.line([L, 0, B], [R, 0, B], 'heavy');
    sh.line([L, H, B], [R, H, B], 'primary');
    sh.line([L, 0, B], [L, H, B], 'heavy');
    sh.line([R, 0, B], [R, H, B], 'heavy');
    sh.line([L, 0, B], [L, 0, F], 'primary');
    sh.line([R, 0, B], [R, 0, F], 'primary');
    sh.line([L, H, B], [L, H, F], 'secondary');
    sh.line([R, H, B], [R, H, F], 'secondary');
    sh.line([L, 0, F], [L, H, F], 'primary');
    sh.line([R, 0, F], [R, H, F], 'primary');
    sh.line([L, 0, F], [R, 0, F], 'secondary');
    sh.line([L, H, F], [R, H, F], 'fine');
    // baseboards + picture rail
    const bb = 0.09;
    sh.line([L, bb, B + 0.004], [R, bb, B + 0.004], 'fine');
    sh.line([L + 0.004, bb, B], [L + 0.004, bb, F], 'fine');
    sh.line([R - 0.004, bb, B], [R - 0.004, bb, F], 'fine');
    sh.line([L, H - 0.07, B + 0.004], [R, H - 0.07, B + 0.004], 'faint');
    sh.line([L + 0.004, H - 0.07, B], [L + 0.004, H - 0.07, F], 'faint');
    sh.line([R - 0.004, H - 0.07, B], [R - 0.004, H - 0.07, F], 'faint');

    // floor planks (perspective grid)
    const r = mulberry(1701);
    const pw = 0.22;
    for (let x = L + pw; x < R - 0.01; x += pw) sh.line([x, 0.001, B], [x, 0.001, F], { style: 'fine', a: 0.26, w: 0.95 });
    for (let x = L; x < R - 0.01; x += pw) {
      let z = B + r() * 1.4;
      while (z < F - 0.2) {
        sh.line([x, 0.001, z], [x + pw, 0.001, z], { style: 'fine', a: 0.2, w: 0.9 });
        z += 0.9 + r() * 1.6;
      }
    }
    const floorHatch = (cx, cz2, w, d, o) => {
      sh.push([cx, 0.002, cz2], [-PI / 2, 0, 0]);
      sh.hatchRect(w, d, o);
      sh.pop();
    };
    // shading on floor: along back wall, under desk, under cabinets
    floorHatch(0, -2.32, 9, 0.36, { gap: 0.05, angle: 0.5, keep: 0.8, s: 'hatchSoft' });
    floorHatch(0.05, -2.05, 1.7, 0.72, { gap: 0.04, angle: 0.75, s: 'hatch' });
    floorHatch(-4.25, -0.45, 0.5, 4.0, { gap: 0.05, angle: 1.2, keep: 0.75, s: 'hatchSoft' });
    floorHatch(4.25, -0.45, 0.5, 4.0, { gap: 0.05, angle: 1.9, keep: 0.75, s: 'hatchSoft' });

    // wall hatching
    const backHatch = (cx, cy, w, h, o) => {
      sh.push([cx, cy, B + 0.003]);
      sh.hatchRect(w, h, o);
      sh.pop();
    };
    backHatch(L + 0.32, H / 2, 0.64, H, { gap: 0.045, angle: 1.05, keep: 0.9 });
    backHatch(R - 0.32, H / 2, 0.64, H, { gap: 0.045, angle: 1.05, keep: 0.9 });
    backHatch(0, H - 0.18, W, 0.36, { gap: 0.05, angle: 1.05, keep: 0.75 });
    backHatch(0, 0.2, W, 0.22, { gap: 0.05, angle: 1.05, keep: 0.55, s: 'hatchSoft' });
    sh.push([0, 0, B + 0.003]);
    const patches = [
      [-3.1, 2.75, 0.7], [-1.95, 2.5, 0.5], [-0.95, 2.75, 0.55], [0.95, 1.2, 0.5], [2.15, 2.6, 0.6], [3.1, 2.75, 0.5],
      [-3.4, 1.0, 0.45], [-1.7, 0.75, 0.5], [2.1, 0.6, 0.55], [3.75, 0.85, 0.5], [-0.4, 0.5, 0.4], [4.0, 2.2, 0.45],
    ];
    for (const [x, y, s] of patches) sh.hatchPatch(x, y, s, { angle: 1.0 + (r() - 0.5) * 0.2, gap: 0.035 });
    sh.pop();
    // side walls
    for (const side of [-1, 1]) {
      sh.push(side < 0 ? [L + 0.003, 0, 0] : [R - 0.003, 0, 0], [0, side < 0 ? PI / 2 : -PI / 2, 0]);
      // local x runs along the wall (z), local y is height
      sh.hatchRect(0.7, H, { cx: side < 0 ? 2.5 - 0.35 : -2.5 + 0.35, cy: H / 2, gap: 0.05, angle: 1.0, keep: 0.85 });
      sh.hatchRect(D, 0.34, { cx: side < 0 ? -cz : cz, cy: H - 0.17, gap: 0.055, angle: 1.0, keep: 0.7 });
      for (let i = 0; i < 5; i++) sh.hatchPatch((side < 0 ? 1 : -1) * (-1.2 + r() * 2.8), 0.5 + r() * 2.2, 0.35 + r() * 0.3, { angle: 1.0, gap: 0.04 });
      sh.pop();
    }
    // outlet + light switch
    sh.at([-1.05, 0.32, B + 0.004], [0, 0, 0], (s) => {
      s.rect(0.08, 0.12, 'detail');
      s.circle(0.012, 'fine', { cy: 0.025, seg: 10 });
      s.circle(0.012, 'fine', { cy: -0.025, seg: 10 });
    });
    sh.at([L + 0.004, 1.15, 0.6], [0, PI / 2, 0], (s) => {
      s.rect(0.08, 0.13, 'detail');
      s.rect(0.022, 0.045, 'fine');
    });
    addSketch(sh);
  }

  // ================================================================== DESK
  {
    const sk = new Sketch('desk');
    sk.push([0, 0, -2.05]);
    sk.box(1.8, 0.045, 0.8, { pos: [0, DY - 0.0225, 0], s: 'heavy' });
    for (const x of [-0.86]) for (const z of [-0.36, 0.36]) sk.box(0.045, DY - 0.045, 0.045, { pos: [x, (DY - 0.045) / 2, z] });
    // pedestal
    sk.box(0.46, DY - 0.045, 0.74, { pos: [0.6, (DY - 0.045) / 2, 0] });
    const fz = 0.371;
    const dr = [[0.03, 0.24], [0.26, 0.47], [0.49, 0.7]];
    for (const [y0, y1] of dr) {
      sk.rect(0.4, y1 - y0 - 0.02, 'secondary', { cx: 0.6, cy: (y0 + y1) / 2, z: fz });
      sk.line([0.53, (y0 + y1) / 2 + 0.04, fz + 0.01], [0.67, (y0 + y1) / 2 + 0.04, fz + 0.01], 'primary');
    }
    sk.push([0.6, 0.36, 0.372]);
    sk.hatchRect(0.44, 0.7, { gap: 0.03, angle: 1.2, keep: 0.5, s: 'hatchSoft' });
    sk.pop();
    // modesty panel shadow
    sk.box(1.24, 0.34, 0.015, { pos: [-0.25, DY - 0.22, -0.36], s: 'fine' });
    sk.pop();
    // keyboard + mouse
    sk.push([0.04, DY, -1.84]);
    sk.box(0.44, 0.022, 0.15, { origin: 'bottom', s: 'secondary', fill: 'objLight' });
    for (let i = 0; i < 4; i++) sk.line([-0.2, 0.0225, -0.05 + i * 0.033], [0.2, 0.0225, -0.05 + i * 0.033], { style: 'fine', a: 0.4 });
    for (let i = 0; i < 12; i++) sk.line([-0.2 + i * 0.036, 0.0225, -0.06], [-0.2 + i * 0.036, 0.0225, 0.06], { style: 'fine', a: 0.25, passes: 1 });
    sk.pop();
    sk.push([0.36, DY, -1.86]);
    sk.ellipse(0.032, 0.05, 'secondary', { plane: 'xz', z: 0.022 });
    sk.ellipse(0.032, 0.05, 'fine', { plane: 'xz', z: 0.0 });
    sk.line([0, 0.024, -0.05], [0, 0.024, -0.01], 'fine');
    sk.curve([[0, 0.02, -0.05], [0.02, 0.01, -0.15], [-0.05, 0.003, -0.22], [-0.1, 0.003, -0.3]], 'fine');
    sk.pop();
    // mug
    sk.push([-0.25, DY, -1.76]);
    sk.cyl(0.042, 0.038, 0.1, { s: 'primary' });
    sk.curve([[0.04, 0.075, 0], [0.072, 0.07, 0], [0.074, 0.035, 0], [0.04, 0.03, 0]], 'secondary');
    sk.curve([[-0.005, 0.12, 0], [0.012, 0.15, 0], [-0.01, 0.18, 0], [0.008, 0.21, 0]], { style: 'fine', a: 0.35 });
    sk.pop();
    // notebook + pencil
    sk.push([-0.02, DY + 0.006, -1.62], [0, 0.12, 0]);
    sk.box(0.21, 0.012, 0.28, { s: 'secondary', fill: 'objLight' });
    for (let i = 0; i < 6; i++) sk.line([-0.08, 0.0065, -0.1 + i * 0.035], [0.08, 0.0065, -0.1 + i * 0.035], { style: 'fine', a: 0.3, passes: 1 });
    sk.line([0.13, 0.012, -0.12], [0.16, 0.012, 0.1], 'accentFine');
    sk.pop();
    // cables: lamp to outlet, monitor down
    sk.curve([[-0.72, DY + 0.01, -2.3], [-0.78, DY, -2.44], [-0.86, 0.5, -2.47], [-0.92, 0.05, -2.47], [-1.0, 0.02, -2.47], [-1.04, 0.26, -2.495]], { style: 'fine', a: 0.6 });
    sk.curve([[0.05, DY + 0.1, -2.29], [0.12, DY, -2.42], [0.2, 0.4, -2.46], [0.18, 0.02, -2.42], [0.6, 0.02, -2.4]], { style: 'fine', a: 0.45 });
    addSketch(sk);
  }

  // ================================================================== CHAIR
  {
    const sk = new Sketch('chair');
    sk.push([0.12, 0, -1.3], [0, PI + 0.22, 0]);
    sk.box(0.48, 0.07, 0.46, { pos: [0, 0.47, 0], s: 'primary' });
    sk.push([0, 0.84, -0.24], [-0.12, 0, 0]);
    sk.box(0.46, 0.5, 0.05, { s: 'primary' });
    sk.hatchRect(0.4, 0.44, { z: -0.026, gap: 0.028, angle: 1.1, keep: 0.8, s: 'hatchSoft' });
    sk.pop();
    sk.line([-0.06, 0.5, -0.2], [-0.06, 0.62, -0.25], 'secondary');
    sk.line([0.06, 0.5, -0.2], [0.06, 0.62, -0.25], 'secondary');
    // armrests
    for (const sx of [-1, 1]) {
      sk.poly([[sx * 0.25, 0.5, -0.05], [sx * 0.26, 0.66, -0.05], [sx * 0.26, 0.67, 0.16]], 'secondary');
      sk.box(0.05, 0.025, 0.24, { pos: [sx * 0.26, 0.675, 0.05], s: 'secondary' });
    }
    sk.cyl(0.024, 0.03, 0.33, { pos: [0, 0.1, 0], s: 'secondary', top: false });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.3;
      const x = Math.cos(a) * 0.3;
      const z = Math.sin(a) * 0.3;
      sk.line([0, 0.1, 0], [x, 0.06, z], 'primary');
      sk.circle(0.024, 'secondary', { cx: x, cy: 0.03, z, seg: 12 });
    }
    sk.pop();
    addSketch(sk);
  }

  // ================================================================== RUG
  {
    const sk = new Sketch('rug');
    sk.push([0.25, 0.003, -1.05], [-PI / 2, 0, 0]);
    sk.ellipse(1.35, 0.78, { style: 'secondary', a: 0.6 }, { seg: 64 });
    sk.ellipse(1.18, 0.66, { style: 'fine', a: 0.45 }, { seg: 64 });
    sk.ellipse(0.7, 0.38, { style: 'fine', a: 0.3 }, { seg: 48 });
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * TAU;
      sk.exact([[Math.cos(a) * 1.35, Math.sin(a) * 0.78], [Math.cos(a) * 1.43, Math.sin(a) * 0.84]], { style: 'fine', a: 0.35 });
    }
    sk.fillShape(Array.from({ length: 48 }, (_, i) => [Math.cos((i / 48) * TAU) * 1.35, Math.sin((i / 48) * TAU) * 0.78]), 'objDark', -0.001);
    sk.pop();
    addSketch(sk);
  }

  // ================================================================== LAMP (clickable, warm light)
  {
    const sk = new Sketch('lamp');
    const base = [-0.72, DY, -2.2];
    const elbow = [-0.79, DY + 0.54, -2.32];
    const head = [-0.49, DY + 0.72, -2.02];
    const aim = [-0.27, DY, -1.8];
    prop('lamp', [-0.6, DY + 0.86, -2.05], [-0.6, DY + 0.45, -2.1]);
    sk.cyl(0.105, 0.112, 0.03, { pos: base, s: 'heavy' });
    for (const o of [-0.016, 0.016]) {
      sk.line([base[0] + o, base[1] + 0.03, base[2]], [elbow[0] + o, elbow[1], elbow[2]], 'heavy');
      sk.line([elbow[0] + o, elbow[1], elbow[2]], [head[0] + o, head[1], head[2]], 'heavy');
    }
    // spring
    const sp = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      sp.push([lerp(base[0], elbow[0], 0.2 + t * 0.5) + (i % 2 ? 0.02 : -0.0), lerp(base[1], elbow[1], 0.2 + t * 0.5), lerp(base[2], elbow[2], 0.2 + t * 0.5) + 0.02]);
    }
    sk.exact(sp, { style: 'fine', a: 0.6 });
    sk.circle(0.026, 'primary', { cx: elbow[0], cy: elbow[1], z: elbow[2] + 0.01, seg: 14 });
    const d = [aim[0] - head[0], aim[1] - head[1], aim[2] - head[2]];
    sk.pushAlong(head, d);
    sk.cyl(0.175, 0.05, 0.22, { s: 'heavy', fill: 'obj' });
    sk.pop();
    addSketch(sk, { id: 'lamp' });
    propHit('lamp', [-0.7, DY + 0.42, -2.15], [0.4, 0.86, 0.5]);
    propHit('lamp', [-0.44, DY + 0.62, -1.96], [0.42, 0.4, 0.42]); // the shade, in front of the monitor
    const dl = Math.hypot(...d);
    const mouth = [head[0] + (d[0] / dl) * 0.21, head[1] + (d[1] / dl) * 0.21, head[2] + (d[2] / dl) * 0.21];
    anim.lampBulb = glow(HEX.accent, 0.72, mouth, { opacity: 0.95, kind: 'lamp' });
    {
      // the beam: an open cone that fades out before it reaches the desk
      const len = 0.62;
      const geo = new THREE.CylinderGeometry(0.42, 0.15, len, 40, 1, true).translate(0, len / 2, 0);
      const n = geo.attributes.position.count;
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) col.fill(geo.attributes.position.getY(i) < len / 2 ? 1 : 0, i * 3, i * 3 + 3);
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const mat = new THREE.MeshBasicMaterial({ color: '#ffd27a', vertexColors: true, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
      const beam = new THREE.Mesh(geo, mat);
      beam.position.set(...mouth);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d).normalize());
      beam.renderOrder = 4;
      root.add(beam);
      glows.push({ obj: beam, base: 0.2, kind: 'lamp' });
    }
    glow('#fff1cc', 0.17, mouth, { opacity: 1, kind: 'lamp' });
    pool(HEX.accent, 1.7, 1.2, [-0.28, DY + 0.002, -1.95], [-PI / 2, 0, 0], 0.66);
    pool(HEX.accent, 2.8, 2.2, [-0.5, 1.15, ROOM.z0 + 0.006], [0, 0, 0], 0.24);
    pool(HEX.accent, 5.2, 3.6, [-0.25, 0.003, -1.4], [-PI / 2, 0, 0], 0.13);
  }

  // ================================================================== FAN (clickable: it falls over, pod-01 picks it up)
  {
    const fan = new THREE.Group();
    fan.position.set(-1.46, 0, -1.5);
    fan.rotation.y = 0.45;
    fan.scale.setScalar(1.26);
    prop('fan', [-1.46, 1.5, -1.5], [-1.46, 0.9, -1.5]);
    root.add(fan);
    const pivot = new THREE.Group(); // wobble pivot at base
    fan.add(pivot);
    const sb = new Sketch('fan-base');
    sb.cyl(0.16, 0.17, 0.035, { s: 'primary' });
    sb.cyl(0.02, 0.02, 0.82, { pos: [0, 0.035, 0], s: 'primary', top: false, bottom: false });
    sb.cyl(0.026, 0.026, 0.12, { pos: [0, 0.6, 0], s: 'fine', top: false });
    addSketch(sb, { id: 'fan', parent: pivot, fills: 'own' });
    propHit('fan', [0, 0.57, 0], [0.5, 1.16, 0.4], pivot);
    const head = new THREE.Group();
    head.position.set(0, 0.9, 0);
    pivot.add(head);
    const sh = new Sketch('fan-head');
    sh.box(0.1, 0.1, 0.12, { pos: [0, 0, -0.08], s: 'secondary' });
    // cage
    sh.push([0, 0, 0.02]);
    sh.circle(0.22, 'heavy', { seg: 40 });
    sh.circle(0.22, 'fine', { seg: 40, z: -0.06 });
    sh.circle(0.05, 'secondary', { seg: 16, z: 0.012 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      sh.exact([[Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.012], [Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0]], { style: 'fine', a: 0.35 });
    }
    sh.pop();
    addSketch(sh, { id: 'fan', parent: head, fills: 'own' });
    const blades = new THREE.Group();
    blades.position.set(0, 0, 0.0);
    head.add(blades);
    const sbl = new Sketch('fan-blades');
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      sbl.push([0, 0, 0], [0, 0, a, 'XYZ']);
      sbl.curve([[0.03, 0.01, 0], [0.12, 0.06, 0], [0.19, 0.03, 0], [0.18, -0.03, 0], [0.1, -0.03, 0], [0.03, -0.01, 0]], 'secondary', { closed: false });
      sbl.fillShape([[0.03, 0.012], [0.12, 0.06], [0.19, 0.03], [0.18, -0.03], [0.1, -0.03], [0.03, -0.012]], 'objLight');
      sbl.pop();
    }
    addSketch(sbl, { id: 'fan', parent: blades, fills: 'own' });
    anim.fan = { group: fan, pivot, head, blades, spin: 11, mode: 'up', tilt: 0, tiltV: 0 };
  }

  // ================================================================== NEON + MAP  (about)
  reg('about', 'about', {
    focus: { center: [-0.62, 2.1, ROOM.z0], normal: [0, 0, 1], size: [2.6, 1.55] },
    anchor: [-0.6, 2.9, ROOM.z0 + 0.05],
  });
  {
    const name = (data.person.first || 'Abhinay').toUpperCase();
    const nt = TX.neonTextures(name);
    tex(nt.lit);
    tex(nt.off);
    const W = 1.72;
    const H = (W * 300) / 1024;
    const pos = [0, 2.5, ROOM.z0 + 0.03];
    plane(nt.off, W, H, { pos: [pos[0], pos[1], pos[2] - 0.002], transparent: true, id: 'about', order: 2 });
    anim.neonLit = plane(nt.lit, W, H, { pos, additive: true, order: 5 });
    anim.neonHalo = plane({ tex: glowTex }, 3.2, 1.25, { pos: [0, 2.48, ROOM.z0 + 0.01], additive: true, opacity: 0.32, color: HEX.neon, order: 3 });
    anim.neonWash = plane({ tex: poolTex }, 5.5, 2.4, { pos: [0, 2.3, ROOM.z0 + 0.008], additive: true, opacity: 0.1, color: HEX.neon, order: 3 });
    anim.neonCeil = plane({ tex: poolTex }, 4.5, 1.6, { pos: [0, ROOM.h - 0.003, ROOM.z0 + 0.5], rot: [PI / 2, 0, 0], additive: true, opacity: 0.06, color: HEX.neon, order: 3 });
    const sk = new Sketch('neon');
    sk.push(pos);
    sk.rect(1.9, 0.62, { style: 'faint', a: 0.55 }, { cx: 0, cy: -0.01, z: -0.01 });
    for (const [x, y] of [[-0.9, 0.26], [0.9, 0.26], [-0.9, -0.28], [0.9, -0.28]]) sk.circle(0.012, 'fine', { cx: x, cy: y, seg: 10 });
    sk.pop();
    sk.curve([[0.92, 2.36, ROOM.z0 + 0.01], [1.02, 2.2, ROOM.z0 + 0.008], [1.0, 1.4, ROOM.z0 + 0.008], [1.0, 0.3, ROOM.z0 + 0.01], [1.0, 0.1, ROOM.z0 + 0.06]], { style: 'fine', a: 0.6 });
    sk.box(0.14, 0.08, 0.08, { pos: [1.0, 0.04, ROOM.z0 + 0.08], s: 'secondary' });
    addSketch(sk, { id: 'about' });
    hit('about', [0, 2.5, ROOM.z0 + 0.06], [1.95, 0.7, 0.12]);
  }
  {
    const api = tex(TX.mapTexture(data.about.map));
    const W = 0.74;
    const H = (W * TX.MAP_SIZE[1]) / TX.MAP_SIZE[0];
    const cx = -1.32;
    const cy = 1.78;
    const z = ROOM.z0 + 0.012;
    plane(api, W, H, { pos: [cx, cy, z], id: 'about' });
    const sk = new Sketch('map');
    sk.push([cx, cy, z + 0.002]);
    sk.rect(W, H, 'primary');
    // tape
    for (const [x, y, a] of [[-W / 2, H / 2, 0.6], [W / 2, H / 2, -0.6], [-W / 2, -H / 2, -0.6], [W / 2, -H / 2, 0.6]]) {
      sk.push([x, y, 0.002], [0, 0, a, 'XYZ']);
      sk.rect(0.1, 0.035, { style: 'fine', a: 0.55 });
      sk.pop();
    }
    sk.pop();
    addSketch(sk, { id: 'about' });
    for (const c of ['Agra', 'Pune']) {
      const [u, v] = TX.mapCityUV(c);
      glow(HEX.accent, 0.09, [cx + (u - 0.5) * W, cy + (v - 0.5) * H, z + 0.01], { opacity: 0.9, kind: 'pin' });
    }
    hit('about', [cx, cy, z], [W + 0.04, H + 0.04, 0.06]);
  }

  // ================================================================== CLOCKS (now)
  reg('now', 'now', {
    focus: { center: [1.58, 2.38, ROOM.z0], normal: [0, 0, 1], size: [1.15, 0.72] },
    anchor: [1.58, 2.78, ROOM.z0 + 0.05],
  });
  {
    anim.clocks = [];
    const defs = [
      { x: 1.32, label: 'PUNE', offset: 19800 },
      { x: 1.86, label: 'UTC', offset: 0 },
    ];
    for (const d of defs) {
      const c = [d.x, 2.45, ROOM.z0 + 0.02];
      const R = 0.19;
      const sk = new Sketch('clock-' + d.label);
      sk.push(c);
      sk.circle(R, 'heavy', { seg: 44, z: 0.035 });
      sk.circle(R - 0.022, 'secondary', { seg: 44, z: 0.036 });
      sk.circle(R, { style: 'fine', a: 0.4 }, { seg: 44, z: 0 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const r0 = i % 3 === 0 ? R - 0.065 : R - 0.05;
        sk.exact([[Math.sin(a) * r0, Math.cos(a) * r0, 0.037], [Math.sin(a) * (R - 0.032), Math.cos(a) * (R - 0.032), 0.037]], i % 3 === 0 ? 'primary' : 'detail');
      }
      sk.push([0, 0, 0.0]);
      sk.fill(new THREE.CylinderGeometry(R, R, 0.035, 40).rotateX(PI / 2).translate(0, 0, 0.0175), 'objLight');
      sk.pop();
      sk.pop();
      addSketch(sk, { id: 'now' });
      plane(tex(TX.labelTexture(d.label, { w: 256, h: 64, size: 30 })), 0.18, 0.045, { pos: [c[0], c[1] - 0.26, ROOM.z0 + 0.01], id: 'now' });
      // hands
      const hands = {};
      for (const [k, len, st, back] of [['h', 0.095, 'heavy', 0.02], ['m', 0.14, 'primary', 0.025], ['s', 0.155, { style: 'accent', w: 1.1 }, 0.035]]) {
        const g = new THREE.Group();
        g.position.set(c[0], c[1], c[2] + 0.04 + (k === 's' ? 0.004 : k === 'm' ? 0.002 : 0));
        root.add(g);
        const hs = new Sketch(`hand-${d.label}-${k}`);
        hs.exact([[0, -back, 0], [0, len, 0]], st);
        if (k !== 's') hs.exact([[0.004, -back, 0], [0.003, len * 0.92, 0]], st);
        addSketch(hs, { id: 'now', parent: g, fills: 'own' });
        hands[k] = g;
      }
      const dot = new Sketch('clock-dot-' + d.label);
      dot.circle(0.008, 'accent', { cx: c[0], cy: c[1], z: c[2] + 0.046, seg: 10 });
      addSketch(dot, { id: 'now' });
      anim.clocks.push({ ...d, hands });
    }
    hit('now', [1.59, 2.4, ROOM.z0 + 0.05], [1.0, 0.56, 0.1]);
  }

  // ================================================================== PEGBOARD (skills)
  reg('skills', 'skills', {
    focus: { center: [-2.6, 2.07, ROOM.z0], normal: [0, 0, 1], size: [1.3, 0.98] },
    anchor: [-2.6, 2.62, ROOM.z0 + 0.05],
  });
  {
    const tags = ['Java', 'Spring', 'React', 'Docker', 'K8s', 'AWS', 'Claude API', 'Python', 'Linux', 'MySQL', 'Jenkins', 'Redis', 'FastAPI', 'n8n'];
    const api = tex(TX.pegboardTexture(tags));
    const W = 1.16;
    const H = (W * 820) / 1100;
    const c = [-2.6, 2.07, ROOM.z0 + 0.035];
    plane(api, W, H, { pos: c, id: 'skills' });
    const sk = new Sketch('pegboard');
    sk.push(c);
    sk.box(W + 0.05, H + 0.05, 0.03, { pos: [0, 0, -0.016], s: 'primary', fill: 'obj' });
    sk.rect(W, H, 'secondary', { z: 0.001 });
    sk.pop();
    addSketch(sk, { id: 'skills' });
    hit('skills', c, [W + 0.06, H + 0.06, 0.08]);
  }

  // ================================================================== RACK (experience)
  reg('experience', 'experience', {
    focus: { center: [-3.9, 0.95, -1.88], normal: [0.12, 0.05, 1], size: [0.85, 1.95] },
    anchor: [-3.9, 1.98, -1.9],
  });
  {
    const P = [-3.9, 0, -2.18];
    const W = 0.62;
    const H = 1.78;
    const D = 0.58;
    const sk = new Sketch('rack');
    sk.push(P);
    sk.box(W, H - 0.06, D, { pos: [0, 0.06 + (H - 0.06) / 2, 0], s: 'heavy' });
    const fz = D / 2 + 0.002;
    sk.rect(W - 0.06, H - 0.16, 'secondary', { cx: 0, cy: 0.06 + (H - 0.06) / 2, z: fz });
    for (const x of [-W / 2 + 0.06, W / 2 - 0.06]) for (const z of [-D / 2 + 0.05, D / 2 - 0.05]) sk.circle(0.025, 'secondary', { cx: x, cy: 0.03, z, seg: 10 });
    // side vents
    sk.push([W / 2 + 0.002, 1.0, 0], [0, PI / 2, 0]);
    for (let i = 0; i < 9; i++) sk.line([-0.18, -0.25 + i * 0.05, 0], [0.18, -0.25 + i * 0.05, 0], { style: 'fine', a: 0.4 });
    sk.hatchRect(D - 0.06, H - 0.2, { cy: -0.1, gap: 0.035, angle: 1.15, keep: 0.6, s: 'hatchSoft' });
    sk.pop();
    // cables up to the ceiling
    sk.curve([[-0.12, H, -0.15], [-0.18, H + 0.35, -0.2], [-0.26, 2.6, -0.28], [-0.3, ROOM.h, -0.3]], { style: 'fine', a: 0.55 });
    sk.curve([[0.05, H, -0.2], [0.02, H + 0.3, -0.26], [-0.08, 2.7, -0.31], [-0.1, ROOM.h, -0.3]], { style: 'fine', a: 0.45 });
    sk.pop();
    addSketch(sk, { id: 'experience' });
    const services = (data.projects[0] && data.projects[0].services) || [];
    const front = tex(TX.makeCanvasTex(400, 920, (ctx, w, h) => {
      ctx.fillStyle = '#0d1016';
      ctx.fillRect(0, 0, w, h);
      const n = 8;
      const uh = h / n;
      for (let i = 0; i < n; i++) {
        const y = i * uh;
        ctx.fillStyle = i % 2 ? '#141821' : '#161a24';
        ctx.fillRect(8, y + 6, w - 16, uh - 12);
        ctx.strokeStyle = 'rgba(169,164,151,0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(8, y + 6, w - 16, uh - 12);
        ctx.fillStyle = 'rgba(169,164,151,0.5)';
        for (const sx of [20, w - 20]) {
          ctx.beginPath();
          ctx.arc(sx, y + uh / 2, 4, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        for (let k = 0; k < 9; k++) ctx.fillRect(w - 150 + k * 12, y + 26, 5, uh - 52);
        ctx.fillStyle = '#c9c3b3';
        ctx.font = `500 22px ${TX.FONT.mono}`;
        ctx.textBaseline = 'middle';
        ctx.fillText((services[i] && services[i].name) || `node-0${i + 1}`, 92, y + uh / 2 - 10);
        ctx.fillStyle = 'rgba(169,164,151,0.6)';
        ctx.font = `400 14px ${TX.FONT.mono}`;
        ctx.fillText(((services[i] && services[i].kind) || '').toUpperCase().slice(0, 18), 92, y + uh / 2 + 16);
      }
    }));
    const fw = W - 0.08;
    const fh = 1.3;
    const fy = 0.12 + fh / 2;
    const fzW = P[2] + D / 2 + 0.004;
    plane(front, fw, fh, { pos: [P[0], fy, fzW], id: 'experience' });
    const up = tex(TX.uptimeTexture());
    anim.uptime = up;
    plane(up, 0.36, 0.135, { pos: [P[0], 1.58, fzW], id: 'experience' });
    const sk2 = new Sketch('rack-screen');
    sk2.rect(0.4, 0.17, 'secondary', { cx: P[0], cy: 1.58, z: fzW + 0.002 });
    addSketch(sk2, { id: 'experience' });
    glow(HEX.screen, 0.5, [P[0], 1.58, fzW + 0.02], { opacity: 0.12, kind: 'screen' });
    // LEDs
    anim.leds = [];
    const r = mulberry(88);
    for (let i = 0; i < 8; i++) {
      const y = fy + fh / 2 - (i + 0.5) * (fh / 8);
      for (let k = 0; k < 2; k++) {
        const x = P[0] - fw / 2 + 0.05 + k * 0.03;
        const col = k === 0 ? HEX.screen : HEX.accent;
        const s = glow(col, 0.07, [x, y, fzW + 0.01], { opacity: 0.9, kind: 'led' });
        anim.leds.push({ s, k, rate: 0.6 + r() * 3, phase: r() * 10, base: k === 0 ? 0.95 : 0.8 });
      }
    }
    hit('experience', [P[0], H / 2, P[2]], [W + 0.04, H + 0.04, D + 0.04]);
  }

  // ================================================================== TV + CABINET (orbitlearn)
  reg('orbitlearn', 'orbitlearn', {
    focus: { center: [-2.6, 0.86, -1.97], normal: [0.1, 0.12, 1], size: [1.15, 1.05] },
    anchor: [-2.6, 1.58, -2.0],
  });
  {
    const P = [-2.6, 0, -2.2];
    const sk = new Sketch('cabinet');
    sk.push(P);
    sk.box(1.25, 0.47, 0.5, { pos: [0, 0.08 + 0.235, 0], s: 'primary' });
    for (const x of [-0.56, 0.56]) for (const z of [-0.2, 0.2]) sk.line([x, 0.08, z], [x * 1.02, 0, z * 1.05], 'secondary');
    const fz = 0.251;
    sk.line([0, 0.1, fz], [0, 0.53, fz], 'secondary');
    sk.rect(0.56, 0.39, 'secondary', { cx: -0.31, cy: 0.315, z: fz });
    sk.circle(0.014, 'secondary', { cx: -0.07, cy: 0.33, z: fz + 0.01, seg: 10 });
    sk.push([-0.31, 0.315, fz + 0.001]);
    sk.hatchRect(0.5, 0.33, { gap: 0.028, angle: 1.1, keep: 0.7, s: 'hatchSoft' });
    sk.pop();
    // open shelf: books + set-top box
    sk.line([0.02, 0.3, fz], [0.6, 0.3, fz], 'fine');
    for (let i = 0; i < 6; i++) {
      const x = 0.1 + i * 0.045;
      const hgt = 0.14 + ((i * 7) % 5) * 0.012;
      sk.rect(0.035, hgt, { style: 'detail', a: 0.7 }, { cx: x, cy: 0.1 + hgt / 2, z: fz - 0.05 });
    }
    sk.box(0.26, 0.06, 0.2, { pos: [0.4, 0.34, 0.0], s: 'detail' });
    sk.line([0.48, 0.37, 0.1], [0.53, 0.37, 0.1], 'accentFine');
    sk.pop();
    addSketch(sk, { id: 'orbitlearn' });

    const T = new THREE.Group();
    T.position.set(P[0], 0.55, P[2]);
    T.rotation.y = 0.1;
    root.add(T);
    const tv = new Sketch('tv');
    tv.box(0.66, 0.5, 0.3, { pos: [0, 0.27, 0.06], s: 'heavy' });
    tv.box(0.46, 0.36, 0.2, { pos: [0, 0.27, -0.18], s: 'secondary' });
    tv.box(0.5, 0.02, 0.32, { pos: [0, 0.01, 0.04], s: 'secondary' });
    const sz = 0.211;
    const scx = -0.07;
    const sw = 0.45;
    const sh = 0.34;
    const rr = (w, h, rad, z, st) => {
      const pts = [];
      const c = [[w / 2 - rad, h / 2 - rad, 0], [-w / 2 + rad, h / 2 - rad, PI / 2], [-w / 2 + rad, -h / 2 + rad, PI], [w / 2 - rad, -h / 2 + rad, PI * 1.5]];
      for (const [x, y, a0] of c) for (let i = 0; i <= 5; i++) {
        const a = a0 + (i / 5) * (PI / 2);
        pts.push([scx + x + Math.cos(a) * rad, 0.27 + y + Math.sin(a) * rad, z]);
      }
      tv.poly(pts, st, true);
    };
    rr(sw + 0.03, sh + 0.03, 0.04, sz, 'primary');
    rr(sw - 0.005, sh - 0.005, 0.035, sz + 0.001, 'fine');
    // knobs / speaker
    tv.circle(0.03, 'secondary', { cx: 0.25, cy: 0.38, z: sz, seg: 14 });
    tv.circle(0.022, 'secondary', { cx: 0.25, cy: 0.28, z: sz, seg: 14 });
    for (let i = 0; i < 5; i++) tv.line([0.21, 0.13 + i * 0.022, sz], [0.29, 0.13 + i * 0.022, sz], { style: 'fine', a: 0.5 });
    // antenna
    tv.ellipse(0.06, 0.03, 'secondary', { cx: 0, cy: 0.52, z: -0.05, arc: PI, seg: 14 });
    tv.line([-0.01, 0.55, -0.05], [-0.25, 0.96, -0.1], 'primary');
    tv.line([0.01, 0.55, -0.05], [0.22, 0.93, -0.02], 'primary');
    tv.circle(0.012, 'secondary', { cx: -0.25, cy: 0.96, z: -0.1, seg: 10 });
    tv.circle(0.012, 'secondary', { cx: 0.22, cy: 0.93, z: -0.02, seg: 10 });
    addSketch(tv, { id: 'orbitlearn', parent: T, fills: 'own' });
    const screen = tex(TX.tvTexture());
    anim.tv = screen;
    plane(screen, sw, sh, { pos: [scx, 0.27, sz - 0.001], parent: T, id: 'orbitlearn' });
    const tg = plane({ tex: glowTex }, 0.95, 0.75, { pos: [scx, 0.27, sz + 0.03], parent: T, additive: true, opacity: 0.16, color: '#9fc4ff', order: 3 });
    glows.push({ obj: tg, base: 0.16, kind: 'tv' });
    pool('#9fc4ff', 1.3, 0.9, [P[0], 0.552, P[2] + 0.35], [-PI / 2, 0, 0], 0.06, 'tv');
    hit('orbitlearn', [P[0], 0.8, P[2] + 0.02], [1.25, 1.6, 0.55]);
  }

  // ================================================================== TROPHY SHELF (honours) — right wall
  reg('honours', 'honours', {
    focus: { center: [ROOM.x1 - 0.12, 1.42, -1.38], normal: [-1, 0.12, 0.25], size: [1.3, 0.62] },
    anchor: [ROOM.x1 - 0.15, 1.8, -1.38],
  });
  {
    const [pos, rot] = RIGHT(-1.38, 1.3, 0);
    const sk = new Sketch('shelf');
    sk.push(pos, rot);
    // local: x along wall (+x = toward front), z out of wall
    sk.box(1.2, 0.035, 0.24, { pos: [0, 0, 0.12], s: 'primary' });
    for (const x of [-0.45, 0.45]) sk.poly([[x, -0.0175, 0.01], [x, -0.16, 0.01], [x, -0.0175, 0.2]], 'secondary', true);
    const top = 0.0175;
    const zc = 0.12;
    // 1 cup
    sk.push([-0.42, top, zc]);
    sk.box(0.12, 0.035, 0.09, { pos: [0, 0.0175, 0], s: 'secondary' });
    sk.cyl(0.014, 0.022, 0.06, { pos: [0, 0.035, 0], s: 'secondary', top: false });
    sk.cyl(0.075, 0.025, 0.13, { pos: [0, 0.095, 0], s: { style: 'primary', c: 'accent' } });
    sk.curve([[-0.07, 0.205, 0], [-0.115, 0.19, 0], [-0.105, 0.14, 0], [-0.04, 0.12, 0]], { style: 'secondary', c: 'accent' });
    sk.curve([[0.07, 0.205, 0], [0.115, 0.19, 0], [0.105, 0.14, 0], [0.04, 0.12, 0]], { style: 'secondary', c: 'accent' });
    sk.pop();
    // 2 pennant flag on stand
    sk.push([-0.18, top, zc]);
    sk.box(0.07, 0.02, 0.05, { pos: [0, 0.01, 0], s: 'secondary' });
    sk.line([0, 0.02, 0], [0, 0.28, 0], 'primary');
    sk.poly([[0, 0.27, 0.0], [0.16, 0.225, 0.0], [0, 0.18, 0]], { style: 'primary', c: 'neon' }, true);
    sk.fillShape([[0, 0.27], [0.16, 0.225], [0, 0.18]], '#3a1c20');
    sk.pop();
    // 3 microphone
    sk.push([0.04, top, zc]);
    sk.cyl(0.04, 0.045, 0.012, { s: 'secondary' });
    sk.line([0, 0.012, 0], [0, 0.15, 0], 'primary');
    sk.push([0, 0.15, 0], [0, 0, -0.35, 'XYZ']);
    sk.cyl(0.03, 0.022, 0.07, { s: 'primary' });
    sk.ellipse(0.032, 0.035, 'primary', { cy: 0.1, seg: 18 });
    for (let i = 0; i < 3; i++) sk.line([-0.025, 0.085 + i * 0.015, 0.03], [0.025, 0.085 + i * 0.015, 0.03], { style: 'fine', a: 0.5 });
    sk.pop();
    sk.pop();
    // 4 star trophy
    sk.push([0.24, top, zc]);
    sk.box(0.09, 0.05, 0.07, { pos: [0, 0.025, 0], s: 'secondary' });
    sk.line([0, 0.05, 0], [0, 0.13, 0], 'secondary');
    const star = [];
    for (let i = 0; i < 10; i++) {
      const a = PI / 2 + (i / 10) * TAU;
      const rad = i % 2 ? 0.032 : 0.075;
      star.push([Math.cos(a) * rad, 0.2 + Math.sin(a) * rad, 0]);
    }
    sk.poly(star, { style: 'primary', c: 'accent' }, true);
    sk.fillShape(star.map((p) => [p[0], p[1]]), '#3a2e14');
    sk.pop();
    // 5 ticket stub leaning
    sk.push([0.45, top, zc], [0, 0, -0.18, 'XYZ']);
    sk.poly([[-0.06, 0, 0], [0.06, 0, 0], [0.06, 0.07, 0], [0.05, 0.08, 0], [0.06, 0.09, 0], [0.06, 0.16, 0], [-0.06, 0.16, 0], [-0.06, 0.09, 0], [-0.05, 0.08, 0], [-0.06, 0.07, 0]], 'secondary', true);
    for (let i = 0; i < 6; i++) sk.exact([[-0.045 + i * 0.018, 0.08, 0.001], [-0.037 + i * 0.018, 0.08, 0.001]], 'fine');
    sk.line([-0.035, 0.125, 0.001], [0.035, 0.125, 0.001], { style: 'fine', a: 0.6 });
    sk.line([-0.035, 0.04, 0.001], [0.02, 0.04, 0.001], { style: 'fine', a: 0.6 });
    sk.fillShape([[-0.06, 0], [0.06, 0], [0.06, 0.16], [-0.06, 0.16]], 'objLight', -0.002);
    sk.pop();
    sk.pop();
    addSketch(sk, { id: 'honours' });
    glow(HEX.accent, 0.4, [ROOM.x1 - 0.12, 1.42, -1.38 - 0.42], { opacity: 0.12, kind: 'misc' });
    hit('honours', [ROOM.x1 - 0.13, 1.42, -1.38], [0.28, 0.42, 1.25]);
  }

  // ================================================================== DIPLOMAS (education) — right wall
  reg('education', 'education', {
    focus: { center: [ROOM.x1, 2.05, -1.32], normal: [-1, 0.05, 0.22], size: [1.45, 0.62] },
    anchor: [ROOM.x1 - 0.05, 2.42, -1.32],
  });
  {
    const eds = data.education || [];
    const zs = eds.length > 1 ? [-1.68, -0.98] : [-1.33];
    eds.slice(0, 2).forEach((ed, i) => {
      const [pos, rot] = RIGHT(zs[i], 2.05, 0.02);
      rot[2] = i ? -0.018 : 0.015;
      const api = tex(TX.diplomaTexture(ed, 11 + i * 7));
      const sk = new Sketch('diploma-' + i);
      sk.push(pos, rot);
      sk.box(0.58, 0.46, 0.035, { pos: [0, 0, 0], s: 'primary' });
      sk.rect(0.5, 0.38, 'secondary', { z: 0.0185 });
      sk.poly([[-0.16, 0.2, -0.01], [0, 0.32, -0.015], [0.16, 0.2, -0.01]], { style: 'fine', a: 0.5 });
      sk.circle(0.008, 'fine', { cy: 0.32, z: -0.015, seg: 8 });
      sk.pop();
      addSketch(sk, { id: 'education' });
      const m = plane(api, 0.46, 0.345, { pos: [0, 0, 0], id: 'education' });
      const g = new THREE.Group();
      g.position.set(pos[0], pos[1], pos[2]);
      g.rotation.set(0, rot[1], rot[2], 'YXZ');
      root.add(g);
      g.add(m);
      m.position.set(0, 0, 0.019);
    });
    hit('education', [ROOM.x1 - 0.04, 2.05, -1.33], [0.1, 0.5, eds.length > 1 ? 1.3 : 0.62]);
  }

  // ================================================================== CORKBOARD (projects)
  reg('projects', 'projects', {
    focus: { center: [1.66, 1.7, ROOM.z0], normal: [0, 0, 1], size: [1.24, 0.84] },
    anchor: [1.66, 2.1, ROOM.z0 + 0.05],
  });
  {
    const api = tex(TX.corkboardTexture(data.projects, (data.lab && data.lab.items) || [], data.builds || []));
    const W = 1.12;
    const H = (W * 924) / 1400;
    const c = [1.66, 1.7, ROOM.z0 + 0.03];
    plane(api, W, H, { pos: c, id: 'projects' });
    const sk = new Sketch('corkboard');
    sk.push(c);
    sk.box(W + 0.07, H + 0.07, 0.03, { pos: [0, 0, -0.016], s: 'primary' });
    sk.rect(W, H, 'secondary', { z: 0.002 });
    sk.pop();
    addSketch(sk, { id: 'projects' });
    hit('projects', c, [W + 0.08, H + 0.08, 0.08]);
  }

  // ================================================================== FILING CABINET (intellidocs)
  reg('intellidocs', 'intellidocs', {
    focus: { center: [2.72, 0.72, -1.88], normal: [-0.12, 0.35, 1], size: [0.8, 1.15] },
    anchor: [2.72, 1.32, -2.0],
  });
  {
    const P = [2.72, 0, -2.18];
    const W = 0.5;
    const H = 1.02;
    const D = 0.6;
    const sk = new Sketch('filing');
    sk.push(P);
    sk.box(W, H, D, { pos: [0, H / 2, 0], s: 'heavy' });
    const fz = D / 2 + 0.002;
    const rows = [[0.04, 0.35], [0.37, 0.68], [0.7, 0.99]];
    rows.forEach(([y0, y1], i) => {
      const open = i === 1 ? 0.12 : 0;
      const z = fz + open;
      sk.rect(W - 0.04, y1 - y0 - 0.02, 'primary', { cy: (y0 + y1) / 2, z });
      if (open) {
        for (const x of [-(W - 0.04) / 2, (W - 0.04) / 2]) for (const y of [y0 + 0.01, y1 - 0.01]) sk.line([x, y, fz], [x, y, z], 'secondary');
        for (let k = 0; k < 4; k++) {
          const zz = fz + 0.02 + k * 0.025;
          sk.poly([[-0.17 + k * 0.03, y1 - 0.01, zz], [-0.17 + k * 0.03, y1 + 0.03, zz], [-0.05 + k * 0.03, y1 + 0.03, zz], [-0.05 + k * 0.03, y1 - 0.01, zz]], { style: 'detail', a: 0.7 });
        }
        sk.fill(new THREE.BoxGeometry(W - 0.04, y1 - y0 - 0.02, open).translate(0, (y0 + y1) / 2, fz + open / 2), 'obj');
      }
      sk.poly([[-0.07, (y0 + y1) / 2 + 0.05, z + 0.012], [-0.07, (y0 + y1) / 2 + 0.035, z + 0.012], [0.07, (y0 + y1) / 2 + 0.035, z + 0.012], [0.07, (y0 + y1) / 2 + 0.05, z + 0.012]], 'primary');
      sk.rect(0.09, 0.045, 'fine', { cy: y1 - 0.06, z: z + 0.001 });
    });
    sk.push([W / 2 + 0.002, H / 2, 0], [0, PI / 2, 0]);
    sk.hatchRect(D - 0.04, H - 0.04, { gap: 0.03, angle: 1.2, keep: 0.75, s: 'hatchSoft' });
    sk.pop();
    sk.pop();
    addSketch(sk, { id: 'intellidocs' });
    const top = H;
    const st = new Sketch('paper-stack');
    st.push([P[0], P[1] + top, P[2]]);
    const r2 = mulberry(405);
    for (let i = 0; i < 8; i++) {
      st.push([(r2() - 0.5) * 0.05, 0.004 + i * 0.007, (r2() - 0.5) * 0.05], [-PI / 2, (r2() - 0.5) * 0.35, 0, 'YXZ']);
      st.rect(0.21, 0.297, { style: i === 7 ? 'secondary' : 'fine', a: i === 7 ? 0.9 : 0.5 });
      st.fill(new THREE.PlaneGeometry(0.21, 0.297), 'objLight');
      st.pop();
    }
    // loose sheet hanging over the edge
    st.push([0.17, 0.01, 0.12], [-PI / 2, 0.5, 0, 'YXZ']);
    st.rect(0.21, 0.297, { style: 'fine', a: 0.6 });
    st.pop();
    st.pop();
    addSketch(st, { id: 'intellidocs' });
    const pdf = tex(TX.pdfTexture());
    plane(pdf, 0.2, 0.283, { pos: [P[0] + 0.02, top + 0.062, P[2] + 0.01], rot: [-PI / 2, 0.08, 0], id: 'intellidocs', order: 1 });
    // magnifier
    const mg = new Sketch('magnifier');
    mg.push([P[0] + 0.05, top + 0.075, P[2] + 0.06], [0, 0.6, 0]);
    mg.ellipse(0.065, 0.065, { style: 'heavy', c: 'ink' }, { plane: 'xz', z: 0.0, seg: 30 });
    mg.ellipse(0.055, 0.055, 'fine', { plane: 'xz', z: 0.004, seg: 30 });
    mg.ellipse(0.045, 0.045, { style: 'fine', c: 'ink', a: 0.4 }, { plane: 'xz', z: 0.006, seg: 18, arc: 1.2, start: 3.6 });
    mg.line([0.068, 0, 0.0], [0.2, -0.01, 0.0], 'heavy');
    mg.line([0.068, 0.01, 0.0], [0.2, 0.0, 0.0], 'primary');
    mg.pop();
    addSketch(mg, { id: 'intellidocs' });
    glow('#ffffff', 0.06, [P[0] + 0.03, top + 0.085, P[2] + 0.04], { opacity: 0.35, kind: 'misc' });
    hit('intellidocs', [P[0], 0.58, P[2] + 0.05], [W + 0.08, 1.2, D + 0.2]);
  }

  // ================================================================== MONITOR WALL (lab)
  // A rolling AV cart between the desk and the filing cabinet, with four boxy
  // monitors stacked 2x2, each showing one lab project's poster.
  const LX = 1.68;
  const LZ = -2.2;
  reg('lab', 'lab', {
    focus: { center: [LX, 0.77, -2.04], normal: [0, 0.16, 1], size: [1.06, 0.74] },
    anchor: [LX, 1.22, -2.1],
  });
  {
    const items = ((data.lab && data.lab.items) || []).slice(0, 4);
    const CW = 0.98; // cart
    const CD = 0.44;
    const TOP = 0.42;
    const MW = 0.46; // monitor housing
    const MH = 0.34;
    const MD = 0.28;
    const SW = 0.385; // screen (16:10, matches the posters)
    const SH = SW / 1.6;
    const SY = 0.028; // screen centre above housing centre
    const sk = new Sketch('lab-wall');
    sk.push([LX, 0, LZ]);
    // cart: top, lower shelf, legs, casters
    sk.box(CW, 0.03, CD, { pos: [0, TOP - 0.015, 0], s: 'primary' });
    sk.box(CW - 0.04, 0.022, CD - 0.04, { pos: [0, 0.14, 0], s: 'secondary' });
    for (const x of [-CW / 2 + 0.03, CW / 2 - 0.03]) {
      for (const z of [-CD / 2 + 0.03, CD / 2 - 0.03]) {
        sk.box(0.026, TOP - 0.09, 0.026, { pos: [x, 0.06 + (TOP - 0.09) / 2, z], s: 'secondary' });
        sk.circle(0.026, 'secondary', { cx: x, cy: 0.03, z: z + 0.016, seg: 12 });
        sk.circle(0.008, 'fine', { cx: x, cy: 0.03, z: z + 0.017, seg: 8 });
      }
    }
    sk.push([0, 0.26, CD / 2 - 0.02]);
    sk.hatchRect(CW - 0.1, 0.2, { gap: 0.03, angle: 1.15, keep: 0.45, s: 'hatchSoft' });
    sk.pop();
    // lower shelf: a switch with a row of ports, and a coil of spare cable
    sk.box(0.44, 0.075, 0.26, { pos: [-0.17, 0.14 + 0.011 + 0.0375, -0.02], s: 'primary' });
    for (let i = 0; i < 8; i++) sk.rect(0.026, 0.02, { style: 'fine', a: 0.7 }, { cx: -0.34 + i * 0.036, cy: 0.19, z: 0.111 });
    sk.ellipse(0.11, 0.035, { style: 'fine', a: 0.65 }, { plane: 'xz', cx: 0.25, cy: 0.0, z: 0.16, seg: 22 });
    sk.ellipse(0.09, 0.03, { style: 'fine', a: 0.5 }, { plane: 'xz', cx: 0.26, cy: 0.01, z: 0.17, seg: 22 });
    // monitors: [x, row, zOffset, yaw]
    const mons = [
      [-0.232, 1, 0.012, 0.05],
      [0.238, 1, -0.004, -0.06],
      [-0.236, 0, 0.0, 0.025],
      [0.236, 0, 0.008, -0.03],
    ];
    const frames = mons.map(([x, row, dz, yaw]) => ({ pos: [LX + x, TOP + MH / 2 + row * MH, LZ + dz], yaw }));
    for (const f of frames) {
      sk.push([f.pos[0] - LX, f.pos[1], f.pos[2] - LZ], [0, f.yaw, 0]);
      sk.box(MW, MH, MD, { s: 'heavy' });
      sk.box(0.32, 0.24, 0.13, { pos: [0, 0.01, -MD / 2 - 0.065], s: 'secondary' });
      const fz = MD / 2 + 0.001;
      sk.rect(SW + 0.03, SH + 0.03, 'primary', { cy: SY, z: fz });
      sk.rect(SW + 0.006, SH + 0.006, 'fine', { cy: SY, z: fz + 0.0005 });
      // control strip: knobs and a power led
      sk.circle(0.013, 'secondary', { cx: 0.175, cy: -0.137, z: fz, seg: 10 });
      sk.circle(0.01, 'secondary', { cx: 0.14, cy: -0.137, z: fz, seg: 10 });
      for (let k = 0; k < 4; k++) sk.line([-0.17 + k * 0.016, -0.145, fz], [-0.17 + k * 0.016, -0.128, fz], { style: 'fine', a: 0.5 });
      sk.circle(0.006, 'screen', { cx: -0.2, cy: -0.137, z: fz, seg: 8 });
      // vents on top + shading on the right side
      for (let k = 0; k < 5; k++) sk.line([-0.12 + k * 0.05, MH / 2 + 0.001, -0.08], [-0.12 + k * 0.05, MH / 2 + 0.001, 0.06], { style: 'fine', a: 0.4 });
      sk.push([MW / 2 + 0.002, 0, 0], [0, PI / 2, 0]);
      sk.hatchRect(MD - 0.04, MH - 0.04, { gap: 0.026, angle: 1.2, keep: 0.7, s: 'hatchSoft' });
      sk.pop();
      sk.pop();
    }
    // cables: out of the backs, down the side of the cart, to a power strip on the floor
    const PS = [CW / 2 + 0.17, 0.02, -0.16];
    sk.box(0.3, 0.04, 0.07, { pos: [PS[0], 0.02, PS[2]], rot: [0, -0.5, 0], s: 'secondary' });
    sk.curve([[0.3, TOP + MH * 1.5, -0.2], [0.5, TOP + MH * 1.3, -0.12], [0.53, TOP + 0.1, -0.05], [0.56, 0.12, -0.02], [0.6, 0.03, -0.06], [PS[0] - 0.08, 0.035, PS[2] + 0.02]], { style: 'fine', a: 0.65 });
    sk.curve([[0.32, TOP + MH * 0.5, -0.22], [0.5, TOP + 0.08, -0.14], [0.53, 0.2, -0.1], [0.58, 0.04, -0.12], [PS[0] - 0.02, 0.035, PS[2] - 0.02]], { style: 'fine', a: 0.5 });
    sk.curve([[-0.3, TOP + MH * 1.4, -0.22], [-0.52, TOP + MH, -0.15], [-0.54, TOP - 0.05, -0.08], [-0.53, 0.25, -0.05], [-0.56, 0.03, -0.02], [-0.66, 0.012, 0.06]], { style: 'fine', a: 0.6 });
    sk.curve([[-0.1, 0.17, -0.15], [0.05, 0.1, -0.2], [0.3, 0.05, -0.22], [0.58, 0.03, -0.2], [PS[0] + 0.05, 0.035, PS[2] - 0.01]], { style: 'fine', a: 0.4 });
    sk.pop();
    addSketch(sk, { id: 'lab' });

    // screens: one atlas texture, four quads
    const atlas = tex(TX.labScreensTexture(items));
    const screens = [];
    frames.forEach((f, i) => {
      if (!items[i]) return;
      const g = new THREE.Group();
      g.position.set(...f.pos);
      g.rotation.set(0, f.yaw, 0);
      root.add(g);
      const m = plane(atlas, SW, SH, { pos: [0, SY, MD / 2 + 0.0015], parent: g, id: 'lab', color: '#bcc6c2', uv: atlas.cellUV(i) });
      screens.push({ entry: m.userData.plane, phase: i * 1.7, next: 3 + i * 2.3 + Math.random() * 4, until: 0 });
    });
    atlas.load();
    // label tape on the cart edge
    plane(tex(TX.labelTexture('IN THE LAB', { w: 320, h: 64, size: 25 })), 0.19, 0.038, { pos: [LX - 0.3, TOP - 0.02, LZ + CD / 2 + 0.004], id: 'lab' });
    const lg = plane({ tex: glowTex }, 1.6, 1.15, { pos: [LX, TOP + MH, LZ + MD / 2 + 0.05], additive: true, opacity: 0.1, color: HEX.screen, order: 3 });
    pool(HEX.screen, 1.3, 0.7, [LX, 0.004, LZ + 0.6], [-PI / 2, 0, 0], 0.05, 'screen');
    // activity leds on the switch (the monitors' power leds are pencil dots, no extra draw calls)
    if (anim.leds) {
      const r = mulberry(1212);
      for (let i = 0; i < 2; i++) {
        const s = glow(i ? HEX.accent : HEX.screen, 0.045, [LX - 0.34 + i * 0.07, 0.215, LZ + 0.115], { opacity: 0.85, kind: 'led' });
        anim.leds.push({ s, k: i ? 1 : 0, rate: 0.8 + r() * 3, phase: r() * 10, base: 0.8 });
      }
    }
    anim.lab = { screens, glow: lg, glowBase: 0.1, lit: 0 };
    hit('lab', [LX, (TOP + 2 * MH + 0.04) / 2, LZ + 0.02], [CW + 0.06, TOP + 2 * MH + 0.06, CD + 0.08]);
  }

  // ================================================================== WHITEBOARD (career)
  reg('career', 'career', {
    focus: { center: [3.45, 1.85, ROOM.z0], normal: [-0.08, 0, 1], size: [2.05, 1.32] },
    anchor: [3.45, 2.5, ROOM.z0 + 0.05],
  });
  {
    const api = tex(TX.whiteboardTexture(data.timeline));
    const W = 1.9;
    const H = (W * 960) / 1600;
    const c = [3.45, 1.85, ROOM.z0 + 0.03];
    plane(api, W, H, { pos: c, id: 'career' });
    const sk = new Sketch('whiteboard');
    sk.push(c);
    sk.box(W + 0.06, H + 0.06, 0.03, { pos: [0, 0, -0.016], s: 'heavy' });
    sk.rect(W, H, 'secondary', { z: 0.002 });
    sk.box(1.3, 0.025, 0.07, { pos: [-0.1, -H / 2 - 0.045, 0.03], s: 'primary' });
    for (const [x, col] of [[-0.5, 'ink'], [-0.36, 'accent'], [-0.22, 'neon']]) {
      sk.push([x, -H / 2 - 0.02, 0.04], [0, 0, PI / 2, 'XYZ']);
      sk.cyl(0.011, 0.011, 0.12, { s: { style: 'secondary', c: col }, fill: 'objLight', top: false, bottom: true, sil: true });
      sk.pop();
    }
    sk.box(0.13, 0.04, 0.05, { pos: [0.3, -H / 2 - 0.012, 0.04], s: 'secondary' });
    sk.pop();
    addSketch(sk, { id: 'career' });
    hit('career', c, [W + 0.08, H + 0.14, 0.1]);
  }

  // ================================================================== LED TICKER (live)
  reg('live', 'live', {
    focus: { center: [3.45, 2.78, ROOM.z0], normal: [-0.08, 0, 1], size: [2.0, 0.8] },
    anchor: [3.45, 2.95, ROOM.z0 + 0.08],
  });
  {
    const api = tex(TX.tickerTexture());
    const W = 1.86;
    const H = 0.2;
    const c = [3.45, 2.78, ROOM.z0 + 0.05];
    api.tex.repeat.x = (W / H) * (96 / 4096);
    anim.ticker = api;
    anim.tickerFace = plane(api, W, H, { pos: c, id: 'live' }).userData.plane;
    const sk = new Sketch('ticker');
    sk.push(c);
    sk.box(W + 0.08, H + 0.08, 0.07, { pos: [0, 0, -0.037], s: 'heavy' });
    sk.rect(W, H, 'fine', { z: 0.002 });
    for (const x of [-0.7, 0.7]) sk.box(0.03, 0.13, 0.03, { pos: [x, H / 2 + 0.1, -0.035], s: 'secondary' });
    sk.pop();
    addSketch(sk, { id: 'live' });
    hit('live', c, [W + 0.1, H + 0.12, 0.12]);
  }

  // ================================================================== PHONE (contact)
  reg('contact', 'contact', {
    focus: { center: [0.7, 0.84, -1.98], normal: [0.15, 0.75, 0.75], size: [0.5, 0.38] },
    anchor: [0.7, 1.02, -1.98],
  });
  {
    const P = [0.7, DY, -1.98];
    const sk = new Sketch('phone');
    sk.push(P, [0, -0.35, 0]);
    const body = new THREE.CylinderGeometry(0.115, 0.165, 0.085, 4, 1).rotateY(PI / 4).translate(0, 0.0425, 0);
    sk.edges(body, 'heavy', 20);
    sk.fill(body, 'obj');
    // dial on the top
    sk.push([0, 0.0855, 0.02]);
    sk.ellipse(0.058, 0.058, 'primary', { plane: 'xz', seg: 30 });
    sk.ellipse(0.02, 0.02, 'secondary', { plane: 'xz', seg: 14 });
    for (let i = 0; i < 10; i++) {
      const a = PI * 0.15 + (i / 10) * PI * 1.6;
      sk.ellipse(0.009, 0.009, { style: 'fine', c: 'ink', a: 0.75 }, { plane: 'xz', cx: Math.cos(a) * 0.04, cy: Math.sin(a) * 0.04, seg: 8 });
    }
    sk.line([0.045, 0.002, 0.03], [0.06, 0.002, 0.045], 'accentFine');
    sk.pop();
    // handset
    sk.push([0, 0.105, -0.045]);
    sk.box(0.05, 0.035, 0.065, { pos: [-0.105, 0, 0], s: 'primary' });
    sk.box(0.05, 0.035, 0.065, { pos: [0.105, 0, 0], s: 'primary' });
    sk.curve([[-0.1, 0.017, 0], [-0.05, 0.04, 0], [0.05, 0.04, 0], [0.1, 0.017, 0]], 'primary');
    sk.curve([[-0.1, 0.0, 0.02], [-0.05, 0.022, 0.02], [0.05, 0.022, 0.02], [0.1, 0.0, 0.02]], 'secondary');
    sk.pop();
    // coiled cord
    const coil = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const x = -0.15 - t * 0.12;
      const y = 0.06 - Math.sin(t * PI) * 0.05;
      const z = -0.02 + t * 0.1;
      coil.push([x + Math.cos(t * 40) * 0.012, y + Math.sin(t * 40) * 0.012, z]);
    }
    sk.exact(coil, { style: 'fine', a: 0.55 });
    sk.pop();
    addSketch(sk, { id: 'contact' });
    hit('contact', [P[0], P[1] + 0.07, P[2]], [0.42, 0.18, 0.36], -0.35);
  }

  // ================================================================== MONITOR (terminal)
  reg('terminal', 'terminal', {
    focus: { center: [0.05, 1.13, -2.2], normal: [0, 0.04, 1], size: [0.8, 0.55] },
    anchor: [0.05, 1.42, -2.2],
  });
  {
    const P = [0.05, DY, -2.25];
    const sk = new Sketch('monitor');
    sk.push(P);
    sk.box(0.28, 0.014, 0.19, { pos: [0, 0.007, 0], s: 'primary' });
    sk.box(0.045, 0.24, 0.03, { pos: [0, 0.13, -0.04], s: 'secondary' });
    sk.box(0.7, 0.44, 0.04, { pos: [0, 0.37, 0], s: 'heavy' });
    sk.rect(0.64, 0.385, 'fine', { cy: 0.375, z: 0.0205 });
    sk.circle(0.006, 'accentFine', { cx: 0.31, cy: 0.165, z: 0.021, seg: 8 });
    sk.pop();
    addSketch(sk, { id: 'terminal' });
    const api = tex(TX.monitorTexture());
    anim.monitor = api;
    plane(api, 0.63, 0.38, { pos: [P[0], P[1] + 0.375, P[2] + 0.0215], id: 'terminal' });
    const g = plane({ tex: glowTex }, 1.3, 0.85, { pos: [P[0], P[1] + 0.37, P[2] + 0.05], additive: true, opacity: 0.17, color: HEX.screen, order: 3 });
    glows.push({ obj: g, base: 0.17, kind: 'screen' });
    pool(HEX.screen, 0.9, 0.5, [P[0], DY + 0.003, P[2] + 0.3], [-PI / 2, 0, 0], 0.07, 'screen');
    hit('terminal', [P[0], P[1] + 0.3, P[2]], [0.74, 0.6, 0.22]);
  }

  // ================================================================== WINDOW (left wall, dressing)
  {
    const [pos, rot] = LEFT(-1.55, 1.82, 0.006);
    const api = tex(TX.windowTexture());
    anim.window = api;
    const W = 0.9;
    const H = 1.0;
    const g = new THREE.Group();
    g.position.set(...pos);
    g.rotation.set(0, rot[1], 0);
    root.add(g);
    const m = plane(api, W, H, { pos: [0, 0, 0] });
    g.add(m);
    const sk = new Sketch('window');
    sk.push(pos, rot);
    sk.box(W + 0.08, H + 0.08, 0.06, { pos: [0, 0, 0.0], s: 'heavy', fill: false });
    sk.rect(W, H, 'primary', { z: 0.031 });
    sk.line([0, -H / 2, 0.032], [0, H / 2, 0.032], 'primary');
    sk.line([-W / 2, 0.1, 0.032], [W / 2, 0.1, 0.032], 'primary');
    sk.box(W + 0.2, 0.035, 0.12, { pos: [0, -H / 2 - 0.06, 0.06], s: 'primary' });
    // curtains
    for (const s of [-1, 1]) {
      const x0 = s * (W / 2 + 0.12);
      sk.curve([[x0, H / 2 + 0.12, 0.1], [x0 - s * 0.05, 0.2, 0.12], [x0 + s * 0.02, -0.3, 0.1], [x0 - s * 0.03, -H / 2 - 0.25, 0.11]], 'secondary');
      sk.curve([[x0 + s * 0.1, H / 2 + 0.12, 0.1], [x0 + s * 0.08, 0.1, 0.1], [x0 + s * 0.12, -0.4, 0.1], [x0 + s * 0.1, -H / 2 - 0.25, 0.1]], 'secondary');
      sk.curve([[x0 + s * 0.05, H / 2 + 0.1, 0.11], [x0 + s * 0.02, 0.0, 0.12], [x0 + s * 0.06, -H / 2 - 0.2, 0.11]], { style: 'fine', a: 0.5 });
    }
    sk.line([-W / 2 - 0.3, H / 2 + 0.13, 0.12], [W / 2 + 0.3, H / 2 + 0.13, 0.12], 'primary');
    sk.pop();
    addSketch(sk);
    const wg = plane({ tex: glowTex }, 1.6, 1.6, { pos: [0, 0, 0.05], additive: true, opacity: 0.08, color: '#7f9cff', order: 3 });
    g.add(wg);
    glows.push({ obj: wg, base: 0.08, kind: 'window' });
    pool('#7f9cff', 1.4, 1.0, [ROOM.x0 + 0.8, 0.004, -1.45], [-PI / 2, 0, 0], 0.045, 'window');
  }

  // ================================================================== PLANT (dressing)
  {
    const sk = new Sketch('plant');
    sk.push([4.05, 0, -2.05]);
    sk.cyl(0.17, 0.12, 0.34, { s: 'primary' });
    sk.ellipse(0.15, 0.15, 'fine', { plane: 'xz', z: 0.31, seg: 24 });
    const r = mulberry(73);
    const leaves = [[-0.35, 0.95, 0.1], [0.25, 1.05, 0.05], [-0.1, 1.2, 0.0], [0.38, 0.72, 0.12], [-0.42, 0.62, 0.05], [0.05, 0.85, 0.2], [0.15, 1.18, -0.08]];
    for (const [x, y, z] of leaves) {
      const tip = [x, y, z];
      const base = [x * 0.15, 0.32, z * 0.2];
      const mid = [x * 0.6, y * 0.75 + 0.05, z * 0.6];
      sk.curve([base, mid, tip], 'secondary');
      const n = [-(y - 0.32), x, 0];
      const nl = Math.hypot(n[0], n[1]) || 1;
      const w = 0.07 + r() * 0.04;
      const l1 = [mid[0] + (n[0] / nl) * w, mid[1] + (n[1] / nl) * w, mid[2]];
      const l2 = [mid[0] - (n[0] / nl) * w, mid[1] - (n[1] / nl) * w, mid[2]];
      const s0 = [lerp(base[0], tip[0], 0.35), lerp(base[1], tip[1], 0.35), lerp(base[2], tip[2], 0.35)];
      sk.curve([s0, l1, tip, l2, s0], 'primary');
    }
    sk.pop();
    addSketch(sk);
  }

  // ================================================================== merge static fills
  for (const [shade, gs] of staticFills) {
    const g = mergeGeometries(gs);
    for (const x of gs) x.dispose();
    const mesh = new THREE.Mesh(g, fillMaterial(shade));
    mesh.renderOrder = 0;
    root.add(mesh);
  }

  return { root, hitGroup, hot, props, propHits, staticMats, allPlanes, glows, textures, anim };
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}
