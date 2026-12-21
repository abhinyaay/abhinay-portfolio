// Canvas textures for boards, screens and posters. Everything is drawn with a
// seeded "pencil" so it looks the same on every load.

import * as THREE from 'three';
import { HEX, canvasPen, mulberry, hashStr, TAU } from './sketch.js';

export const FONT = {
  hand: '"Caveat", "Segoe Print", cursive',
  mono: '"JetBrains Mono", ui-monospace, Menlo, monospace',
  serif: '"Instrument Serif", Georgia, serif',
  body: '"Geist", system-ui, sans-serif',
};

let ANISO = 4;
export function setAnisotropy(n) {
  ANISO = n;
}

export function makeCanvasTex(w, h, draw, { transparent = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = ANISO;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  const api = {
    canvas: c,
    ctx,
    tex,
    transparent,
    redraw(...args) {
      ctx.save();
      ctx.clearRect(0, 0, w, h);
      draw(ctx, w, h, ...args);
      ctx.restore();
      tex.needsUpdate = true;
    },
  };
  api.redraw();
  return api;
}

function paper(ctx, w, h, base = '#151920', seed = 1, grain = 0.05) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  const r = mulberry(seed);
  const n = Math.round((w * h) / 90);
  for (let i = 0; i < n; i++) {
    const v = r();
    ctx.fillStyle = v > 0.5 ? `rgba(231,226,212,${grain * r()})` : `rgba(0,0,0,${grain * 1.4 * r()})`;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 1.5, 1 + r() * 1.5);
  }
}

function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const wd of words) {
    const t = cur ? cur + ' ' + wd : wd;
    if (ctx.measureText(t).width > maxW && cur) {
      lines.push(cur);
      cur = wd;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

// Soft radial glow (white) — tinted by material colour.
export function glowTexture() {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.16)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// Very soft pool (for lamp light on surfaces).
export function poolTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.6)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------------------
// Neon sign. Two textures: lit (additive) and the unlit glass tube.
export function neonTextures(text) {
  const W = 1024;
  const H = 300;
  const font = `700 214px ${FONT.hand}`;
  const lit = makeCanvasTex(W, H, (ctx, w, h) => {
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const x = w / 2;
    const y = h / 2 + 8;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // outer glow
    ctx.shadowColor = 'rgba(255,70,80,0.95)';
    ctx.shadowBlur = 38;
    ctx.strokeStyle = 'rgba(255,80,90,0.9)';
    ctx.lineWidth = 9;
    ctx.strokeText(text, x, y);
    ctx.shadowBlur = 16;
    ctx.strokeText(text, x, y);
    // tube
    ctx.shadowBlur = 6;
    ctx.shadowColor = 'rgba(255,120,120,1)';
    ctx.strokeStyle = 'rgba(255,140,140,1)';
    ctx.lineWidth = 4.5;
    ctx.strokeText(text, x, y);
    // hot core
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,236,232,0.95)';
    ctx.lineWidth = 1.6;
    ctx.strokeText(text, x, y);
  }, { transparent: true });
  const off = makeCanvasTex(W, H, (ctx, w, h) => {
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(150,80,84,0.55)';
    ctx.lineWidth = 4;
    ctx.strokeText(text, w / 2, h / 2 + 8);
    ctx.strokeStyle = 'rgba(231,226,212,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeText(text, w / 2, h / 2 + 8);
  }, { transparent: true });
  return { lit, off };
}

// ---------------------------------------------------------------------------
// India map poster.
const INDIA = [
  [68.2, 23.6], [69.2, 24.3], [70.6, 24.4], [71.0, 25.5], [70.2, 26.4], [69.6, 27.1], [70.6, 28.0], [72.0, 28.4],
  [73.3, 29.8], [74.5, 31.0], [75.3, 32.3], [74.4, 32.9], [73.9, 33.8], [74.3, 34.8], [73.6, 35.9], [74.6, 36.8],
  [75.9, 36.6], [77.0, 35.6], [78.1, 35.5], [79.6, 35.6], [80.3, 35.2], [79.5, 33.4], [78.9, 32.5], [78.6, 31.6],
  [79.6, 30.9], [80.3, 30.4], [81.0, 30.1], [80.2, 29.1], [81.4, 28.3], [83.0, 27.4], [84.6, 27.3], [85.9, 26.6],
  [87.0, 26.4], [88.1, 26.4], [88.2, 27.6], [88.8, 27.4], [88.9, 26.8], [90.4, 26.9], [92.0, 26.9], [91.8, 27.7],
  [93.0, 28.3], [94.6, 29.2], [95.6, 29.3], [96.4, 29.0], [97.3, 28.3], [96.5, 27.6], [97.0, 27.1], [95.9, 26.5],
  [95.1, 26.0], [94.7, 25.2], [94.2, 23.9], [93.4, 23.6], [93.3, 22.6], [92.7, 22.0], [92.3, 23.3], [91.8, 24.1],
  [91.4, 23.2], [91.2, 24.0], [92.2, 24.3], [92.4, 25.0], [90.4, 25.2], [89.8, 25.4], [89.8, 26.1], [88.6, 26.3],
  [88.4, 25.4], [89.0, 25.0], [88.5, 24.3], [88.9, 23.4], [89.0, 22.0], [88.0, 21.6], [87.0, 21.4], [86.6, 20.4],
  [85.2, 19.5], [84.1, 18.3], [82.4, 16.7], [81.3, 15.9], [80.2, 15.3], [80.3, 13.4], [79.9, 11.6], [79.8, 10.3],
  [79.2, 9.9], [78.3, 8.9], [77.5, 8.1], [76.6, 8.9], [76.2, 10.3], [75.7, 11.4], [74.9, 12.8], [74.4, 14.4],
  [73.8, 15.7], [73.3, 17.0], [72.9, 18.8], [72.8, 20.4], [72.6, 21.4], [72.9, 22.2], [72.4, 22.3], [72.1, 21.6],
  [71.2, 20.8], [70.4, 20.9], [69.1, 22.3], [69.7, 22.7], [70.4, 23.0], [69.4, 23.1],
];
const CITY = {
  Agra: [78.01, 27.18],
  Noida: [77.39, 28.54],
  Pune: [73.86, 18.52],
};
export const MAP_SIZE = [720, 900];
function mapXY(lon, lat) {
  const k = 19.6;
  return [92 + (lon - 68) * k * 0.93, 112 + (37.2 - lat) * k];
}
// UV (0..1, origin bottom-left) of each city on the map texture.
export function mapCityUV(name) {
  const [x, y] = mapXY(...CITY[name]);
  return [x / MAP_SIZE[0], 1 - y / MAP_SIZE[1]];
}

export function mapTexture(stops) {
  return makeCanvasTex(MAP_SIZE[0], MAP_SIZE[1], (ctx, w, h) => {
    paper(ctx, w, h, '#141820', 7, 0.06);
    const pen = canvasPen(ctx, 1234);
    // border
    pen.rect(22, 22, w - 44, h - 44, { w: 2, alpha: 0.6, color: HEX.ink2 });
    pen.rect(32, 32, w - 64, h - 64, { w: 1, alpha: 0.35, color: HEX.ink2, passes: 1 });
    // title
    ctx.fillStyle = HEX.ink2;
    ctx.font = `500 22px ${FONT.mono}`;
    ctx.textAlign = 'left';
    ctx.fillText('I N D I A', 58, 76);
    ctx.textAlign = 'right';
    ctx.font = `400 16px ${FONT.mono}`;
    ctx.fillStyle = HEX.ink3;
    ctx.fillText('N ↑', w - 58, 76);
    // graticule (faint)
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = HEX.ink2;
    ctx.setLineDash([3, 7]);
    for (let lat = 10; lat <= 35; lat += 5) {
      const [, y] = mapXY(70, lat);
      ctx.beginPath();
      ctx.moveTo(44, y);
      ctx.lineTo(w - 44, y);
      ctx.stroke();
    }
    for (let lon = 70; lon <= 95; lon += 5) {
      const [x] = mapXY(lon, 20);
      ctx.beginPath();
      ctx.moveTo(x, 96);
      ctx.lineTo(x, h - 150);
      ctx.stroke();
    }
    ctx.restore();
    // outline
    const pts = INDIA.map(([lo, la]) => mapXY(lo, la));
    ctx.save();
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = 'rgba(231,226,212,0.035)';
    ctx.fill();
    ctx.clip();
    pen.hatch(0, 0, w, h, { gap: 11, alpha: 0.13, color: HEX.ink2, angle: -Math.PI / 3.2 });
    ctx.restore();
    pen.poly(pts, { closed: true, w: 2.3, alpha: 0.85, color: HEX.ink, jitter: 1.4, bow: 0.6 });
    // route
    const P = Object.fromEntries(Object.entries(CITY).map(([k, v]) => [k, mapXY(...v)]));
    ctx.save();
    ctx.strokeStyle = HEX.accent;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([9, 8]);
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.moveTo(...P.Agra);
    ctx.quadraticCurveTo(P.Agra[0] + 18, P.Agra[1] - 22, ...P.Noida);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(...P.Noida);
    ctx.quadraticCurveTo(P.Noida[0] - 150, P.Noida[1] + 70, ...P.Pune);
    ctx.stroke();
    // arrow head near Pune
    ctx.setLineDash([]);
    const a = Math.atan2(P.Pune[1] - (P.Noida[1] + 70), P.Pune[0] - (P.Noida[0] - 150));
    ctx.beginPath();
    ctx.moveTo(P.Pune[0] - Math.cos(a) * 14 + Math.cos(a - 0.5) * -14, P.Pune[1] - Math.sin(a) * 14 + Math.sin(a - 0.5) * -14);
    ctx.lineTo(P.Pune[0] - Math.cos(a) * 14, P.Pune[1] - Math.sin(a) * 14);
    ctx.lineTo(P.Pune[0] - Math.cos(a) * 14 + Math.cos(a + 0.5) * -14, P.Pune[1] - Math.sin(a) * 14 + Math.sin(a + 0.5) * -14);
    ctx.stroke();
    ctx.restore();
    // pins
    for (const [name, [x, y]] of Object.entries(P)) {
      ctx.save();
      ctx.shadowColor = 'rgba(242,181,68,0.9)';
      ctx.shadowBlur = 16;
      ctx.fillStyle = HEX.accent;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.arc(x - 2, y - 2, 2.2, 0, TAU);
      ctx.fill();
      ctx.restore();
      void name;
    }
    // labels
    ctx.fillStyle = HEX.ink;
    ctx.font = `700 40px ${FONT.hand}`;
    ctx.textAlign = 'left';
    ctx.fillText('Agra', P.Agra[0] + 16, P.Agra[1] + 26);
    ctx.textAlign = 'right';
    ctx.fillText('Noida', P.Noida[0] - 14, P.Noida[1] - 12);
    ctx.fillText('Pune', P.Pune[0] - 16, P.Pune[1] + 12);
    ctx.font = `500 25px ${FONT.hand}`;
    ctx.fillStyle = HEX.ink2;
    ctx.textAlign = 'left';
    const st = stops || [];
    const note = (city) => (st.find((s) => s.city === city) || {}).what || '';
    ctx.fillText(note('Agra'), P.Agra[0] + 16, P.Agra[1] + 52);
    ctx.textAlign = 'right';
    ctx.fillText(note('Noida'), P.Noida[0] - 14, P.Noida[1] - 46);
    ctx.fillText(note('Pune'), P.Pune[0] - 16, P.Pune[1] + 40);
    // caption
    ctx.textAlign = 'center';
    ctx.fillStyle = HEX.ink;
    ctx.font = `700 50px ${FONT.hand}`;
    ctx.fillText('Agra → Noida → Pune', w / 2, h - 92);
    ctx.font = `400 15px ${FONT.mono}`;
    ctx.fillStyle = HEX.ink3;
    ctx.fillText('THE ROUTE SO FAR', w / 2, h - 56);
  });
}

// ---------------------------------------------------------------------------
export function monitorTexture() {
  const lines = [
    ['dim', 'OnCallOS · tty1'],
    ['', ''],
    ['p', 'whoami'],
    ['o', 'abhinay · full-stack & cloud engineer'],
    ['p', 'cat now.txt'],
    ['o', 'pg-dac done. building. open to work.'],
    ['', ''],
    ['dim', "type 'help' to start"],
    ['cur', ''],
  ];
  return makeCanvasTex(640, 400, (ctx, w, h, blink = true) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#081611');
    g.addColorStop(1, '#050d0a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.font = `500 23px ${FONT.mono}`;
    ctx.textBaseline = 'top';
    let y = 26;
    ctx.shadowColor = 'rgba(143,227,192,0.7)';
    ctx.shadowBlur = 6;
    for (const [k, t] of lines) {
      if (k === 'dim') {
        ctx.fillStyle = 'rgba(143,227,192,0.45)';
        ctx.fillText(t, 26, y);
      } else if (k === 'p' || k === 'cur') {
        ctx.fillStyle = HEX.screen;
        const pr = 'abhinay@oncall:~$ ';
        ctx.fillText(pr, 26, y);
        const pw = ctx.measureText(pr).width;
        ctx.fillStyle = '#e8fff4';
        ctx.fillText(t, 26 + pw, y);
        if (k === 'cur' && blink) {
          ctx.fillStyle = HEX.screen;
          ctx.fillRect(26 + pw + 2, y + 2, 13, 24);
        }
      } else if (k === 'o') {
        ctx.fillStyle = 'rgba(143,227,192,0.8)';
        ctx.fillText(t, 26, y);
      }
      y += 38;
    }
    ctx.shadowBlur = 0;
    // scanlines
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let i = 0; i < h; i += 3) ctx.fillRect(0, i, w, 1);
    // vignette
    const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.7);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  });
}

// ---------------------------------------------------------------------------
// TV: 2x2 video call of little cartoon faces.
export function tvTexture() {
  const people = [
    { skin: '#c99a74', hair: '#2a1d16', bg: '#1f2a3a', style: 'short' },
    { skin: '#e0b48f', hair: '#4b2e1c', bg: '#2b2333', style: 'long' },
    { skin: '#a8744f', hair: '#16110e', bg: '#1d2b26', style: 'bun' },
    { skin: '#d5a882', hair: '#6b4a2c', bg: '#2d2620', style: 'cap' },
  ];
  return makeCanvasTex(480, 360, (ctx, w, h, t = 0) => {
    ctx.fillStyle = '#0b1016';
    ctx.fillRect(0, 0, w, h);
    const pad = 10;
    const top = 30;
    const bottom = 34;
    const cw = (w - pad * 3) / 2;
    const ch = (h - top - bottom - pad) / 2;
    const speaker = Math.floor(t / 2.6) % 4;
    people.forEach((p, i) => {
      const cx0 = pad + (i % 2) * (cw + pad);
      const cy0 = top + Math.floor(i / 2) * (ch + pad);
      ctx.fillStyle = p.bg;
      ctx.fillRect(cx0, cy0, cw, ch);
      const fx = cx0 + cw / 2;
      const fy = cy0 + ch * 0.58;
      const R = ch * 0.27;
      // shoulders
      ctx.fillStyle = ['#3d5a80', '#7a4b5e', '#4f6b4a', '#7a6340'][i];
      ctx.beginPath();
      ctx.ellipse(fx, cy0 + ch + 6, R * 1.9, R * 1.25, 0, Math.PI, TAU);
      ctx.fill();
      // hair back
      ctx.fillStyle = p.hair;
      if (p.style === 'long') {
        ctx.beginPath();
        ctx.ellipse(fx, fy + R * 0.25, R * 1.2, R * 1.35, 0, 0, TAU);
        ctx.fill();
      }
      // head
      ctx.fillStyle = p.skin;
      ctx.beginPath();
      ctx.ellipse(fx, fy, R, R * 1.1, 0, 0, TAU);
      ctx.fill();
      // hair top
      ctx.fillStyle = p.hair;
      ctx.beginPath();
      if (p.style === 'cap') {
        ctx.fillStyle = '#b5443c';
        ctx.ellipse(fx, fy - R * 0.55, R * 1.05, R * 0.6, 0, Math.PI, TAU);
        ctx.fill();
        ctx.fillRect(fx - R * 0.2, fy - R * 0.62, R * 1.5, R * 0.18);
      } else {
        ctx.ellipse(fx, fy - R * 0.55, R * 1.02, R * 0.62, 0, Math.PI, TAU);
        ctx.fill();
        if (p.style === 'bun') {
          ctx.beginPath();
          ctx.arc(fx, fy - R * 1.3, R * 0.35, 0, TAU);
          ctx.fill();
        }
      }
      // eyes (blink sometimes)
      const blink = ((t * 1.3 + i * 1.7) % 4) < 0.12;
      ctx.fillStyle = '#16120f';
      if (blink) {
        ctx.fillRect(fx - R * 0.45, fy - R * 0.08, R * 0.25, 2);
        ctx.fillRect(fx + R * 0.2, fy - R * 0.08, R * 0.25, 2);
      } else {
        ctx.beginPath();
        ctx.arc(fx - R * 0.33, fy - R * 0.06, R * 0.1, 0, TAU);
        ctx.arc(fx + R * 0.33, fy - R * 0.06, R * 0.1, 0, TAU);
        ctx.fill();
      }
      // mouth (talks if speaker)
      const open = i === speaker ? Math.abs(Math.sin(t * 13 + i)) * R * 0.22 : 0;
      ctx.fillStyle = '#5a2a24';
      ctx.beginPath();
      ctx.ellipse(fx, fy + R * 0.45, R * 0.28, 2 + open, 0, 0, TAU);
      ctx.fill();
      // name chip
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(cx0 + 6, cy0 + ch - 22, 58, 16);
      ctx.fillStyle = '#e7e2d4';
      ctx.font = `500 11px ${FONT.mono}`;
      ctx.textBaseline = 'middle';
      ctx.fillText(['YOU', 'PEER 1', 'PEER 2', 'POD-01'][i], cx0 + 11, cy0 + ch - 14);
      // speaker frame
      if (i === speaker) {
        ctx.strokeStyle = HEX.accent;
        ctx.lineWidth = 3;
        ctx.strokeRect(cx0 + 1.5, cy0 + 1.5, cw - 3, ch - 3);
      }
    });
    // header
    ctx.textBaseline = 'middle';
    const on = Math.floor(t * 1.4) % 2 === 0;
    ctx.fillStyle = on ? '#ff4b4b' : '#7a2a2a';
    ctx.beginPath();
    ctx.arc(18, 15, 5.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#e7e2d4';
    ctx.font = `600 13px ${FONT.mono}`;
    ctx.fillText('LIVE', 30, 15);
    ctx.fillStyle = 'rgba(231,226,212,0.6)';
    ctx.textAlign = 'right';
    ctx.fillText('ORBIT LEARN · STUDY GROUP', w - 12, 15);
    ctx.textAlign = 'left';
    // footer controls
    const by = h - 17;
    const icons = [w / 2 - 54, w / 2 - 18, w / 2 + 18, w / 2 + 54];
    icons.forEach((x, i) => {
      ctx.fillStyle = i === 3 ? '#d9534f' : 'rgba(231,226,212,0.18)';
      ctx.beginPath();
      ctx.arc(x, by, 11, 0, TAU);
      ctx.fill();
    });
    // CRT
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < h; i += 3) ctx.fillRect(0, i, w, 1);
    const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, w * 0.68);
    v.addColorStop(0, 'rgba(150,200,255,0.05)');
    v.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  });
}

// ---------------------------------------------------------------------------
// Sky outside the window, by the hour in Pune. Everything stays muted so the
// lamp and the neon keep the room.
const SKIES = {
  night: { stops: ['#070b16', '#0e1730', '#1b2442'], stars: 140, moon: true, city: '#05070d', lit: 0.18 },
  dawn: { stops: ['#1a2340', '#5a4a5e', '#b0705a'], stars: 24, sun: [0.3, 0.7, 30, '#f0b27a'], city: '#0d0f1a', lit: 0.1 },
  day: { stops: ['#33506e', '#54738c', '#8497a0'], stars: 0, sun: [0.7, 0.2, 30, '#efe6cf'], clouds: true, city: '#1c2733', lit: 0 },
  dusk: { stops: ['#1c1d3a', '#5c3a56', '#c06a48'], stars: 18, sun: [0.66, 0.68, 34, '#f29a55'], city: '#0b0a14', lit: 0.2 },
};
export function skyPhase(now = Date.now()) {
  const h = ((now / 3600000 + 5.5) % 24 + 24) % 24; // IST, no DST
  if (h < 5 || h >= 19) return 'night';
  if (h < 7) return 'dawn';
  if (h < 17) return 'day';
  return 'dusk';
}
export function windowTexture() {
  return makeCanvasTex(512, 560, (ctx, w, h) => {
    const sky = SKIES[skyPhase()];
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sky.stops[0]);
    g.addColorStop(0.6, sky.stops[1]);
    g.addColorStop(1, sky.stops[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const r = mulberry(99);
    for (let i = 0; i < sky.stars; i++) {
      const x = r() * w;
      const y = r() * h * (sky.moon ? 0.75 : 0.35);
      const s = r() < 0.08 ? 2.2 : 1.1;
      ctx.fillStyle = `rgba(235,235,255,${0.25 + r() * 0.6})`;
      ctx.fillRect(x, y, s, s);
    }
    if (sky.moon) {
      ctx.save();
      ctx.shadowColor = 'rgba(240,230,200,0.8)';
      ctx.shadowBlur = 30;
      ctx.fillStyle = '#efe6cf';
      ctx.beginPath();
      ctx.arc(w * 0.7, h * 0.22, 34, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#0a1022';
      ctx.beginPath();
      ctx.arc(w * 0.7 + 14, h * 0.22 - 8, 30, 0, TAU);
      ctx.fill();
    }
    if (sky.sun) {
      const [sx, sy, sr, sc] = sky.sun;
      ctx.save();
      ctx.shadowColor = sc;
      ctx.shadowBlur = 46;
      ctx.fillStyle = sc;
      ctx.beginPath();
      ctx.arc(w * sx, h * sy, sr, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    if (sky.clouds) {
      ctx.strokeStyle = 'rgba(231,226,212,0.42)';
      ctx.lineWidth = 2;
      for (const [cx, cy, s] of [[120, 130, 1], [330, 230, 0.8], [90, 290, 0.65]]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 24 * s, Math.PI, TAU * 0.92);
        ctx.arc(cx + 36 * s, cy - 10 * s, 30 * s, Math.PI * 1.1, TAU * 0.94);
        ctx.arc(cx + 78 * s, cy, 22 * s, Math.PI * 1.2, TAU);
        ctx.lineTo(cx - 24 * s, cy);
        ctx.stroke();
      }
    }
    // skyline
    ctx.fillStyle = sky.city;
    let x = 0;
    const rr = mulberry(5);
    const blds = [];
    while (x < w) {
      const bw = 30 + rr() * 60;
      const bh = 60 + rr() * 150;
      blds.push([x, h - bh, bw, bh]);
      ctx.fillRect(x, h - bh, bw, bh);
      x += bw + 2;
    }
    for (const [bx, by, bw, bh] of blds) {
      for (let yy = by + 10; yy < by + bh - 8; yy += 14) {
        for (let xx = bx + 6; xx < bx + bw - 8; xx += 11) {
          if (rr() < sky.lit) {
            ctx.fillStyle = rr() < 0.7 ? 'rgba(242,181,68,0.75)' : 'rgba(180,210,255,0.5)';
            ctx.fillRect(xx, yy, 4, 6);
          }
        }
      }
    }
  });
}

// ---------------------------------------------------------------------------
// Whiteboard: real milestones alternate above/below the axis; the self-taught
// learning tracks (kind: 'track') sit in their own lighter, dashed lane at the bottom.
export function whiteboardTexture(timeline) {
  return makeCanvasTex(1600, 960, (ctx, w, h) => {
    paper(ctx, w, h, '#161b22', 31, 0.05);
    // chalk smudges
    const r = mulberry(77);
    for (let i = 0; i < 18; i++) {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, 'rgba(231,226,212,0.035)');
      g.addColorStop(1, 'rgba(231,226,212,0)');
      ctx.save();
      ctx.translate(r() * w, r() * h);
      ctx.scale(80 + r() * 220, 30 + r() * 80);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    const pen = canvasPen(ctx, 4242);
    ctx.fillStyle = HEX.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `700 104px ${FONT.hand}`;
    ctx.fillText('the road so far', 80, 140);
    pen.smooth([[84, 166], [300, 158], [560, 164], [700, 156]], { w: 3, alpha: 0.7, color: HEX.accent });
    ctx.fillStyle = HEX.ink3;
    ctx.font = `500 30px ${FONT.hand}`;
    ctx.textAlign = 'right';
    ctx.fillText('next: full-stack · cloud · devops →', w - 90, 132);

    const all = timeline || [];
    const items = all.filter((t) => t.kind !== 'track');
    const tracks = all.filter((t) => t.kind === 'track');
    const n = items.length;
    const x0 = 120;
    const x1 = w - 120;
    const yA = 500;
    const wob = (x) => Math.sin(((x - x0) / (x1 - x0)) * 7.3) * 6;
    const axis = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      axis.push([x0 + (x1 - x0) * t, yA + Math.sin(t * 7.3) * 6]);
    }
    pen.poly(axis, { w: 3.2, alpha: 0.9, color: HEX.ink, bow: 0 });
    pen.poly([[x1 - 26, yA - 16], [x1 + 4, yA + 1], [x1 - 24, yA + 18]], { w: 3, alpha: 0.9 });
    items.forEach((it, i) => {
      const x = x0 + 60 + ((x1 - x0 - 140) * i) / Math.max(1, n - 1);
      const y = yA + wob(x);
      const up = i % 2 === 0;
      ctx.save();
      if (it.now) {
        ctx.shadowColor = 'rgba(242,181,68,0.8)';
        ctx.shadowBlur = 14;
      }
      ctx.fillStyle = it.now ? HEX.accent : HEX.ink;
      ctx.beginPath();
      ctx.arc(x, y, it.now ? 12 : 8, 0, TAU);
      ctx.fill();
      ctx.restore();
      pen.line(x, y + (up ? -16 : 16), x, y + (up ? -56 : 56), { w: 2, alpha: 0.55, color: HEX.ink2 });
      const ty = up ? y - 236 : y + 86;
      ctx.textAlign = 'center';
      ctx.fillStyle = it.now ? HEX.accent : HEX.ink2;
      ctx.font = `500 25px ${FONT.mono}`;
      const when = it.end ? `${it.when} – ${it.end}` : it.when;
      ctx.fillText(when.toUpperCase(), x, ty);
      ctx.fillStyle = HEX.ink;
      ctx.font = `700 50px ${FONT.hand}`;
      const tl = wrap(ctx, it.title, 300);
      tl.forEach((l, k) => ctx.fillText(l, x, ty + 52 + k * 46));
      ctx.fillStyle = HEX.ink2;
      ctx.font = `500 33px ${FONT.hand}`;
      const sub = [it.org, it.place].filter(Boolean).join(', ');
      wrap(ctx, sub, 290).forEach((l, k) => ctx.fillText(l, x, ty + 52 + tl.length * 46 + k * 32));
      if (it.now) {
        ctx.save();
        ctx.fillStyle = HEX.accent;
        ctx.font = `700 44px ${FONT.hand}`;
        ctx.textAlign = 'left';
        ctx.translate(x + 30, y - 40);
        ctx.rotate(-0.12);
        ctx.fillText('← now', 0, 0);
        ctx.restore();
        pen.circle(x, y, 26, { w: 2.4, color: HEX.accent, alpha: 0.85 });
      }
    });

    // learning tracks: a dashed lane, drawn lighter than the milestones
    if (tracks.length) {
      const yL = 836;
      const lx0 = 120;
      const lx1 = w - 120;
      ctx.fillStyle = HEX.ink3;
      ctx.font = `500 19px ${FONT.mono}`;
      ctx.textAlign = 'left';
      ctx.fillText('ON THE SIDE · SELF-TAUGHT', lx0, yL - 26);
      ctx.save();
      ctx.setLineDash([14, 12]);
      pen.line(lx0, yL, lx1, yL + 3, { w: 2, alpha: 0.45, color: HEX.ink2, passes: 1, over: 0 });
      ctx.restore();
      const m = tracks.length;
      const span = (lx1 - lx0) / m;
      tracks.forEach((t, i) => {
        const cx = lx0 + span * (i + 0.5);
        ctx.save();
        ctx.setLineDash([5, 6]);
        pen.circle(cx, yL + 1.5, 9, { w: 1.6, alpha: 0.6, color: HEX.ink2, passes: 1 });
        ctx.restore();
        ctx.textAlign = 'center';
        ctx.fillStyle = HEX.ink3;
        ctx.font = `500 21px ${FONT.mono}`;
        ctx.fillText(String(t.when).toUpperCase(), cx, yL + 46);
        ctx.fillStyle = HEX.ink2;
        ctx.globalAlpha = 0.85;
        ctx.font = `600 38px ${FONT.hand}`;
        wrap(ctx, t.title, span - 30).slice(0, 2).forEach((l, k) => ctx.fillText(l, cx, yL + 88 + k * 34));
        ctx.globalAlpha = 1;
      });
    }
  });
}

// ---------------------------------------------------------------------------
// Corkboard: the two big projects on index cards, then the lab and the smaller
// builds on little cards (name + tag), with string tying the lab together.
export function corkboardTexture(projects, labItems = [], builds = []) {
  return makeCanvasTex(1400, 924, (ctx, w, h) => {
    ctx.fillStyle = '#2a2219';
    ctx.fillRect(0, 0, w, h);
    const r = mulberry(5150);
    for (let i = 0; i < 17000; i++) {
      const v = r();
      ctx.fillStyle = v < 0.5 ? `rgba(0,0,0,${0.15 + r() * 0.25})` : `rgba(200,160,110,${0.05 + r() * 0.12})`;
      ctx.fillRect(r() * w, r() * h, 1 + r() * 2.4, 1 + r() * 2.4);
    }
    const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.7);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);

    const pins = [];
    const card = (cx, cy, rot, cw, ch, paperCol, body) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 7;
      ctx.fillStyle = paperCol;
      ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
      ctx.shadowColor = 'transparent';
      body(cw, ch);
      ctx.restore();
      // pin position in board space
      const py = -ch / 2 + 12;
      pins.push([cx - Math.sin(rot) * py, cy + Math.cos(rot) * py]);
    };
    const fit = (text, weight, size, family, maxW) => {
      let s = size;
      do {
        ctx.font = `${weight} ${s}px ${family}`;
        if (ctx.measureText(text).width <= maxW) break;
        s -= 2;
      } while (s > 14);
      return s;
    };

    // --- big index cards -----------------------------------------------------
    const big = (projects || []).slice(0, 2);
    const bigPos = [
      [300, 218, -0.05],
      [790, 208, 0.04],
    ];
    const bigPins = [];
    big.forEach((p, i) => {
      const [cx, cy, rot] = bigPos[i];
      const cw = 450;
      const chh = 292;
      card(cx, cy, rot, cw, chh, '#d8d1bf', () => {
        ctx.strokeStyle = 'rgba(217,83,79,0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-cw / 2, -chh / 2 + 76);
        ctx.lineTo(cw / 2, -chh / 2 + 76);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(70,110,170,0.28)';
        ctx.lineWidth = 1.2;
        for (let y = -chh / 2 + 112; y < chh / 2; y += 34) {
          ctx.beginPath();
          ctx.moveTo(-cw / 2, y);
          ctx.lineTo(cw / 2, y);
          ctx.stroke();
        }
        ctx.fillStyle = '#1b1d22';
        ctx.textAlign = 'left';
        ctx.font = `700 66px ${FONT.hand}`;
        ctx.fillText(p.name, -cw / 2 + 24, -chh / 2 + 60);
        ctx.font = `500 33px ${FONT.hand}`;
        ctx.fillStyle = '#2b2d33';
        wrap(ctx, p.sub, cw - 48).forEach((l, k) => ctx.fillText(l, -cw / 2 + 24, -chh / 2 + 106 + k * 34));
        ctx.font = `500 16px ${FONT.mono}`;
        ctx.fillStyle = '#5a5850';
        const st = (p.stack || []).slice(0, 4).join(' · ').toUpperCase();
        wrap(ctx, st, cw - 48).forEach((l, k) => ctx.fillText(l, -cw / 2 + 24, chh / 2 - 54 + k * 21));
        ctx.fillStyle = '#b5443c';
        ctx.font = `700 32px ${FONT.hand}`;
        ctx.textAlign = 'right';
        if (p.duration) ctx.fillText(p.duration, cw / 2 - 20, chh / 2 - 14);
      });
      bigPins.push(pins.length - 1);
    });

    // --- sticky note + tally ------------------------------------------------------
    ctx.save();
    ctx.translate(1190, 120);
    ctx.rotate(0.035);
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = '#e8c35a';
    ctx.fillRect(-110, -40, 220, 76);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#2a2318';
    ctx.font = `700 46px ${FONT.hand}`;
    ctx.textAlign = 'center';
    ctx.fillText('projects', 0, 14);
    ctx.restore();
    ctx.save();
    ctx.translate(1190, 236);
    ctx.rotate(-0.03);
    ctx.fillStyle = 'rgba(231,226,212,0.78)';
    ctx.font = `600 34px ${FONT.hand}`;
    ctx.textAlign = 'center';
    const tally = [
      `${big.length} big ones`,
      labItems.length ? `+ ${labItems.length} in the lab` : '',
      builds.length ? `+ ${builds.length} smaller builds` : '',
    ].filter(Boolean);
    tally.forEach((l, k) => ctx.fillText(l, 0, k * 40));
    ctx.restore();

    // --- small cards: lab row, then builds row -------------------------------------
    const cols = [205, 535, 865, 1195];
    const small = (list, y, paperCol, tagCol, seed, extra) => {
      const rr = mulberry(seed);
      const idx = [];
      list.slice(0, 4).forEach((it, i) => {
        const cw = 286;
        const chh = 142;
        const rot = (rr() - 0.5) * 0.11;
        card(cols[i] + (rr() - 0.5) * 18, y + (rr() - 0.5) * 16, rot, cw, chh, paperCol, () => {
          ctx.strokeStyle = 'rgba(217,83,79,0.55)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-cw / 2, -chh / 2 + 34);
          ctx.lineTo(cw / 2, -chh / 2 + 34);
          ctx.stroke();
          ctx.fillStyle = '#1b1d22';
          ctx.textAlign = 'left';
          const s = fit(it.name, 700, 50, FONT.hand, cw - 36);
          ctx.font = `700 ${s}px ${FONT.hand}`;
          ctx.fillText(it.name, -cw / 2 + 18, 18);
          ctx.fillStyle = tagCol;
          const ts = fit(String(it.tag || '').toUpperCase(), 600, 16, FONT.mono, cw - (extra ? 110 : 36));
          ctx.font = `600 ${ts}px ${FONT.mono}`;
          ctx.fillText(String(it.tag || '').toUpperCase(), -cw / 2 + 18, chh / 2 - 18);
          if (extra) extra(it, cw, chh);
        });
        idx.push(pins.length - 1);
      });
      return idx;
    };
    const label = (text, x, y, rot) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = 'rgba(231,226,212,0.8)';
      ctx.font = `700 38px ${FONT.hand}`;
      ctx.textAlign = 'left';
      ctx.fillText(text, 0, 0);
      ctx.restore();
    };
    label('in the lab ↓', 62, 432, -0.02);
    const labPins = small(labItems || [], 528, '#cfd9cf', '#2f6b55', 909, (it, cw, chh) => {
      if (!it.demo) return;
      ctx.fillStyle = '#b5443c';
      ctx.font = `600 14px ${FONT.mono}`;
      ctx.textAlign = 'right';
      ctx.fillText('▶ DEMO', cw / 2 - 16, chh / 2 - 18);
    });
    label('smaller builds ↓', 62, 676, 0.015);
    small(builds || [], 776, '#d8d1bf', '#5a5850', 4411);

    // --- string: ties the two big projects, and threads through the lab ------------------
    const string = (a, b, sag) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(198,58,52,0.85)';
      ctx.lineWidth = 2.6;
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 3;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag, b[0], b[1]);
      ctx.stroke();
      ctx.restore();
    };
    if (bigPins.length === 2) string(pins[bigPins[0]], pins[bigPins[1]], 22);
    for (let i = 0; i < labPins.length - 1; i++) string(pins[labPins[i]], pins[labPins[i + 1]], 30);

    // --- pins on top --------------------------------------------------------------
    const pinCols = ['#e0524c', HEX.accent, '#4f8fd6', '#8fe3c0', '#e0524c'];
    pins.forEach(([x, y], i) => {
      const big1 = i < 2;
      const rad = big1 ? 13 : 10;
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = pinCols[i % pinCols.length];
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, TAU);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(x - 4, y - 4, rad * 0.3, 0, TAU);
      ctx.fill();
    });
  });
}


// ---------------------------------------------------------------------------
export function pegboardTexture(tags) {
  return makeCanvasTex(1100, 820, (ctx, w, h) => {
    paper(ctx, w, h, '#1a1814', 600, 0.05);
    // holes
    for (let y = 30; y < h; y += 40) {
      for (let x = 30; x < w; x += 40) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.beginPath();
        ctx.arc(x, y, 4.2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(231,226,212,0.07)';
        ctx.beginPath();
        ctx.arc(x + 0.8, y + 1.6, 4.2, 0, Math.PI);
        ctx.fill();
      }
    }
    const pen = canvasPen(ctx, 808);
    const o = { w: 2.6, alpha: 0.85, color: HEX.ink };
    const peg = (x, y) => {
      ctx.fillStyle = '#7e786a';
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, TAU);
      ctx.fill();
    };
    // hammer
    ctx.save();
    ctx.translate(150, 120);
    ctx.rotate(0.0);
    pen.rect(-14, 40, 28, 250, o);
    pen.poly([[-70, 0], [60, 0], [70, 18], [60, 40], [-70, 40], [-80, 20]], { ...o, closed: true });
    pen.hatch(-70, 0, 130, 40, { gap: 7, alpha: 0.3 });
    peg(0, -12);
    ctx.restore();
    // wrench
    ctx.save();
    ctx.translate(310, 110);
    pen.poly([[-10, 60], [-10, 300], [10, 300], [10, 60]], o);
    pen.circle(0, 34, 34, o);
    pen.poly([[-12, 4], [-12, 26], [12, 26], [12, 4]], { ...o, w: 2 });
    pen.circle(0, 318, 22, o);
    peg(0, -10);
    ctx.restore();
    // screwdrivers
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(430 + i * 50, 110);
      pen.rect(-14, 0, 28, 110, o);
      pen.hatch(-14, 0, 28, 110, { gap: 6, alpha: 0.28 });
      pen.line(0, 110, 0, 250 - i * 30, { ...o, w: 3 });
      peg(0, -10);
      ctx.restore();
    }
    // saw
    ctx.save();
    ctx.translate(640, 90);
    const teeth = [];
    for (let i = 0; i <= 14; i++) teeth.push([60 + i * 22, 130 + (i % 2) * 12]);
    pen.poly([[0, 0], [70, 0], [70, 30], [380, 60], ...teeth.reverse(), [0, 130]], { ...o, closed: true });
    pen.circle(36, 64, 22, o);
    peg(30, -12);
    ctx.restore();
    // pliers
    ctx.save();
    ctx.translate(980, 120);
    pen.poly([[-30, 270], [-8, 120], [0, 50], [8, 0]], o);
    pen.poly([[30, 270], [8, 120], [0, 50], [-8, 0]], o);
    pen.circle(0, 110, 9, o);
    peg(0, -12);
    ctx.restore();
    // tags, hung from pegs
    const list = tags || [];
    const cols = list.length > 12 ? 7 : 6;
    const step = cols === 7 ? 140 : 176;
    const hw = cols === 7 ? 62 : 64; // half tag width
    const x0 = (w - (cols - 1) * step) / 2;
    list.forEach((t, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = x0 + col * step;
      const y = 520 + row * 150;
      const r = ((i * 37) % 11) / 11 - 0.5;
      peg(x, y - 50);
      pen.line(x, y - 50, x - 30, y - 14, { w: 1.4, alpha: 0.6, color: HEX.ink2, passes: 1 });
      pen.line(x, y - 50, x + 30, y - 14, { w: 1.4, alpha: 0.6, color: HEX.ink2, passes: 1 });
      ctx.save();
      ctx.translate(x, y + 20);
      ctx.rotate(r * 0.16);
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = i % 3 === 0 ? '#e2c46e' : '#d8d1bf';
      ctx.beginPath();
      ctx.moveTo(-hw, -34);
      ctx.lineTo(hw, -34);
      ctx.lineTo(hw, 34);
      ctx.lineTo(-hw, 34);
      ctx.closePath();
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#1b1d22';
      ctx.font = `600 ${t.length > 8 ? 18 : t.length > 6 ? 21 : 25}px ${FONT.mono}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // keep lowercase brand names (n8n) as they are written
      ctx.fillText(/^[a-z0-9]+$/.test(t) && /\d/.test(t) ? t : t.toUpperCase(), 0, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.arc(0, -24, 4, 0, TAU);
      ctx.fill();
      ctx.restore();
    });
  });
}

// ---------------------------------------------------------------------------
export function diplomaTexture(ed, seed = 1) {
  return makeCanvasTex(640, 480, (ctx, w, h) => {
    paper(ctx, w, h, '#191c22', seed, 0.05);
    const pen = canvasPen(ctx, seed + 3);
    pen.rect(26, 26, w - 52, h - 52, { w: 2, alpha: 0.55, color: HEX.ink2 });
    pen.rect(38, 38, w - 76, h - 76, { w: 1, alpha: 0.35, color: HEX.ink2, passes: 1 });
    ctx.textAlign = 'center';
    ctx.fillStyle = HEX.ink2;
    ctx.font = `500 17px ${FONT.mono}`;
    ctx.fillText((ed.short === 'C-DAC' ? 'C-DAC ACTS · ' + ed.place : 'AGRA COLLEGE · ' + ed.place).toUpperCase(), w / 2, 92);
    ctx.fillStyle = HEX.ink;
    ctx.font = `400 64px ${FONT.serif}`;
    ctx.fillText(ed.degree === 'B.Tech' ? 'B.Tech CSE' : ed.degree, w / 2, 178);
    ctx.font = `500 30px ${FONT.hand}`;
    ctx.fillStyle = HEX.ink2;
    wrap(ctx, ed.degreeLong, w - 140).forEach((l, k) => ctx.fillText(l, w / 2, 232 + k * 32));
    ctx.fillStyle = HEX.accent;
    ctx.font = `500 20px ${FONT.mono}`;
    ctx.fillText(ed.when.toUpperCase(), w / 2, h - 110);
    // seal
    ctx.save();
    ctx.translate(w - 110, h - 104);
    ctx.shadowColor = 'rgba(242,181,68,0.5)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(242,181,68,0.85)';
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      const rr = i % 2 ? 30 : 36;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(40,30,10,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, TAU);
    ctx.stroke();
    ctx.restore();
    // signature
    pen.smooth([[90, h - 92], [120, h - 110], [140, h - 88], [170, h - 108], [200, h - 94], [240, h - 100]], { w: 1.8, alpha: 0.6, color: HEX.ink2 });
    pen.line(80, h - 80, 260, h - 80, { w: 1, alpha: 0.4, color: HEX.ink3, passes: 1 });
  });
}

// ---------------------------------------------------------------------------
export function labelTexture(text, { w = 256, h = 64, color = HEX.ink2, size = 26, bg = '#11141a' } = {}) {
  return makeCanvasTex(w, h, (ctx) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(169,164,151,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.fillStyle = color;
    ctx.font = `500 ${size}px ${FONT.mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.split('').join(String.fromCharCode(8202)), w / 2, h / 2 + 1);
  });
}

/** The LED sign: one long strip of text that the room scrolls by moving the texture. */
export function tickerTexture() {
  let items = [];
  const api = makeCanvasTex(4096, 96, (ctx, w, h, next) => {
    if (next) items = next;
    ctx.fillStyle = '#0c0a06';
    ctx.fillRect(0, 0, w, h);
    ctx.font = `500 46px ${FONT.mono}`;
    ctx.textBaseline = 'middle';
    const fit = [];
    let used = 0;
    for (const s of items) {
      const width = ctx.measureText(s).width;
      if (used + width + 120 * (fit.length + 1) > w) break;
      fit.push([s, width]);
      used += width;
    }
    const gap = fit.length ? (w - used) / fit.length : 0;
    let x = gap / 2; // half a gap at each end, so the loop has no seam
    for (const [s, width] of fit) {
      ctx.fillStyle = HEX.accent;
      ctx.shadowColor = 'rgba(242,181,68,0.6)';
      ctx.shadowBlur = 8;
      ctx.fillText(s, x, h / 2 + 2);
      ctx.shadowBlur = 0;
      ctx.fillStyle = HEX.screen;
      ctx.fillRect(x + width + gap / 2 - 6, h / 2 - 6, 12, 12);
      x += width + gap;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.38)'; // LED grid
    for (let i = 0; i < h; i += 4) ctx.fillRect(0, i, w, 1);
    for (let i = 0; i < w; i += 4) ctx.fillRect(i, 0, 1, h);
  });
  api.tex.wrapS = THREE.RepeatWrapping;
  return api;
}

export function uptimeTexture() {
  return makeCanvasTex(320, 120, (ctx, w, h, secs = 0, up = 8) => {
    ctx.fillStyle = '#06100c';
    ctx.fillRect(0, 0, w, h);
    ctx.shadowColor = 'rgba(143,227,192,0.7)';
    ctx.shadowBlur = 5;
    ctx.fillStyle = 'rgba(143,227,192,0.55)';
    ctx.font = `500 17px ${FONT.mono}`;
    ctx.textBaseline = 'top';
    ctx.fillText('UPTIME', 14, 12);
    ctx.textAlign = 'right';
    ctx.fillStyle = HEX.screen;
    ctx.fillText(`${up}/8 UP`, w - 14, 12);
    ctx.textAlign = 'left';
    const s = Math.floor(secs);
    const hh = String(Math.floor(s / 3600)).padStart(2, '0');
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    ctx.fillStyle = '#d9fff0';
    ctx.font = `500 46px ${FONT.mono}`;
    ctx.fillText(`${hh}:${mm}:${ss}`, 14, 44);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < h; i += 3) ctx.fillRect(0, i, w, 1);
  });
}

export function pdfTexture() {
  return makeCanvasTex(256, 362, (ctx, w, h) => {
    ctx.fillStyle = '#cfc8b6';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#c0443e';
    ctx.fillRect(22, 24, 66, 30);
    ctx.fillStyle = '#fff';
    ctx.font = `700 19px ${FONT.mono}`;
    ctx.textBaseline = 'middle';
    ctx.fillText('PDF', 34, 40);
    ctx.fillStyle = 'rgba(30,30,34,0.55)';
    const r = mulberry(31);
    for (let y = 80; y < h - 30; y += 16) {
      const lw = 140 + r() * 80;
      ctx.fillRect(22, y, Math.min(w - 44, lw), 4);
    }
  });
}

export function chestTexture(text) {
  return makeCanvasTex(128, 96, (ctx, w, h) => {
    ctx.fillStyle = '#0e1015';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = HEX.ink2;
    ctx.font = `600 52px ${FONT.mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 3);
  });
}

// ---------------------------------------------------------------------------
// Lab monitors: one 2x2 atlas, one cell per lab project. Each cell shows that
// project's poster (posters only, never the clips), dimmed and tinted into the
// night palette, with scanlines, a vignette and a mono label strip.
export const LAB_ATLAS = { w: 1280, h: 800, cols: 2, rows: 2 };
export function labScreensTexture(items) {
  const list = (items || []).slice(0, 4);
  const imgs = [];
  const { w: AW, h: AH, cols, rows } = LAB_ATLAS;
  const cw = AW / cols;
  const ch = AH / rows;
  const api = makeCanvasTex(AW, AH, (ctx) => {
    list.forEach((it, i) => {
      ctx.save();
      ctx.translate((i % cols) * cw, Math.floor(i / cols) * ch);
      ctx.beginPath();
      ctx.rect(0, 0, cw, ch);
      ctx.clip();
      labCell(ctx, cw, ch, it, imgs[i], i);
      ctx.restore();
    });
  });
  api.load = (onLoad) => {
    const loader = new THREE.ImageLoader();
    list.forEach((it, i) => {
      const src = it.demo && it.demo.poster;
      if (!src) return;
      loader.load(src, (img) => {
        imgs[i] = img;
        api.redraw();
        if (onLoad) onLoad(i);
      }, undefined, () => {});
    });
  };
  // UV sub-rect for cell i (CanvasTexture flips Y: canvas top = v 1)
  api.cellUV = (i) => {
    const c = i % cols;
    const r0 = Math.floor(i / cols);
    return [c / cols, 1 - (r0 + 1) / rows, 1 / cols, 1 / rows];
  };
  return api;
}

const LUM = new WeakMap();
function lum(img) {
  if (LUM.has(img)) return LUM.get(img);
  let v = 0.5;
  try {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 10;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0, 16, 10);
    const d = x.getImageData(0, 0, 16, 10).data;
    let s = 0;
    for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    v = s / (d.length / 4) / 255;
  } catch {}
  LUM.set(img, v);
  return v;
}

function labCell(ctx, w, h, it, img, i) {
  ctx.fillStyle = '#070b0a';
  ctx.fillRect(0, 0, w, h);
  if (img) {
    ctx.drawImage(img, 0, 0, w, h);
    // pull it into the night palette: cool phosphor multiply, then a touch of paper
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = '#8aa69e';
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
    // bright, light-themed UIs get pulled down further than dark ones
    ctx.fillStyle = `rgba(10,14,18,${(0.18 + Math.max(0, lum(img) - 0.4) * 0.4).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  } else {
    // no signal yet: static
    const r = mulberry(300 + i);
    for (let k = 0; k < 900; k++) {
      ctx.fillStyle = `rgba(143,227,192,${0.03 + r() * 0.08})`;
      ctx.fillRect(r() * w, r() * h, 2 + r() * 6, 2);
    }
    ctx.fillStyle = 'rgba(143,227,192,0.5)';
    ctx.font = `500 22px ${FONT.mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NO SIGNAL', w / 2, h / 2 - 20);
  }
  // phosphor bloom
  ctx.globalCompositeOperation = 'screen';
  const g = ctx.createRadialGradient(w / 2, h * 0.42, 10, w / 2, h * 0.42, w * 0.62);
  g.addColorStop(0, 'rgba(143,227,192,0.13)');
  g.addColorStop(1, 'rgba(143,227,192,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  // scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.6);
  // vignette (CRT corners)
  const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.34, w / 2, h / 2, w * 0.62);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  // channel number
  ctx.shadowColor = 'rgba(143,227,192,0.8)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = HEX.screen;
  ctx.font = `500 22px ${FONT.mono}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText(`CH 0${i + 1}`, w - 22, 18);
  ctx.shadowBlur = 0;
  // label strip
  const sh = 54;
  ctx.fillStyle = 'rgba(4,6,8,0.88)';
  ctx.fillRect(0, h - sh, w, sh);
  ctx.fillStyle = 'rgba(143,227,192,0.35)';
  ctx.fillRect(0, h - sh, w, 2);
  ctx.fillStyle = HEX.neon;
  ctx.beginPath();
  ctx.arc(26, h - sh / 2, 6, 0, TAU);
  ctx.fill();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = HEX.screen;
  ctx.font = `600 26px ${FONT.mono}`;
  const spaced = (s) => s.toUpperCase().split('').join(String.fromCharCode(8202));
  ctx.fillText(spaced(it.name || ''), 44, h - sh / 2 + 1);
  ctx.fillStyle = HEX.ink3;
  ctx.font = `500 17px ${FONT.mono}`;
  ctx.textAlign = 'right';
  ctx.fillText(String(it.tag || '').toUpperCase(), w - 20, h - sh / 2 + 1);
}

export { hashStr };
