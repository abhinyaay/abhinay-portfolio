// pod-01: a small boxy robot that idles, blinks, wanders and looks at things.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Sketch, HEX, TAU } from './sketch.js';
import { chestTexture } from './textures.js';

const BOUNDS = { x0: -0.75, x1: 2.1, z0: -0.55, z1: 0.75 };

export function createRobot({ glowTex, reducedMotion = false, label = '01' }) {
  const group = new THREE.Group();
  group.name = 'pod-01';
  group.position.set(0.95, 0, -0.35);
  const body = new THREE.Group(); // bobbing
  group.add(body);
  const mats = [];
  const textures = [];

  const add = (sk, parent) => {
    const l = sk.buildLines();
    if (l) {
      parent.add(l);
      mats.push(l.material);
    }
    for (const m of sk.buildFills(mergeGeometries)) parent.add(m);
  };

  // --- treads + torso -------------------------------------------------------
  const sb = new Sketch('robot-body');
  for (const sx of [-1, 1]) {
    sb.box(0.07, 0.07, 0.2, { pos: [sx * 0.095, 0.035, 0], s: 'primary', fill: 'objDark' });
  }
  // wheel circles on the outer faces
  for (const sx of [-1, 1]) {
    sb.push([sx * 0.131, 0, 0], [0, PI2, 0]);
    for (const z of [-0.065, 0, 0.065]) sb.circle(0.024, 'fine', { cx: z, cy: 0.035, seg: 10 });
    sb.pop();
  }
  sb.box(0.27, 0.22, 0.19, { pos: [0, 0.07 + 0.11, 0], s: 'heavy', fill: 'objLight' });
  sb.rect(0.2, 0.13, 'fine', { cy: 0.19, z: 0.096 });
  sb.box(0.05, 0.03, 0.05, { pos: [0, 0.305, 0], s: 'secondary' });
  // arms
  for (const sx of [-1, 1]) {
    sb.poly([[sx * 0.135, 0.255, 0], [sx * 0.175, 0.2, 0.02], [sx * 0.18, 0.13, 0.05]], 'primary');
    sb.poly([[sx * 0.135, 0.235, 0], [sx * 0.162, 0.195, 0.02], [sx * 0.165, 0.135, 0.05]], 'fine');
    sb.circle(0.018, 'secondary', { cx: sx * 0.178, cy: 0.12, z: 0.05, seg: 10 });
  }
  sb.circle(0.009, 'accentFine', { cx: 0.075, cy: 0.27, z: 0.096, seg: 8 });
  add(sb, body);
  const chest = chestTexture(label);
  textures.push(chest);
  const chestMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.0675), new THREE.MeshBasicMaterial({ map: chest.tex, toneMapped: false }));
  chestMesh.position.set(-0.02, 0.18, 0.0965);
  body.add(chestMesh);

  // --- head -------------------------------------------------------------------
  const head = new THREE.Group();
  head.position.set(0, 0.32, 0);
  body.add(head);
  const sh = new Sketch('robot-head');
  sh.box(0.25, 0.165, 0.18, { pos: [0, 0.0825, 0], s: 'heavy', fill: 'objLight' });
  sh.rect(0.2, 0.115, 'secondary', { cy: 0.085, z: 0.091 });
  for (const sx of [-1, 1]) {
    sh.push([sx * 0.126, 0.085, 0], [0, PI2, 0]);
    sh.circle(0.032, 'secondary', { seg: 14 });
    sh.circle(0.016, 'fine', { seg: 10 });
    sh.pop();
  }
  sh.line([0.0, 0.165, 0], [0.025, 0.27, -0.01], 'primary');
  sh.circle(0.014, { style: 'accent', w: 1.2 }, { cx: 0.025, cy: 0.282, z: -0.01, seg: 10 });
  add(sh, head);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.196, 0.11), new THREE.MeshBasicMaterial({ color: '#07080b' }));
  face.position.set(0, 0.085, 0.0905);
  head.add(face);
  const eyeMat = new THREE.MeshBasicMaterial({ color: HEX.accent, toneMapped: false });
  const eyes = [];
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.04), eyeMat);
    e.position.set(sx * 0.045, 0.092, 0.0915);
    head.add(e);
    eyes.push(e);
  }
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.006), new THREE.MeshBasicMaterial({ color: '#8a6a2c', toneMapped: false }));
  mouth.position.set(0, 0.055, 0.0915);
  head.add(mouth);
  const glowMat = (c, o) => new THREE.SpriteMaterial({ map: glowTex, color: c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: o, toneMapped: false });
  const eyeGlow = new THREE.Sprite(glowMat(HEX.accent, 0.55));
  eyeGlow.scale.set(0.26, 0.16, 1);
  eyeGlow.position.set(0, 0.09, 0.1);
  head.add(eyeGlow);
  const tip = new THREE.Sprite(glowMat(HEX.accent, 0.95));
  tip.scale.set(0.12, 0.12, 1);
  tip.position.set(0.025, 0.282, -0.01);
  head.add(tip);

  const anchor = new THREE.Object3D(); // speech bubble anchor
  anchor.position.set(0, 0.36, 0);
  head.add(anchor);

  // hit box
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.66, 0.3), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(0, 0.33, 0);
  hit.userData.robot = true;
  group.add(hit);

  // --- behaviour --------------------------------------------------------------
  const st = {
    mode: 'idle',
    timer: 2.5,
    heading: 0.25,
    target: null,
    blinkT: 2,
    blink: 0,
    look: null,
    headYaw: 0,
    headPitch: 0,
    talk: 0,
    walkPhase: 0,
    still: false,
    errand: null, // { v, done, speed }: walk there, then call done()
  };
  const _v = new THREE.Vector3();

  function pickTarget() {
    for (let i = 0; i < 12; i++) {
      const x = BOUNDS.x0 + Math.random() * (BOUNDS.x1 - BOUNDS.x0);
      const z = BOUNDS.z0 + Math.random() * (BOUNDS.z1 - BOUNDS.z0);
      const d = Math.hypot(x - group.position.x, z - group.position.z);
      if (d > 0.45 && d < 1.8) return new THREE.Vector3(x, 0, z);
    }
    return null;
  }
  const wrapA = (a) => {
    while (a > Math.PI) a -= TAU;
    while (a < -Math.PI) a += TAU;
    return a;
  };

  function update(dt, t, camera) {
    // blink
    st.blinkT -= dt;
    if (st.blinkT <= 0) {
      st.blink = 0.14;
      st.blinkT = 2 + Math.random() * 4;
      if (Math.random() < 0.2) st.blinkT = 0.25; // double blink
    }
    if (st.blink > 0) st.blink -= dt;
    const ey = st.blink > 0 ? 0.12 : 1;
    for (const e of eyes) e.scale.y += (ey - e.scale.y) * Math.min(1, dt * 40);
    // talking mouth
    if (st.talk > 0) {
      st.talk -= dt;
      mouth.scale.y = 1 + Math.abs(Math.sin(t * 22)) * 3.5;
    } else mouth.scale.y = 1;
    tip.material.opacity = 0.7 + Math.sin(t * 3) * 0.25;

    // wander
    const moving = !reducedMotion && !st.still;
    if (moving) {
      if (st.errand && st.target !== st.errand.v) {
        st.target = st.errand.v;
        st.mode = 'walk';
      }
      if (st.mode === 'idle') {
        st.timer -= dt;
        if (st.timer <= 0) {
          st.target = pickTarget();
          st.mode = st.target ? 'walk' : 'idle';
          st.timer = 3 + Math.random() * 5;
        }
        // drift to face the viewer when idle
        const want = camera ? Math.atan2(camera.position.x - group.position.x, camera.position.z - group.position.z) * 0.6 : 0;
        st.heading += wrapA(want - st.heading) * Math.min(1, dt * 1.5);
      } else if (st.mode === 'walk' && st.target) {
        _v.subVectors(st.target, group.position);
        const d = Math.hypot(_v.x, _v.z);
        const want = Math.atan2(_v.x, _v.z);
        const diff = wrapA(want - st.heading);
        st.heading += diff * Math.min(1, dt * 4);
        if (Math.abs(diff) < 0.5) {
          const sp = Math.min(st.errand ? st.errand.speed : 0.28, d * 1.5 + 0.02) * dt;
          group.position.x += Math.sin(st.heading) * sp;
          group.position.z += Math.cos(st.heading) * sp;
          st.walkPhase += dt * 14;
        }
        if (d < 0.04) {
          st.mode = 'idle';
          st.timer = 4 + Math.random() * 7;
          if (st.errand) {
            const { done } = st.errand;
            st.errand = null;
            st.target = null;
            done && done();
          }
        }
      }
    }
    group.rotation.y = st.heading;
    const walking = moving && st.mode === 'walk';
    body.position.y = reducedMotion ? 0 : walking ? Math.abs(Math.sin(st.walkPhase)) * 0.008 : Math.sin(t * 2.1) * 0.003 + 0.003;
    body.rotation.z = walking ? Math.sin(st.walkPhase) * 0.025 : 0;

    // head look
    let wantYaw = 0;
    let wantPitch = 0;
    const lookAt = st.look || (camera ? camera.position : null);
    if (lookAt) {
      head.getWorldPosition(_v);
      const dx = lookAt.x - _v.x;
      const dz = lookAt.z - _v.z;
      const dy = lookAt.y - _v.y;
      wantYaw = wrapA(Math.atan2(dx, dz) - st.heading);
      wantYaw = Math.max(-1.25, Math.min(1.25, wantYaw));
      wantPitch = -Math.atan2(dy, Math.hypot(dx, dz));
      wantPitch = Math.max(-0.45, Math.min(0.25, wantPitch));
      if (!st.look) {
        wantYaw *= 0.5;
        wantPitch *= 0.4;
      }
    }
    if (!reducedMotion && !st.look) wantYaw += Math.sin(t * 0.4) * 0.15;
    const k = Math.min(1, dt * 5);
    st.headYaw += (wantYaw - st.headYaw) * k;
    st.headPitch += (wantPitch - st.headPitch) * k;
    head.rotation.set(st.headPitch, st.headYaw, 0, 'YXZ');
  }

  return {
    group,
    anchor,
    hit,
    mats,
    textures,
    update,
    lookAt(v) {
      st.look = v ? v.clone() : null;
    },
    goTo(v, done, speed = 0.95) {
      st.errand = { v: v.clone(), done, speed };
    },
    talk(sec) {
      st.talk = sec;
    },
    hold(still) {
      st.still = !!still;
    },
  };
}

const PI2 = Math.PI / 2;
