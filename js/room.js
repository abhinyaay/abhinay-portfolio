// The pencil-drawn room (three.js). See CONTRACT: createRoom(container, opts) → Room.
import * as THREE from 'three';
import * as DATA from './data.js';
import { buildScene, ROOM } from './room/build.js';
import { createRobot } from './room/robot.js';
import { glowTexture, poolTexture, setAnisotropy, skyPhase } from './room/textures.js';
import { disposeFillMaterials, HEX } from './room/sketch.js';
import { createSky, createWind } from './room/night.js';

const ORDER = [...DATA.sections.map((s) => s.id), 'terminal'];
const DRAG_PX = { mouse: 5, pen: 6, touch: 10 };
// a quick press that slides a little is still a click, not a drag
const TAP = { px: 16, ms: 350 };
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function hasWebGL2() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch {
    return false;
  }
}

async function loadFonts() {
  if (!document.fonts || !document.fonts.load) return true;
  const want = [
    '700 64px "Caveat"',
    '500 32px "Caveat"',
    '500 24px "JetBrains Mono"',
    '400 24px "JetBrains Mono"',
    '400 48px "Instrument Serif"',
  ];
  let done = false;
  const all = Promise.all(want.map((f) => document.fonts.load(f).catch(() => null))).then(() => (done = true));
  await Promise.race([all, new Promise((r) => setTimeout(r, 2500))]);
  return done;
}

function robotLines() {
  const P = DATA.projects || [];
  const ol = P.find((p) => p.id === 'orbitlearn');
  const svc = ol && ol.services ? ol.services.length : null;
  const pg = (DATA.timeline || []).find((t) => t.title === 'PG-DAC');
  const exp = DATA.experience || {};
  const openTo = (DATA.now.rows || []).find((r) => r[0] === 'Open to');
  const labItems = (DATA.lab && DATA.lab.items) || [];
  const labHas = (id) => labItems.some((x) => x.id === id);
  const fixguard = (DATA.builds || []).find((b) => b.id === 'fixguard');
  const lines = [
    svc && `${svc} containers, all healthy.`,
    'Ask me about IntelliDocs.',
    pg && pg.end && `PG-DAC done. ${pg.end}.`,
    'Agra → Noida → Pune. Check the map.',
    exp.when && `On call: ${exp.when}.`,
    'Logs first, then the fix, then a script.',
    'The monitor is a real terminal. Try it.',
    ol && ol.note,
    openTo && `${openTo[1].replace(/\.$/, '')}.`,
    'Two clocks: Pune, and what the servers think.',
    DATA.person.mascotLine,
    'Click anything. I dare you.',
    'Turn the lamp off some time. Then look up.',
    'That fan has opinions about my paperwork.',
    labItems.length && 'Check the monitors. The demos are real.',
    labHas('opsmesh') && 'OpsMesh: five agents, zero can move a penny.',
    labHas('prospector') && 'Prospector refuses to make things up.',
    labHas('sitewise') && 'Sitewise hands off to a human instead of guessing.',
    fixguard && 'FixGuard: speed is not the enemy. Blind confidence is.',
  ];
  return lines.filter(Boolean);
}

export async function createRoom(container, { onSelect = () => {}, onHover = () => {}, onProp = () => {}, reducedMotion = false, intro = false } = {}) {
  if (!container) throw new Error('createRoom: a container element is required');
  if (!hasWebGL2()) throw new Error('WebGL2 is not available, so the 3D room cannot run');
  const fontsReady = await loadFonts();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (e) {
    throw new Error('Could not create a WebGL renderer: ' + (e && e.message));
  }
  renderer.setClearColor(HEX.bg, 1);
  let maxPR = 2; // lowered on the fly when the machine can't keep up
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPR));
  setAnisotropy(Math.min(8, renderer.capabilities.getMaxAnisotropy()));

  const canvas = renderer.domElement;
  canvas.className = 'room-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  container.classList.add('room-host');
  container.appendChild(canvas);

  // ---- DOM overlays --------------------------------------------------------
  const layer = document.createElement('div');
  layer.className = 'room-layer';
  layer.setAttribute('aria-hidden', 'true');
  const label = document.createElement('div');
  label.className = 'room-label';
  label.innerHTML = '<span class="room-label-in"></span>';
  const labelIn = label.firstChild;
  const bubble = document.createElement('div');
  bubble.className = 'room-bubble';
  bubble.innerHTML =
    '<svg class="room-bubble-border" xmlns="http://www.w3.org/2000/svg"><path class="b2"/><path class="b1"/></svg><p class="room-bubble-text"></p>';
  const bubbleText = bubble.querySelector('.room-bubble-text');
  const bubbleSvg = bubble.querySelector('svg');
  layer.append(label, bubble);
  container.appendChild(layer);

  // ---- scene ---------------------------------------------------------------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HEX.bg);
  const glowTex = glowTexture();
  const poolTex = poolTexture();
  const built = buildScene({ data: DATA, glowTex, poolTex });
  scene.add(built.root);
  const robot = createRobot({ glowTex, reducedMotion, label: '01' });
  scene.add(robot.group);
  const { hot, props, anim } = built;
  const wind = createWind(anim.fan);
  scene.add(wind.group);
  let night = null; // skill constellations, built the first time the lamp goes off
  const thing = (id) => hot.get(id) || props.get(id);

  const titles = Object.fromEntries(DATA.sections.map((s) => [s.id, s.title]));
  titles.terminal = 'The terminal';
  const hoverText = { terminal: 'Open the terminal', contact: 'Page me · ring the phone' };
  const hotspots = ORDER.filter((id) => hot.has(id)).map((id) => ({ id, label: titles[id] || id }));
  for (const h of hot.values()) {
    h.tint = 0;
    h.dim = 0;
    h.anchorV = new THREE.Vector3(...h.anchor);
    h.centerV = new THREE.Vector3(...h.focus.center);
  }
  for (const p of props.values()) {
    p.anchorV = new THREE.Vector3(...p.anchor);
    p.centerV = new THREE.Vector3(...p.center);
  }
  const propText = {
    lamp: () => (lampOn ? 'Lamp off' : 'Lamp on'),
    fan: () => (anim.fan.mode === 'up' ? "Don't." : 'Told you.'),
  };

  // ---- keyboard nav ----------------------------------------------------------
  const nav = document.createElement('nav');
  nav.className = 'hotspot-nav';
  nav.setAttribute('aria-label', 'Objects in the room');
  const ul = document.createElement('ul');
  for (const h of hotspots) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.id = h.id;
    b.textContent = h.label;
    b.addEventListener('focus', () => setKeyFocus(h.id));
    b.addEventListener('blur', () => setKeyFocus(null));
    b.addEventListener('click', () => onSelect(h.id));
    li.appendChild(b);
    ul.appendChild(li);
  }
  for (const [id, text] of [['lamp', 'Switch the lamp'], ['fan', 'Knock the fan over']]) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.prop = id;
    b.textContent = text;
    b.addEventListener('focus', () => setKeyFocus(id));
    b.addEventListener('blur', () => setKeyFocus(null));
    b.addEventListener('click', () => actProp(id));
    li.appendChild(b);
    ul.appendChild(li);
  }
  nav.appendChild(ul);
  container.appendChild(nav);

  // ---- camera rig ------------------------------------------------------------
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 80);
  const rig = {
    target: new THREE.Vector3(0, 1.35, -0.9),
    yaw: 0,
    pitch: 0.12,
    radius: 9,
    yawT: 0,
    pitchT: 0.12,
    radiusT: 9,
    fit: 9,
    maxR: 9 * 1.12,
    // portrait screens show a slice of the room and slide along it
    pan: 0,
    panT: 0,
    panHome: 0,
    panMax: 0,
    mode: 'overview', // overview | tween | focus
    tween: null,
    focusId: null,
    pose: { pos: new THREE.Vector3(), target: new THREE.Vector3() },
  };
  const REST_PITCH = 0.12;
  let W = 1;
  let H = 1;

  function overviewPose(out, sway = 0) {
    const yaw = rig.yaw + sway * Math.sin(clock.t * 0.21) * 0.014;
    const pitch = rig.pitch + sway * Math.sin(clock.t * 0.17 + 1) * 0.006;
    out.target.copy(rig.target);
    out.target.x += rig.pan;
    out.pos.set(
      out.target.x + Math.sin(yaw) * Math.cos(pitch) * rig.radius,
      rig.target.y + Math.sin(pitch) * rig.radius,
      rig.target.z + Math.cos(yaw) * Math.cos(pitch) * rig.radius
    );
    return out;
  }

  const FIT_PTS = [
    [-4.5, 0, -2.5], [4.5, 0, -2.5], [-4.5, 3.1, -2.5], [4.5, 3.1, -2.5],
    [-4.0, 0, -0.2], [4.0, 0, -0.2], [0, 0, 0.6],
  ].map((p) => new THREE.Vector3(...p));
  const HALF = 4.5;
  function computeFit() {
    const aspect = W / H;
    const portrait = aspect < 1;
    // half-width that has to be on screen: the whole room in landscape, the
    // desk, lamp and fan on a phone, something in between on a tablet
    const hw = portrait ? clamp(1.6 + (aspect - 0.46) * 5.4, 1.6, HALF) : HALF;
    rig.panMax = Math.max(0, HALF - hw);
    rig.panHome = -0.32 * (rig.panMax / (HALF - 1.6));
    camera.fov = portrait ? 50 : 40;
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    const tmp = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
    const v = new THREE.Vector3();
    const save = [rig.yaw, rig.pitch, rig.radius, rig.pan];
    rig.yaw = 0;
    rig.pan = 0;
    rig.pitch = REST_PITCH;
    let lo = 2;
    let hi = 60;
    for (let i = 0; i < 28; i++) {
      const mid = (lo + hi) / 2;
      rig.radius = mid;
      overviewPose(tmp, 0);
      camera.position.copy(tmp.pos);
      camera.lookAt(tmp.target);
      camera.updateMatrixWorld();
      let ok = true;
      for (const p of FIT_PTS) {
        v.copy(p);
        v.x *= hw / HALF;
        v.project(camera);
        if (Math.abs(v.x) > 0.97 || v.y > 0.8 || v.y < -0.86 || v.z > 1) {
          ok = false;
          break;
        }
      }
      if (ok) hi = mid;
      else lo = mid;
    }
    [rig.yaw, rig.pitch, rig.radius, rig.pan] = save;
    rig.maxR = hi * Math.max(1.12, HALF / hw);
    return hi;
  }

  function panelWidth() {
    return clamp(W * 0.46, 380, 640);
  }
  const _r = new THREE.Vector3();
  const _f = new THREE.Vector3();
  function focusPose(id, out) {
    const h = hot.get(id);
    const f = h.focus;
    const c = h.centerV;
    const n = new THREE.Vector3(...f.normal).normalize();
    const narrow = W < 720;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const tanH = tanV * (W / H);
    let availW;
    let availH;
    let ndcX = 0;
    let ndcY = 0;
    if (narrow) {
      const sheet = Math.min(H * 0.78, H - 120);
      const top = Math.min(64, H * 0.08) / H; // room chrome
      const freeH = Math.max(0.12, (H - sheet) / H - top); // fraction of height above the bottom sheet
      availW = 0.9;
      availH = freeH * 0.88;
      ndcY = 1 - 2 * (top + freeH / 2);
    } else {
      const free = (W - panelWidth()) / W;
      availW = free * 0.72;
      availH = 0.64;
      ndcX = free - 1;
    }
    const dist = Math.max(f.size[0] / (2 * tanH * availW), f.size[1] / (2 * tanV * availH), 0.45);
    out.target.copy(c);
    out.pos.copy(c).addScaledVector(n, dist);
    _f.subVectors(out.target, out.pos).normalize();
    _r.crossVectors(_f, camera.up).normalize();
    const up = new THREE.Vector3().crossVectors(_r, _f).normalize();
    // truck the camera so the object lands at (ndcX, ndcY)
    const sx = -ndcX * dist * tanH;
    const sy = -ndcY * dist * tanV;
    out.pos.addScaledVector(_r, sx).addScaledVector(up, sy);
    out.target.addScaledVector(_r, sx).addScaledVector(up, sy);
    // keep the camera inside the room-ish
    out.pos.x = clamp(out.pos.x, ROOM.x0 + 0.3, ROOM.x1 - 0.3);
    out.pos.y = clamp(out.pos.y, 0.3, ROOM.h - 0.15);
    return out;
  }

  function startTween(to, instant, after) {
    if (rig.tween && rig.tween.resolve) rig.tween.resolve();
    return new Promise((resolve) => {
      const from = { pos: camera.position.clone(), target: rig.pose.target.clone() };
      const dur = instant || reducedMotion ? 0 : clamp(0.75 + from.pos.distanceTo(to.pos) * 0.09, 0.8, 1.4);
      rig.tween = { from, to, t: 0, dur, resolve, after };
      rig.mode = 'tween';
      if (dur === 0) {
        stepTween(1);
        camera.position.copy(rig.pose.pos);
        camera.lookAt(rig.pose.target);
        camera.updateMatrixWorld();
        render();
      }
      if (!running) renderOnce();
    });
  }
  function stepTween(dt) {
    const tw = rig.tween;
    tw.t = tw.dur === 0 ? 1 : Math.min(1, tw.t + dt / tw.dur);
    const k = easeOut(tw.t);
    rig.pose.pos.lerpVectors(tw.from.pos, tw.to.pos, k);
    // lift slightly mid-flight for a nicer arc
    rig.pose.pos.y += Math.sin(Math.PI * k) * 0.12 * (tw.dur > 0 ? 1 : 0);
    rig.pose.target.lerpVectors(tw.from.target, tw.to.target, k);
    if (tw.t >= 1) {
      rig.tween = null;
      rig.mode = tw.after;
      tw.resolve();
    }
  }

  // ---- state: hover / focus / lights ------------------------------------------
  let hoverId = null;
  let keyId = null;
  let pointerHover = null;
  let lightsOn = true;
  let neonOn = true;
  let lampOn = true;
  let lampK = 1;
  let lightsDim = 0;
  let focusDim = 0;

  function setPointerHover(id) {
    if (id === pointerHover) return;
    pointerHover = id;
    refreshHover();
  }
  function setKeyFocus(id) {
    keyId = id;
    if (id && rig.panMax) rig.panT = clamp(thing(id).anchorV.x, -rig.panMax, rig.panMax);
    refreshHover();
  }
  function refreshHover() {
    const id = keyId || pointerHover;
    if (id !== hoverId) {
      hoverId = id;
      try {
        onHover(id);
      } catch (e) {
        console.warn(e);
      }
      if (id) {
        labelIn.textContent = propText[id] ? propText[id]() : hoverText[id] || titles[id] || id;
        robot.lookAt(thing(id).centerV);
      } else if (!rig.focusId) robot.lookAt(null);
    }
    label.classList.toggle('is-on', !!hoverId);
    label.classList.toggle('is-focus', !!keyId);
    canvas.classList.toggle('is-hot', !!pointerHover);
  }

  // ---- picking -------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pickables = [...built.hitGroup.children, ...built.propHits, robot.hit];
  function pick(cx, cy) {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    if (!hits.length) return null;
    const o = hits[0].object;
    if (o.userData.robot) return { robot: true };
    if (o.userData.prop) return { prop: o.userData.prop };
    return { id: o.userData.id };
  }

  // ---- pointer input -------------------------------------------------------------
  const pointers = new Map();
  let gesture = null;
  function onPointerDown(e) {
    if (e.button !== undefined && e.button > 0 && e.pointerType === 'mouse') return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
    if (pointers.size === 1) {
      gesture = { sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, far: 0, at: performance.now(), type: e.pointerType || 'mouse', pinch: null };
    } else if (pointers.size === 2 && gesture) {
      const [a, b] = [...pointers.values()];
      gesture.moved = true;
      gesture.far = Infinity;
      gesture.pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, r0: rig.radiusT };
    }
    wake();
  }
  function onPointerMove(e) {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!gesture || !pointers.has(e.pointerId)) {
      if (e.pointerType === 'mouse' || !e.pointerType) {
        const p = pick(e.clientX, e.clientY);
        setPointerHover(p ? p.id || p.prop || null : null);
        canvas.classList.toggle('is-hot', !!p);
      }
      return;
    }
    if (gesture.pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      if (rig.mode === 'overview') rig.radiusT = clamp(gesture.pinch.r0 * (gesture.pinch.d0 / d), rig.fit * 0.4, rig.maxR);
      return;
    }
    const dx = e.clientX - gesture.lx;
    const dy = e.clientY - gesture.ly;
    gesture.lx = e.clientX;
    gesture.ly = e.clientY;
    gesture.far = Math.max(gesture.far, Math.hypot(e.clientX - gesture.sx, e.clientY - gesture.sy));
    if (!gesture.moved && Math.hypot(e.clientX - gesture.sx, e.clientY - gesture.sy) > (DRAG_PX[gesture.type] || 6)) {
      gesture.moved = true;
      container.classList.add('is-dragging');
      setPointerHover(null);
    }
    if (gesture.moved && rig.mode === 'overview') {
      const k = 0.0042 * (rig.radius / rig.fit + 0.4) / 1.4;
      if (rig.panMax) {
        const perPx = (2 * rig.radius * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect) / W;
        rig.panT = clamp(rig.panT - dx * perPx * 1.15, -rig.panMax, rig.panMax);
      } else rig.yawT = clamp(rig.yawT - dx * k, -0.5, 0.5);
      rig.pitchT = clamp(rig.pitchT + dy * k * 0.8, 0.02, 0.5);
    }
  }
  function onPointerUp(e) {
    const had = pointers.delete(e.pointerId);
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {}
    if (!had || !gesture) return;
    if (pointers.size === 0) {
      const g = gesture;
      gesture = null;
      container.classList.remove('is-dragging');
      const tap = !g.moved || (g.far <= TAP.px && performance.now() - g.at <= TAP.ms);
      if (tap && e.type === 'pointerup') {
        const p = pick(g.sx, g.sy);
        if (p && p.id) {
          if (g.type !== 'mouse') setPointerHover(p.id);
          onSelect(p.id);
        } else if (p && p.prop) {
          actProp(p.prop);
        } else if (p && p.robot) {
          chatter(true);
        }
      }
    } else if (pointers.size === 1 && gesture) {
      const [a] = [...pointers.values()];
      gesture.pinch = null;
      gesture.lx = a.x;
      gesture.ly = a.y;
    }
  }
  function onPointerLeave() {
    if (!gesture) setPointerHover(null);
  }
  function onWheel(e) {
    e.preventDefault();
    if (rig.mode !== 'overview') return;
    const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    rig.radiusT = clamp(rig.radiusT * Math.exp(d * 0.0012), rig.fit * 0.4, rig.maxR);
    wake();
  }
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---- speech bubble ---------------------------------------------------------------
  let bubbleTimer = 0;
  let bubbleOn = false;
  let bw = 0;
  let bh = 0;
  const TAIL = 12;
  function bubblePath(w, h, seed) {
    let s = seed;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
    const j = (v, a = 1.2) => (v + rnd() * a).toFixed(1);
    const r = 12;
    const tx = w / 2;
    const p = [
      `M ${j(r)} ${j(1)}`,
      `Q ${j(w / 2)} ${j(-1.5)} ${j(w - r)} ${j(1)}`,
      `Q ${j(w)} ${j(1)} ${j(w - 1)} ${j(r)}`,
      `Q ${j(w + 1)} ${j(h / 2)} ${j(w - 1)} ${j(h - r)}`,
      `Q ${j(w - 1)} ${j(h)} ${j(w - r)} ${j(h - 1)}`,
      `L ${j(tx + 10)} ${j(h - 1)}`,
      `L ${j(tx - 2, 2)} ${j(h + TAIL, 1)}`,
      `L ${j(tx - 4)} ${j(h - 1)}`,
      `Q ${j(w / 4)} ${j(h + 1)} ${j(r)} ${j(h - 1)}`,
      `Q ${j(1)} ${j(h - 1)} ${j(1)} ${j(h - r)}`,
      `Q ${j(-1)} ${j(h / 2)} ${j(1)} ${j(r)}`,
      `Q ${j(1)} ${j(1)} ${j(r)} ${j(1)}`,
      'Z',
    ];
    return p.join(' ');
  }
  function say(text, ms = 3200) {
    if (!text) return;
    bubbleText.textContent = String(text);
    bubble.classList.add('is-measuring');
    bubble.classList.remove('is-on');
    bubble.style.width = '';
    bw = Math.ceil(bubble.getBoundingClientRect().width);
    bubble.style.width = bw + 'px';
    bh = Math.ceil(bubble.getBoundingClientRect().height);
    bubble.classList.remove('is-measuring');
    const sw = bw + 6;
    const sh = bh + TAIL + 6;
    bubbleSvg.setAttribute('width', sw);
    bubbleSvg.setAttribute('height', sh);
    bubbleSvg.setAttribute('viewBox', `-3 -3 ${sw} ${sh}`);
    const seed = (String(text).length * 7919 + 13) % 2147483647 || 1;
    bubbleSvg.querySelector('.b1').setAttribute('d', bubblePath(bw, bh, seed));
    bubbleSvg.querySelector('.b2').setAttribute('d', bubblePath(bw, bh, seed + 99));
    void bubble.offsetWidth;
    bubble.classList.add('is-on');
    bubbleOn = true;
    robot.talk(Math.min(2.2, 0.4 + String(text).length * 0.05));
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => {
      bubble.classList.remove('is-on');
      bubbleOn = false;
    }, Math.max(800, ms));
    if (!running) renderOnce();
  }
  const lines = robotLines();
  let lineIdx = Math.floor(Math.random() * lines.length);
  let nextChatter = 9 + Math.random() * 6;
  function chatter(force) {
    if (!force && (rig.focusId || bubbleOn)) return;
    lineIdx = (lineIdx + 1) % lines.length;
    say(lines[lineIdx], 3400);
  }

  // ---- render loop --------------------------------------------------------------
  const clock = { t: 0, last: 0, sinceStart: 0 };
  const root = document.documentElement;
  let sky = skyPhase();
  let skyAt = Date.now() / 1000;
  let raf = 0;
  let running = false;
  let manualPause = false;
  let disposed = false;
  let accTv = 0;
  let accMon = 0;
  let monBlink = true;
  let lastSec = -1;
  let neonFlick = { next: 5 + Math.random() * 6, until: 0 };
  const proj = new THREE.Vector3();
  const _p = new THREE.Vector3();
  const room = {
    hotspots,
    onFrame: null,
    focus,
    reset,
    say,
    setLights,
    setNeon,
    setTicker: (items) => anim.ticker.redraw(items),
    setLamp,
    toggleLamp: () => setLamp(!lampOn),
    intro: playIntro,
    get lampOn() {
      return lampOn;
    },
    knockFan,
    pause,
    resume,
    dispose,
  };

  function update(dt) {
    clock.t += dt;
    clock.sinceStart += dt;
    const t = clock.t;
    if (draw.on) stepDraw();
    const shown = drawn();

    // camera
    if (rig.mode === 'tween' && rig.tween) stepTween(dt);
    if (rig.mode === 'overview') {
      const k = 1 - Math.exp(-dt * 8);
      rig.yaw += (rig.yawT - rig.yaw) * k;
      rig.pitch += (rig.pitchT - rig.pitch) * k;
      rig.radius += (rig.radiusT - rig.radius) * k;
      rig.pan += (rig.panT - rig.pan) * k;
      overviewPose(rig.pose, reducedMotion ? 0 : 1);
    }
    camera.position.copy(rig.pose.pos);
    if (rig.mode === 'focus' && !reducedMotion) camera.position.y += Math.sin(t * 0.6) * 0.004;
    camera.lookAt(rig.pose.target);
    camera.updateMatrixWorld();

    // highlight + dim
    const k = Math.min(1, dt * 10);
    const kd = Math.min(1, dt * 4);
    lightsDim += ((lightsOn ? (lampOn ? 0 : 0.92) : lampOn ? 0.55 : 0.92) - lightsDim) * kd;
    lampK += ((lampOn && !draw.on ? 1 : 0) - lampK) * Math.min(1, dt * 14);
    focusDim += ((rig.focusId ? 0.42 : 0) - focusDim) * kd;
    for (const h of hot.values()) {
      const want = h.id === hoverId && rig.focusId !== h.id ? 0.85 : 0;
      h.tint += (want - h.tint) * k;
      const dim = Math.max(lightsDim, rig.focusId && rig.focusId !== h.id ? focusDim : 0);
      h.dim = dim;
      for (const m of h.mats) {
        m.uniforms.uTintAmt.value = h.tint;
        m.uniforms.uDim.value = dim;
      }
    }
    const sdim = Math.max(lightsDim, focusDim);
    for (const p of props.values()) {
      p.tint += ((p.id === hoverId && !rig.focusId ? 0.85 : 0) - p.tint) * k;
      for (const m of p.mats) {
        m.uniforms.uTintAmt.value = p.tint;
        m.uniforms.uDim.value = p.id === 'lamp' ? Math.min(sdim, 0.6) : sdim; // the way back stays findable
      }
    }
    const hush = shown * (night ? 1 - night.level * 0.72 : 1); // boards and screens go quiet under the sky
    for (const m of built.staticMats) m.uniforms.uDim.value = sdim;
    for (const m of robot.mats) m.uniforms.uDim.value = Math.max(lightsDim * 0.6, focusDim * 0.6);
    // lab monitors: brighten while hovered or focused, with the odd flicker
    const lab = anim.lab;
    if (lab) {
      const want = hoverId === 'lab' || rig.focusId === 'lab' ? 1 : 0;
      lab.lit += (want - lab.lit) * Math.min(1, dt * 6);
      for (const s of lab.screens) {
        let f = 1;
        if (!reducedMotion) {
          if (t > s.next) {
            s.until = t + 0.06 + Math.random() * 0.12;
            s.next = t + 6 + Math.random() * 12;
          }
          f = t < s.until ? 0.72 + Math.random() * 0.2 : 1 + Math.sin(t * 9 + s.phase) * 0.012;
        }
        s.entry.gain = (1 + lab.lit * 0.36) * f;
      }
      const ld = hot.get('lab').dim;
      lab.glow.material.opacity = lab.glowBase * (1 + lab.lit * 1.3) * (1 - ld * 0.7);
    }
    for (const p of built.allPlanes) {
      if (p.additive) continue;
      const d = p.id && hot.has(p.id) ? hot.get(p.id).dim : sdim;
      const tint = p.id && hot.has(p.id) ? hot.get(p.id).tint : 0;
      const gain = p.gain != null ? p.gain : 1 + tint * 0.18;
      p.mesh.material.color.copy(p.base).multiplyScalar((1 - d * 0.75) * gain * hush);
    }

    // glows
    let neonA = neonOn ? 1 : 0;
    if (neonOn && !reducedMotion) {
      if (t > neonFlick.next) {
        neonFlick.until = t + 0.25 + Math.random() * 0.35;
        neonFlick.next = t + 5 + Math.random() * 9;
      }
      if (t < neonFlick.until) neonA = Math.random() < 0.5 ? 0.15 + Math.random() * 0.3 : 1;
      else neonA = 0.94 + Math.sin(t * 31) * 0.03 + Math.sin(t * 7.3) * 0.03;
    }
    if (draw.on) neonA = 0;
    if (night) {
      night.update(dt, t, !lampOn && !rig.focusId, reducedMotion);
      neonA *= 1 - night.level * 0.86; // the sign steps back for the sky
      anim.tickerFace.gain = night.level > 0.01 ? 1 - night.level * 0.7 : null;
    }
    anim.neonLit.material.opacity = neonA;
    anim.neonHalo.material.opacity = 0.32 * neonA;
    anim.neonWash.material.opacity = 0.1 * neonA;
    anim.neonCeil.material.opacity = 0.06 * neonA;
    for (const g of built.glows) {
      if (g.kind === 'lamp') g.obj.material.opacity = g.base * (1 + lightsDim * 0.5) * lampK;
      else if (g.kind === 'window') g.obj.material.opacity = g.base * (1 + lightsDim * 1.2);
      else if (g.kind === 'pin' || g.kind === 'misc') g.obj.material.opacity = g.base * (1 - Math.max(lightsDim, focusDim) * 0.8);
    }
    for (const L of anim.leds) {
      let a;
      if (L.k === 0) a = Math.sin(t * L.rate + L.phase) > -0.92 ? 1 : 0.15;
      else a = Math.sin(t * L.rate * 3.1 + L.phase) * Math.sin(t * L.rate * 1.7) > 0.25 ? 1 : 0.1;
      if (reducedMotion) a = L.k === 0 ? 1 : 0.5;
      L.s.material.opacity = L.base * a * shown;
    }

    // clocks (real time)
    const now = Date.now() / 1000;
    if (now - skyAt > 60) {
      skyAt = now;
      const phase = skyPhase();
      if (phase !== sky) {
        sky = phase;
        anim.window.redraw();
      }
    }
    for (const c of anim.clocks) {
      const s = now + c.offset;
      const sec = Math.floor(s) % 60;
      const min = (s / 60) % 60;
      const hr = (s / 3600) % 12;
      c.hands.s.rotation.z = -(sec / 60) * Math.PI * 2;
      c.hands.m.rotation.z = -(min / 60) * Math.PI * 2;
      c.hands.h.rotation.z = -(hr / 12) * Math.PI * 2;
    }

    // fan
    const fan = anim.fan;
    stepFan(fan, dt, t);
    if (!reducedMotion) wind.update(dt, t, draw.on ? 1 : sdim);

    // the LED sign crawls; read it at leisure when it's in focus
    if (!reducedMotion) anim.ticker.tex.offset.x = (anim.ticker.tex.offset.x + dt * (rig.focusId === 'live' ? 0.018 : 0.03)) % 1;

    // canvases
    accMon += dt;
    if (accMon > 0.53) {
      accMon = 0;
      monBlink = !monBlink;
      anim.monitor.redraw(monBlink);
    }
    if (!reducedMotion) {
      accTv += dt;
      if (accTv > 0.11) {
        accTv = 0;
        anim.tv.redraw(t);
      }
    }
    const si = Math.floor(clock.sinceStart);
    if (si !== lastSec) {
      lastSec = si;
      anim.uptime.redraw(si, 8);
    }

    // robot
    robot.hold(!!rig.focusId);
    robot.update(dt, t, camera);
    nextChatter -= dt;
    if (nextChatter <= 0) {
      nextChatter = 15 + Math.random() * 12;
      chatter(false);
    }

    // DOM overlays
    placeOverlays();
    if (typeof room.onFrame === 'function') {
      try {
        room.onFrame(dt, t);
      } catch (e) {
        console.warn(e);
      }
    }
  }

  function placeOverlays() {
    if (hoverId && !(rig.focusId && rig.focusId === hoverId)) {
      proj.copy(thing(hoverId).anchorV).project(camera);
      if (proj.z < 1) {
        const x = (proj.x * 0.5 + 0.5) * W;
        const y = (-proj.y * 0.5 + 0.5) * H;
        label.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        label.classList.toggle('is-hidden', false);
      } else label.classList.add('is-hidden');
    } else label.classList.add('is-hidden');
    if (bubbleOn) {
      robot.anchor.getWorldPosition(_p);
      proj.copy(_p).project(camera);
      const ax = (proj.x * 0.5 + 0.5) * W;
      const ay = (-proj.y * 0.5 + 0.5) * H;
      const x = clamp(ax - bw / 2, 12, W - bw - 12);
      const y = clamp(ay - bh - TAIL, 12, H - bh - 12);
      bubble.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      bubble.classList.toggle('is-away', proj.z > 1 || ax < -20 || ax > W + 20 || ay < 0 || ay > H + 40);
    }
  }

  // ---- opening: the pencil draws the room -------------------------------------
  const DRAW = 2.3; // seconds of sketching, then the lamp and the neon come on
  const draw = { on: intro && !reducedMotion, t: -1, parts: [] };
  if (draw.on) {
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (!o.isLineSegments2) return;
      const g = o.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld);
      const big = g.boundingSphere.radius > 4; // the walls go first
      draw.parts.push({ g, n: g.attributes.instanceStart.count, at: big ? 0 : 0.35 + ((c.x + 4.5) / 9) * 0.95, dur: big ? 1.3 : 0.95 });
      g.instanceCount = 0;
    });
    lampK = 0;
    setTimeout(() => playIntro(), 3500); // never stay blank if nobody calls
  }
  /** Start the opening. Returns how long it takes in ms (0 if there is none). */
  function playIntro() {
    if (!draw.on || disposed) return 0;
    if (draw.t < 0) {
      draw.t = 0;
      draw.from = performance.now();
    }
    wake();
    return Math.max(0, (DRAW - draw.t) * 1000);
  }
  function stepDraw() {
    if (draw.t < 0) return;
    draw.t = (performance.now() - draw.from) / 1000; // real time, so a slow machine still gets its room
    const done = draw.t >= DRAW;
    for (const p of draw.parts) {
      const k = clamp((draw.t - p.at) / p.dur, 0, 1);
      p.g.instanceCount = done || k >= 1 ? Infinity : Math.floor(p.n * k);
    }
    if (done) {
      draw.on = false;
      draw.parts.length = 0;
      neonFlick.until = clock.t + 0.7; // stutters into life
      onProp('lamp', 'on');
    }
  }
  /** 0..1: how far the boards, posters and screens have faded in. */
  const drawn = () => (draw.on ? clamp((draw.t - 1.2) / 1.0, 0, 1) : 1);

  function render() {
    renderer.render(scene, camera);
  }
  function frame(ts) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    // the terminal covers the room: tick over slowly behind it
    if (rig.mode !== 'tween' && clock.last && ts - clock.last < 90 && root.classList.contains('os-open')) return;
    watchPace(ts - clock.last);
    const dt = clock.last ? Math.min(0.05, (ts - clock.last) / 1000) : 0.016;
    clock.last = ts;
    update(dt);
    render();
  }
  // Drop the pixel ratio one step at a time if frames keep coming in slow.
  let paceN = 0;
  let paceSum = 0;
  function watchPace(ms) {
    if (!clock.last || ms > 250 || clock.sinceStart < 2 || root.classList.contains('os-open')) return;
    paceSum += ms;
    if (++paceN < 90) return;
    const avg = paceSum / paceN;
    paceN = paceSum = 0;
    const pr = renderer.getPixelRatio();
    if (avg > 26 && pr > 1) {
      maxPR = Math.max(1, pr - 0.35);
      renderer.setPixelRatio(maxPR);
    }
  }
  function start() {
    if (running || disposed) return;
    running = true;
    clock.last = 0;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }
  function syncRunning() {
    if (!manualPause && !document.hidden) start();
    else stop();
  }
  function renderOnce() {
    if (disposed) return;
    update(0.016);
    render();
  }
  function wake() {
    if (!running && !manualPause && !document.hidden) start();
  }

  // ---- resize --------------------------------------------------------------------
  function resize() {
    const r = container.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width || window.innerWidth));
    H = Math.max(1, Math.round(r.height || window.innerHeight));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPR));
    renderer.setSize(W, H, false);
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    const prevFit = rig.fit;
    const prevMax = rig.panMax;
    rig.fit = computeFit();
    const ratio = rig.radiusT / prevFit;
    rig.radiusT = clamp(rig.fit * (isFinite(ratio) ? ratio : 1), rig.fit * 0.4, rig.maxR);
    rig.radius = clamp(rig.fit * (rig.radius / prevFit), rig.fit * 0.4, rig.maxR);
    rig.pan = rig.panT = prevMax === rig.panMax ? rig.panT : rig.panHome;
    if (rig.mode === 'focus' && rig.focusId) focusPose(rig.focusId, rig.pose);
    if (!running) renderOnce();
  }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  ro && ro.observe(container);
  window.addEventListener('resize', resize);
  const onVis = () => syncRunning();
  document.addEventListener('visibilitychange', onVis);

  // ---- API -------------------------------------------------------------------------
  function focus(id, { instant = false } = {}) {
    if (!hot.has(id)) return Promise.resolve();
    rig.focusId = id;
    robot.lookAt(hot.get(id).centerV);
    setPointerHover(null);
    const to = focusPose(id, { pos: new THREE.Vector3(), target: new THREE.Vector3() });
    wake();
    return startTween(to, instant, 'focus');
  }
  function reset({ instant = false } = {}) {
    const wasFocus = !!rig.focusId || rig.mode !== 'overview';
    rig.focusId = null;
    robot.lookAt(hoverId ? thing(hoverId).centerV : null);
    rig.yaw = rig.yawT = 0;
    rig.pitch = rig.pitchT = REST_PITCH;
    rig.radius = rig.radiusT = rig.fit;
    rig.pan = rig.panT = rig.panHome;
    if (!wasFocus) return Promise.resolve();
    const to = overviewPose({ pos: new THREE.Vector3(), target: new THREE.Vector3() }, reducedMotion ? 0 : 1);
    wake();
    return startTween(to, instant, 'overview');
  }
  function setLights(on) {
    lightsOn = !!on;
    wake();
  }
  function setNeon(on) {
    neonOn = !!on;
    wake();
  }
  let skyTimer = 0;
  function setLamp(on) {
    if (lampOn === !!on) return;
    lampOn = !!on;
    if (hoverId === 'lamp') labelIn.textContent = propText.lamp();
    onProp('lamp', lampOn ? 'on' : 'off');
    clearTimeout(skyTimer);
    if (!lampOn) {
      if (!night) {
        night = createSky(DATA.skills);
        scene.add(night.group);
      }
      if (rig.panMax) rig.panT = 0;
      if (!rig.focusId) {
        say('Who turned the lamp off?', 1900);
        skyTimer = setTimeout(() => !disposed && !lampOn && say('Oh. Look up. That is the toolbox, in stars.', 3600), 2300);
      }
    }
    wake();
  }

  // The fan falls toward the viewer; pod-01 walks over and stands it back up.
  const DOWN = 1.5;
  const FAN_HEAD = new THREE.Vector3(-0.97, 0.15, -0.48);
  const FAN_HELP = new THREE.Vector3(-0.48, 0, -0.05);
  function knockFan() {
    const fan = anim.fan;
    if (fan.mode !== 'up') {
      say('On it. On it.', 1800);
      return false;
    }
    fan.mode = 'falling';
    fan.tiltV = 0.9;
    if (hoverId === 'fan') labelIn.textContent = propText.fan();
    wake();
    return true;
  }
  function fanLanded() {
    const fan = anim.fan;
    onProp('fan', 'down');
    wind.puff();
    say('Incident. Fan down. On my way.', 2800);
    robot.lookAt(FAN_HEAD);
    fan.downAt = clock.t;
    fan.helped = reducedMotion;
    if (!reducedMotion) robot.goTo(FAN_HELP, () => (fan.helped = true));
  }
  function stepFan(fan, dt, t) {
    const up = fan.mode === 'up';
    if (!reducedMotion) {
      fan.spin += ((up ? 11 : 0) - fan.spin) * Math.min(1, dt * (up ? 1.2 : 2.5));
      fan.blades.rotation.z -= dt * fan.spin;
      const yaw = up ? Math.sin(t * 0.45) * 0.55 : 0;
      fan.head.rotation.y += (yaw - fan.head.rotation.y) * Math.min(1, dt * 5);
    }
    if (up) return;
    if (fan.mode === 'falling') {
      if (reducedMotion) fan.tilt = DOWN;
      else {
        fan.tiltV += 9 * Math.sin(fan.tilt + 0.12) * dt;
        fan.tilt += fan.tiltV * dt;
      }
      if (fan.tilt >= DOWN) {
        fan.tilt = DOWN;
        if (!reducedMotion && fan.tiltV > 1.6) fan.tiltV *= -0.24; // one small bounce
        else {
          fan.tiltV = 0;
          fan.mode = 'down';
          fanLanded();
        }
      }
    } else if (fan.mode === 'down') {
      // stay down long enough to be seen, even if pod-01 is already next to it
      if (fan.helped && t - fan.downAt > 2.4) fan.mode = 'lifting';
    } else if (fan.mode === 'lifting') {
      fan.tilt = reducedMotion ? 0 : Math.max(0, fan.tilt - dt * (0.35 + 1.1 * Math.sin((Math.PI * fan.tilt) / DOWN)));
      if (fan.tilt <= 0) {
        fan.mode = 'up';
        if (hoverId === 'fan') labelIn.textContent = propText.fan();
        onProp('fan', 'up');
        say('Fan upright. Incident closed.', 2800);
        robot.lookAt(hoverId ? thing(hoverId).centerV : null);
      }
    }
    fan.pivot.rotation.x = fan.tilt;
  }
  function actProp(id) {
    if (id === 'lamp') setLamp(!lampOn);
    else if (id === 'fan') knockFan();
  }
  function pause() {
    manualPause = true;
    syncRunning();
  }
  function resume() {
    manualPause = false;
    syncRunning();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    stop();
    clearTimeout(bubbleTimer);
    clearTimeout(skyTimer);
    ro && ro.disconnect();
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVis);
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) {
          if (m.map) m.map.dispose();
          m.dispose();
        }
      }
    });
    for (const t of [...built.textures, ...robot.textures, ...wind.textures, ...(night ? night.textures : [])]) t.tex.dispose();
    glowTex.dispose();
    poolTex.dispose();
    disposeFillMaterials();
    renderer.dispose();
    canvas.remove();
    layer.remove();
    nav.remove();
    container.classList.remove('room-host', 'is-dragging');
  }

  // redraw canvases if the fonts arrived late
  if (!fontsReady && document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (disposed) return;
      for (const t of built.textures) if (t !== anim.tv && t !== anim.monitor && t !== anim.uptime) t.redraw();
      for (const t of robot.textures) t.redraw();
    });
  }

  resize();
  rig.radius = rig.radiusT = rig.fit;
  rig.pan = rig.panT = rig.panHome;
  overviewPose(rig.pose, 0);
  renderOnce();
  syncRunning();
  setTimeout(() => {
    if (!disposed && !intro) say(`Hi, I'm ${DATA.person.mascot}. Click anything in the room.`, 4200);
  }, 1100);

  return room;
}
