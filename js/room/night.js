// What the room does when nobody is working: the skill constellations that
// show up once the lamp is off, and the wind the fan makes.
import * as THREE from 'three';
import { HEX, mulberry, TAU } from './sketch.js';
import { FONT, makeCanvasTex } from './textures.js';

// ---------------------------------------------------------------------------
// Constellations. Each skill group is drawn as the thing it is about. Stars are
// [x, y, labelSide] in a 0..1 box; the first ones take the skill names.
const L = 'l';
const Rt = 'r';
const T = 't';
const B = 'b';
const FIGURES = [
  { group: 'Languages', at: [-2.75, 2.5], // curly braces
    stars: [[0.34, 0.2, T], [0.24, 0.33, L], [0.13, 0.5, L], [0.66, 0.2, T], [0.76, 0.33, Rt], [0.87, 0.5, Rt], [0.24, 0.67], [0.34, 0.8], [0.76, 0.67], [0.66, 0.8]],
    lines: [[0, 1], [1, 2], [2, 6], [6, 7], [3, 4], [4, 5], [5, 8], [8, 9]] },
  { group: 'Systems & Tools', at: [-2.75, 0.92], // a prompt
    stars: [[0.2, 0.24, T], [0.37, 0.37, Rt], [0.52, 0.5, Rt], [0.36, 0.63, L], [0.2, 0.76, L], [0.56, 0.78, T], [0.72, 0.78, B], [0.88, 0.78, T]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7]] },
  { group: 'Frameworks & Web', at: [0, 2.5], // a browser window
    stars: [[0.14, 0.2, T], [0.5, 0.2, T], [0.86, 0.2, T], [0.14, 0.38, L], [0.86, 0.38, Rt], [0.86, 0.8, B], [0.5, 0.8, B], [0.14, 0.8, L], [0.5, 0.56, B]],
    lines: [[0, 1], [1, 2], [2, 4], [4, 5], [5, 6], [6, 7], [7, 3], [3, 0], [3, 4]] },
  { group: 'Databases', at: [0, 0.92], // a cylinder
    stars: [[0.26, 0.28, L], [0.74, 0.28, Rt], [0.5, 0.86, B], [0.5, 0.19], [0.5, 0.37], [0.26, 0.76], [0.74, 0.76], [0.26, 0.52], [0.74, 0.52], [0.5, 0.61]],
    lines: [[0, 3], [3, 1], [1, 4], [4, 0], [0, 7], [7, 5], [1, 8], [8, 6], [5, 2], [2, 6], [7, 9], [9, 8]] },
  { group: 'Cloud & DevOps', at: [2.75, 2.5], // a cloud
    pick: ['AWS EC2', 'Lambda', 'EKS', 'Docker', 'Kubernetes', 'Jenkins', 'GitHub Actions', 'CI/CD'],
    stars: [[0.12, 0.58, L], [0.27, 0.38, L], [0.47, 0.22, T], [0.68, 0.32, Rt], [0.88, 0.54, Rt], [0.8, 0.76, B], [0.5, 0.78, B], [0.22, 0.76, B]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0]] },
  { group: 'AI & Automation', at: [2.75, 0.92], // a robot
    pick: ['LangChain', 'Claude API', 'Google Gemini', 'ChromaDB', 'Playwright', 'n8n', 'OpenCV', 'TensorFlow'],
    stars: [[0.5, 0.1, Rt], [0.22, 0.32, L], [0.78, 0.32, Rt], [0.22, 0.78, L], [0.78, 0.78, Rt], [0.38, 0.5, B], [0.62, 0.5, T], [0.5, 0.92, B], [0.5, 0.32]],
    lines: [[0, 8], [1, 8], [8, 2], [1, 3], [2, 4], [3, 7], [7, 4]] },
];
const CW = 1300;
const CH = 770;
const PW = 2.66;

function figureTexture(fig, group, seed) {
  const names = (fig.pick ? fig.pick.filter((n) => group.items.includes(n)) : group.items).slice(0, fig.stars.length);
  return makeCanvasTex(CW, CH, (ctx, w, h) => {
    // room around the figure for the labels
    const X = (x) => w * (0.2 + x * 0.6);
    const Y = (y) => h * (0.12 + y * 0.72);
    const r = mulberry(seed);
    for (let i = 0; i < 46; i++) {
      ctx.fillStyle = `rgba(231,226,212,${0.1 + r() * 0.35})`;
      ctx.beginPath();
      ctx.arc(r() * w, r() * h, 0.8 + r() * 1.6, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = HEX.screen;
    ctx.lineCap = 'round';
    for (const [a, b] of fig.lines) {
      const [p, q] = [fig.stars[a], fig.stars[b]];
      // a pencil stroke gone over twice, stopping short of each star
      for (const [lw, al, j] of [[4, 0.8, 0], [2, 0.4, 5]]) {
        const e = () => (r() - 0.5) * j;
        const dx = X(q[0]) - X(p[0]);
        const dy = Y(q[1]) - Y(p[1]);
        const c = 13 / (Math.hypot(dx, dy) || 1);
        ctx.lineWidth = lw;
        ctx.globalAlpha = al;
        ctx.beginPath();
        ctx.moveTo(X(p[0]) + dx * c + e(), Y(p[1]) + dy * c + e());
        ctx.lineTo(X(q[0]) - dx * c + e(), Y(q[1]) - dy * c + e());
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.textBaseline = 'middle';
    fig.stars.forEach(([sx, sy, side], i) => {
      const x = X(sx);
      const y = Y(sy);
      const name = names[i];
      const R = name ? 44 : 22;
      const g = ctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, name ? 'rgba(255,236,190,0.95)' : 'rgba(210,240,228,0.8)');
      g.addColorStop(0.18, name ? 'rgba(242,181,68,0.7)' : 'rgba(143,227,192,0.45)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - R, y - R, R * 2, R * 2);
      if (!name) return;
      ctx.fillStyle = '#fff6df';
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, TAU);
      ctx.fill();
      ctx.font = `700 50px ${FONT.hand}`;
      ctx.fillStyle = HEX.ink;
      ctx.textAlign = side === L ? 'right' : side === Rt ? 'left' : 'center';
      const dx = side === L ? -20 : side === Rt ? 20 : 0;
      const dy = side === T ? -36 : side === B ? 36 : 0;
      ctx.fillText(name, x + dx, y + dy);
    });
    ctx.font = `500 27px ${FONT.mono}`;
    ctx.fillStyle = HEX.screen;
    ctx.textAlign = 'center';
    try { ctx.letterSpacing = '5px'; } catch (e) { /* older browsers */ }
    ctx.fillText(fig.group.toUpperCase(), w / 2, h * 0.955);
  }, { transparent: true });
}

/** Built the first time the lamp goes off, so it costs nothing before that. */
export function createSky(skills) {
  const group = new THREE.Group();
  group.name = 'skill-sky';
  const figs = [];
  const textures = [];
  FIGURES.forEach((fig, i) => {
    const src = (skills.groups || []).find((g) => g.name === fig.group);
    if (!src) return;
    const api = figureTexture(fig, src, 300 + i * 17);
    textures.push(api);
    const mat = new THREE.MeshBasicMaterial({ map: api.tex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(PW, (PW * CH) / CW), mat);
    m.position.set(fig.at[0], fig.at[1], -1.25);
    m.renderOrder = 20;
    group.add(m);
    figs.push({ m, y: fig.at[1], delay: Math.abs(fig.at[0]) * 0.22, phase: i * 1.7 });
  });
  let k = 0; // seconds since the lights went out, runs back down when they return
  return {
    group,
    textures,
    get level() {
      return Math.min(1, k / 1.2);
    },
    update(dt, t, on, still) {
      k = on ? Math.min(3, still ? 3 : k + dt) : Math.max(0, still ? 0 : Math.min(k, 1) - dt * 2.4);
      group.visible = k > 0;
      if (!group.visible) return;
      for (const f of figs) {
        const a = Math.max(0, Math.min(1, on ? (k - 0.25 - f.delay) / 0.8 : k));
        f.m.material.opacity = a * (still ? 1 : 0.9 + Math.sin(t * 1.3 + f.phase) * 0.1);
        f.m.position.y = f.y + (still ? 0 : Math.sin(t * 0.4 + f.phase) * 0.016 - (1 - a) * 0.12);
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Wind: pencil gusts leaving the fan, and loose papers on the floor that lift
// when it sweeps past them.
const SHEETS = [
  { at: [-1.02, 0.2], rot: 0.4 },
  { at: [-0.52, 0.42], rot: -0.7 },
  { at: [-0.34, -0.3], rot: 1.1 },
  { at: [0.2, 0.02], rot: 0.15 },
];

function sheetTexture(seed) {
  return makeCanvasTex(120, 160, (ctx, w, h) => {
    const r = mulberry(seed);
    ctx.fillStyle = '#12161f';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = HEX.ink;
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.55;
    for (let y = 34; y < h - 20; y += 20) {
      ctx.beginPath();
      ctx.moveTo(20, y + r() * 3);
      ctx.lineTo(w * (0.45 + r() * 0.4), y + r() * 3);
      ctx.stroke();
    }
  });
}

export function createWind(fan) {
  const group = new THREE.Group();
  const textures = [];
  const gusts = [];
  const r = mulberry(88);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const amp = 0.02 + r() * 0.03;
    const pts = [];
    for (let j = 0; j <= 14; j++) pts.push(new THREE.Vector3(0, Math.sin((j / 14) * 7 + i) * amp, (j / 14) * (0.3 + r() * 0.02)));
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.0032, 4);
    const mat = new THREE.MeshBasicMaterial({ color: HEX.ink, transparent: true, opacity: 0, depthWrite: false });
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = 6;
    fan.head.add(m);
    gusts.push({ m, x: Math.cos(a) * 0.15, y: Math.sin(a) * 0.15, p: i / 7, v: 0.62 + r() * 0.25 });
  }
  const sheets = SHEETS.map((s, i) => {
    const api = sheetTexture(40 + i);
    textures.push(api);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.2), new THREE.MeshBasicMaterial({ map: api.tex, side: THREE.DoubleSide, toneMapped: false }));
    m.rotation.order = 'YXZ';
    m.position.set(s.at[0], 0.008 + i * 0.001, s.at[1]);
    m.rotation.set(-Math.PI / 2, s.rot, 0);
    group.add(m);
    return { m, ...s, g: 0, phase: i * 2.1 };
  });
  return {
    group,
    textures,
    /** everything loose jumps (the fan just hit the floor) */
    puff() {
      for (const s of sheets) s.g = 1.5;
    },
    update(dt, t, dim) {
      const power = Math.max(0, fan.spin / 11) * (fan.mode === 'up' ? 1 : 0);
      for (const u of gusts) {
        u.p += dt * u.v * (0.3 + power * 0.7);
        if (u.p > 1) u.p -= 1;
        const spread = 1 + u.p * 0.9;
        u.m.position.set(u.x * spread, u.y * spread, 0.08 + u.p * 1.05);
        u.m.material.opacity = Math.sin(Math.PI * u.p) * 0.42 * power * (1 - dim);
      }
      const yaw = fan.group.rotation.y + fan.head.rotation.y;
      for (const s of sheets) {
        const dx = s.at[0] - fan.group.position.x;
        const dz = s.at[1] - fan.group.position.z;
        const off = Math.abs(Math.atan2(dx, dz) - yaw);
        const want = power * Math.max(0, 1 - off / 0.34);
        s.g += (want - s.g) * Math.min(1, dt * (want > s.g ? 3.2 : 1.5));
        const g = s.g;
        const d = Math.hypot(dx, dz) || 1;
        s.m.position.set(s.at[0] + (dx / d) * g * 0.26, 0.008 + g * (0.17 + Math.sin(t * 6 + s.phase) * 0.05), s.at[1] + (dz / d) * g * 0.26);
        s.m.rotation.set(-Math.PI / 2 + g * (0.45 + Math.sin(t * 8 + s.phase) * 0.45), s.rot + g * Math.sin(t * 2.3 + s.phase) * 0.6, g * Math.cos(t * 7 + s.phase) * 0.35);
        s.m.material.color.setScalar(1 - dim * 0.75);
      }
    },
  };
}
