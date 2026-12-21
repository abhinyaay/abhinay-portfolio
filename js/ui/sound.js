// Synthesized sound. No audio files: everything is WebAudio oscillators + noise.
// Off by default; the AudioContext is only created/resumed on a user gesture.

import { store } from './util.js';

const KEY = 'ak-sound';

export function createSound() {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let hum = null;
  let whirTimer = 0;
  let enabled = store(KEY) === 'on';
  const last = {};
  const listeners = new Set();

  function ensure() {
    if (!AC) return null;
    if (!ctx) {
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.55;
        master.connect(ctx.destination);
        const len = ctx.sampleRate * 2;
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      } catch (e) {
        ctx = null;
        return null;
      }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  const noise = () => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    return src;
  };

  function env(g, t, peak, attack, release) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
  }

  function throttled(name, ms) {
    const now = performance.now();
    if (last[name] && now - last[name] < ms) return true;
    last[name] = now;
    return false;
  }

  // ── one-shots ──
  const voices = {
    click(t, { soft = false } = {}) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(soft ? 1900 : 2400, t);
      o.frequency.exponentialRampToValueAtTime(soft ? 900 : 1200, t + 0.04);
      env(g, t, soft ? 0.025 : 0.05, 0.002, 0.05);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + 0.08);
      const n = noise();
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 3500;
      const ng = ctx.createGain();
      env(ng, t, soft ? 0.015 : 0.03, 0.001, 0.025);
      n.connect(f).connect(ng).connect(master);
      n.start(t, Math.random());
      n.stop(t + 0.05);
    },
    hover(t) { voices.click(t, { soft: true }); },
    key(t) {
      const n = noise();
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 2200 + Math.random() * 1600;
      f.Q.value = 1.2;
      const g = ctx.createGain();
      env(g, t, 0.05 + Math.random() * 0.02, 0.001, 0.03);
      n.connect(f).connect(g).connect(master);
      n.start(t, Math.random());
      n.stop(t + 0.05);
    },
    swoosh(t) {
      const n = noise();
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 0.9;
      f.frequency.setValueAtTime(500, t);
      f.frequency.exponentialRampToValueAtTime(2600, t + 0.28);
      f.frequency.exponentialRampToValueAtTime(1400, t + 0.42);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      n.connect(f).connect(g).connect(master);
      n.start(t, Math.random());
      n.stop(t + 0.5);
    },
    open(t) {
      // little two-note "page" for overlays
      [660, 990].forEach((hz, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = hz;
        env(g, t + i * 0.06, 0.035, 0.005, 0.18);
        o.connect(g).connect(master);
        o.start(t + i * 0.06);
        o.stop(t + i * 0.06 + 0.25);
      });
    },
    thud(t) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(130, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
      env(g, t, 0.16, 0.003, 0.22);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + 0.32);
      const n = noise();
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 900;
      const ng = ctx.createGain();
      env(ng, t, 0.06, 0.002, 0.12);
      n.connect(f).connect(ng).connect(master);
      n.start(t, Math.random());
      n.stop(t + 0.2);
    },
    error(t) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.value = 180;
      env(g, t, 0.02, 0.004, 0.12);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + 0.16);
    },
    success(t) {
      [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.value = hz;
        env(g, t + i * 0.08, 0.04, 0.01, 0.3);
        o.connect(g).connect(master);
        o.start(t + i * 0.08);
        o.stop(t + i * 0.08 + 0.4);
      });
    },
  };

  const THROTTLE = { hover: 70, key: 22, click: 40 };

  function play(name, opts) {
    if (!enabled || !voices[name]) return;
    if (THROTTLE[name] && throttled(name, THROTTLE[name])) return;
    if (!ensure() || ctx.state !== 'running') return;
    try { voices[name](ctx.currentTime + 0.005, opts); } catch (e) { /* ignore */ }
  }

  // ── ambience: low room hum + occasional server-fan whir ──
  function startAmbience() {
    if (!ensure() || hum) return;
    const t = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.05, t + 1.6);
    out.connect(master);
    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.value = 50;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = 100.4;
    const g2 = ctx.createGain();
    g2.gain.value = 0.35;
    const n = noise();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 180;
    const ng = ctx.createGain();
    ng.gain.value = 0.5;
    o1.connect(out);
    o2.connect(g2).connect(out);
    n.connect(lp).connect(ng).connect(out);
    o1.start(); o2.start(); n.start();
    hum = { out, nodes: [o1, o2, n] };
    scheduleWhir();
  }

  function stopAmbience() {
    clearTimeout(whirTimer);
    if (!hum || !ctx) { hum = null; return; }
    const h = hum;
    hum = null;
    const t = ctx.currentTime;
    try {
      h.out.gain.cancelScheduledValues(t);
      h.out.gain.setValueAtTime(Math.max(0.0001, h.out.gain.value), t);
      h.out.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      h.nodes.forEach((nd) => nd.stop(t + 0.45));
    } catch (e) { /* ignore */ }
  }

  function scheduleWhir() {
    clearTimeout(whirTimer);
    whirTimer = setTimeout(() => {
      if (enabled && hum && ctx && ctx.state === 'running' && !document.hidden) whir();
      if (enabled) scheduleWhir();
    }, 18000 + Math.random() * 24000);
  }

  function whir() {
    const t = ctx.currentTime;
    const dur = 3.2;
    const n = noise();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.5;
    bp.frequency.setValueAtTime(220, t);
    bp.frequency.linearRampToValueAtTime(420, t + dur * 0.4);
    bp.frequency.linearRampToValueAtTime(260, t + dur);
    const am = ctx.createGain();
    am.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 9;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.35;
    lfo.connect(lfoGain).connect(am.gain);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp).connect(am).connect(g).connect(master);
    n.start(t, Math.random());
    lfo.start(t);
    n.stop(t + dur + 0.1);
    lfo.stop(t + dur + 0.1);
  }

  function set(on, { persist = true } = {}) {
    enabled = !!on;
    if (persist) store(KEY, enabled ? 'on' : 'off');
    if (enabled) {
      ensure();
      startAmbience();
      play('click');
    } else {
      stopAmbience();
    }
    listeners.forEach((fn) => fn(enabled));
    return enabled;
  }

  // Browsers block audio until a gesture: if sound was persisted "on",
  // start it on the first pointer/key interaction.
  function armGesture() {
    const go = () => {
      window.removeEventListener('pointerdown', go, true);
      window.removeEventListener('keydown', go, true);
      if (enabled) { ensure(); startAmbience(); }
    };
    window.addEventListener('pointerdown', go, true);
    window.addEventListener('keydown', go, true);
  }
  armGesture();

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else if (enabled) ctx.resume().catch(() => {});
  });

  return {
    get enabled() { return enabled; },
    set,
    toggle: () => set(!enabled),
    play,
    onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    supported: !!AC,
  };
}
