// Tint3d sound effects, all synthesized (no samples, no licences). Every sound goes through one
// compressed master bus, is positioned in stereo and attenuated by distance, and is rate-limited so
// busy fights (and weak CPUs) never pile up dozens of voices.
export function createSfx({ getContext, isOn, listener, isCheap }) {
  let ctx = null;
  let bus = null;
  let noise = null;
  let active = 0;
  const last = {};
  let stepClock = 0;
  let stepIndex = 0;
  let heartClock = 0;
  let ambience = null;
  let gullClock = 6;

  const ready = () => {
    if (!isOn()) return null;
    try {
      const c = getContext();
      if (c.state !== 'running') return null;
      if (c !== ctx) {
        ctx = c;
        noise = null;
        const compressor = c.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.ratio.value = 5;
        const master = c.createGain();
        master.gain.value = 0.9;
        master.connect(compressor);
        compressor.connect(c.destination);
        bus = master;
      }
      return c;
    } catch { return null; }
  };
  const gate = (name, ms) => { const now = performance.now(); if (now - (last[name] || 0) < ms) return false; last[name] = now; return true; };
  const take = () => {
    if (active > (isCheap() ? 7 : 14)) return false;
    active++;
    setTimeout(() => { active--; }, 450);
    return true;
  };
  const noiseBuffer = (c) => {
    if (noise) return noise;
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noise;
  };
  /** Output node for a voice: master bus, or a distance-attenuated + panned send. */
  const out = (c, sp) => {
    if (!sp) return bus;
    if (sp.gain <= 0.02) return null;
    const g = c.createGain();
    g.gain.value = sp.gain;
    if (c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = sp.pan;
      g.connect(p);
      p.connect(bus);
    } else g.connect(bus);
    return g;
  };
  const tone = (c, o, type, f0, f1, dur, gain, delay = 0) => {
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.015, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(o);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  };
  const burst = (c, o, f0, f1, dur, gain, q = 1, delay = 0, type = 'bandpass') => {
    const t = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c);
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(f0, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.02, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(o);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  };
  /** Play helper: checks audio is on, rate-limits, takes a voice, resolves the spatial send. */
  const play = (name, ms, sp, fn) => {
    const c = ready();
    if (!c || !gate(name, ms) || !take()) return;
    const o = out(c, sp);
    if (!o) return;
    fn(c, o);
  };

  const api = {
    /** distance + stereo position of a world point relative to the camera */
    spatial(position) {
      const l = listener();
      const dx = position.x - l.position.x;
      const dy = position.y - l.position.y;
      const dz = position.z - l.position.z;
      const dist = Math.hypot(dx, dy, dz) || 1;
      const gain = Math.pow(Math.max(0, 1 - dist / 58), 1.7);
      const pan = Math.max(-1, Math.min(1, (dx * l.right.x + dz * l.right.z) / dist)) * 0.85;
      return { gain, pan };
    },

    // ---- weapons ------------------------------------------------------------------------------
    shot(weapon, sp, own) {
      play('shot-' + weapon + (own ? 'o' : 'b'), own ? 30 : 70, sp, (c, o) => {
        if (weapon === 'cannon') { tone(c, o, 'sine', 150, 42, 0.32, 0.3); burst(c, o, 700, 150, 0.3, 0.16, 0.8); tone(c, o, 'triangle', 380, 90, 0.2, 0.08); }
        else if (weapon === 'rifle') { burst(c, o, 4200, 700, 0.12, 0.2, 1.2, 0, 'highpass'); tone(c, o, 'sawtooth', 1700, 320, 0.12, 0.07); tone(c, o, 'sine', 120, 60, 0.12, 0.1); }
        else if (weapon === 'blaster') { burst(c, o, 3000, 280, 0.22, 0.24, 0.7); tone(c, o, 'sine', 130, 55, 0.2, 0.2); }
        else { tone(c, o, 'triangle', 760, 250, 0.09, own ? 0.1 : 0.07); burst(c, o, 2600, 900, 0.07, 0.07, 1.4); tone(c, o, 'sine', 200, 120, 0.06, 0.05); }
      });
    },
    empty() { play('empty', 220, null, (c, o) => { tone(c, o, 'square', 190, 140, 0.04, 0.05); burst(c, o, 3200, 2500, 0.03, 0.04, 2); }); },
    splat(sp, big) {
      play('splat', 40, sp, (c, o) => {
        burst(c, o, big ? 900 : 1500, 240, big ? 0.34 : 0.2, big ? 0.2 : 0.12, 0.9);
        tone(c, o, 'sine', big ? 260 : 420, 110, 0.12, big ? 0.14 : 0.09);
        if (big) tone(c, o, 'sine', 90, 40, 0.3, 0.2);
      });
    },
    hitMarker() { play('hitmarker', 45, null, (c, o) => { tone(c, o, 'square', 1500, 1300, 0.035, 0.05); tone(c, o, 'sine', 2300, 2000, 0.05, 0.04, 0.02); }); },
    hurt() { play('hurt', 120, null, (c, o) => { tone(c, o, 'sine', 200, 70, 0.22, 0.22); burst(c, o, 900, 200, 0.18, 0.1, 0.8); tone(c, o, 'sawtooth', 320, 150, 0.12, 0.04); }); },
    eliminate(sp, own) {
      play('eliminate', 80, sp, (c, o) => {
        tone(c, o, 'sine', 240, 50, 0.4, own ? 0.3 : 0.24);
        burst(c, o, 500, 5200, 0.38, 0.16, 0.8);
        for (let i = 0; i < 7; i++) tone(c, o, 'square', 900 + Math.random() * 2200, 300, 0.04, 0.03, 0.03 + i * 0.045);
        burst(c, o, 3000, 400, 0.4, 0.07, 3, 0.05);
      });
    },

    // ---- movement -----------------------------------------------------------------------------
    jump() { play('jump', 90, null, (c, o) => { tone(c, o, 'sine', 240, 520, 0.14, 0.1); burst(c, o, 1800, 900, 0.08, 0.04, 1); }); },
    land(intensity = 0.4) { play('land', 80, null, (c, o) => { tone(c, o, 'sine', 120, 45, 0.16, 0.14 + intensity * 0.2); burst(c, o, 700, 160, 0.12, 0.08 + intensity * 0.1, 0.9); }); },
    slide() { play('slide', 300, null, (c, o) => { burst(c, o, 900, 260, 0.7, 0.1, 1.1); tone(c, o, 'sine', 180, 90, 0.5, 0.05); }); },
    dash() { play('dash', 200, null, (c, o) => { burst(c, o, 500, 5200, 0.3, 0.13, 1.4); tone(c, o, 'sawtooth', 200, 800, 0.22, 0.04); tone(c, o, 'sine', 140, 60, 0.2, 0.12); }); },
    diveIn(sp) { play('divein', 150, sp, (c, o) => { tone(c, o, 'sine', 700, 150, 0.2, 0.14); burst(c, o, 1800, 300, 0.25, 0.1, 0.8); tone(c, o, 'sine', 300, 120, 0.12, 0.09, 0.05); }); },
    diveOut(sp) { play('diveout', 150, sp, (c, o) => { tone(c, o, 'sine', 160, 800, 0.18, 0.13); burst(c, o, 400, 2600, 0.22, 0.09, 0.9); }); },
    footstep(onInk) {
      play('step', 120, null, (c, o) => {
        if (onInk) { burst(c, o, 900, 300, 0.09, 0.07, 1.6); tone(c, o, 'sine', 260, 130, 0.07, 0.05); }
        else { burst(c, o, 320 + (stepIndex % 2) * 80, 110, 0.08, 0.08, 1, 0, 'lowpass'); tone(c, o, 'sine', 95, 55, 0.07, 0.04); }
      });
    },

    // ---- items --------------------------------------------------------------------------------
    throwItem(sp) { play('throw', 120, sp, (c, o) => { burst(c, o, 500, 3200, 0.22, 0.09, 1.5); tone(c, o, 'sine', 200, 480, 0.16, 0.04); }); },
    explode(sp, kind) {
      play('explode', 60, sp, (c, o) => {
        tone(c, o, 'sine', kind === 'sticky' ? 130 : 110, 32, 0.6, 0.34);
        burst(c, o, kind === 'sticky' ? 800 : 1500, 160, 0.55, 0.2, 0.8);
        burst(c, o, 3200, 300, 0.4, 0.08, 4, 0.04);
        if (kind === 'sticky') tone(c, o, 'sine', 300, 100, 0.3, 0.12, 0.05);
      });
    },
    iceBurst(sp) { play('ice', 100, sp, (c, o) => { [1, 1.5, 2, 2.5, 3].forEach((m, i) => tone(c, o, 'sine', 1200 * m, 1150 * m, 0.25, 0.04, i * 0.035)); burst(c, o, 6000, 2000, 0.3, 0.07, 2); }); },
    shatter(sp) { play('shatter', 120, sp, (c, o) => { burst(c, o, 7000, 1500, 0.28, 0.1, 3); for (let i = 0; i < 6; i++) tone(c, o, 'triangle', 2000 + Math.random() * 3000, 800, 0.05, 0.04, i * 0.03); }); },
    freeze(sp) { play('freeze', 200, sp, (c, o) => { tone(c, o, 'sine', 1800, 400, 0.5, 0.08); burst(c, o, 5000, 900, 0.4, 0.07, 2); }); },
    smoke(sp) { play('smoke', 200, sp, (c, o) => { burst(c, o, 3500, 1200, 1.1, 0.1, 0.6); tone(c, o, 'sine', 120, 70, 0.4, 0.1); }); },
    drink(sp) {
      play('drink', 300, sp, (c, o) => {
        for (let i = 0; i < 4; i++) { tone(c, o, 'sine', 180 + i * 10, 90, 0.16, 0.08, 0.2 + i * 0.5); burst(c, o, 700, 250, 0.14, 0.04, 1.2, 0.2 + i * 0.5); }
        tone(c, o, 'sine', 500, 900, 0.18, 0.06, 2.2);
      });
    },
    pickup() { play('pickup', 80, null, (c, o) => { tone(c, o, 'sine', 700, 1100, 0.09, 0.08); tone(c, o, 'sine', 1100, 1500, 0.1, 0.07, 0.07); }); },
    weaponPick() { play('weaponpick', 120, null, (c, o) => { tone(c, o, 'square', 300, 300, 0.05, 0.05); tone(c, o, 'square', 450, 450, 0.05, 0.05, 0.07); burst(c, o, 2500, 900, 0.12, 0.07, 2, 0.1); tone(c, o, 'sine', 800, 1200, 0.12, 0.07, 0.16); }); },

    // ---- game flow + UI -----------------------------------------------------------------------
    click() { play('click', 40, null, (c, o) => { tone(c, o, 'triangle', 640, 360, 0.05, 0.06); }); },
    respawn() { play('respawn', 300, null, (c, o) => { tone(c, o, 'sine', 200, 800, 0.35, 0.1); burst(c, o, 400, 3500, 0.35, 0.08, 1); tone(c, o, 'sine', 800, 1200, 0.2, 0.06, 0.2); }); },
    matchEnd(win = true) {
      const c = ready();
      if (!c) return;
      const o = bus;
      const notes = win ? [523, 659, 784, 1047] : [392, 349, 311, 262];
      notes.forEach((f, i) => { tone(c, o, win ? 'triangle' : 'sawtooth', f, f * 1.003, 0.35, 0.09, i * 0.14); tone(c, o, 'sine', f / 2, f / 2, 0.35, 0.07, i * 0.14); });
    },

    /** Per-frame: footsteps, heartbeat at low health, harbour ambience with the odd gull. */
    update(delta, state) {
      const c = ready();
      if (!c) { if (ambience) api.stopAmbience(); return; }
      if (state.playing) {
        if (!ambience) api.startAmbience(c);
        if (state.moving) {
          stepClock += delta;
          if (stepClock > (state.speed > 11 ? 0.25 : 0.34)) { stepClock = 0; stepIndex++; api.footstep(state.onInk); }
        } else stepClock = 0.2;
        if (state.health < 30) {
          heartClock += delta;
          if (heartClock > 0.9) { heartClock = 0; play('heart', 300, null, (cc, o) => { tone(cc, o, 'sine', 62, 40, 0.14, 0.2); tone(cc, o, 'sine', 58, 38, 0.14, 0.15, 0.17); }); }
        } else heartClock = 0.6;
        gullClock -= delta;
        if (gullClock <= 0) {
          gullClock = 9 + Math.random() * 14;
          const pan = Math.random() * 1.6 - 0.8;
          play('gull', 3000, { gain: 0.14, pan }, (cc, o) => { tone(cc, o, 'sine', 1700, 2300, 0.18, 0.2); tone(cc, o, 'sine', 2300, 1500, 0.25, 0.2, 0.2); tone(cc, o, 'sine', 1900, 2200, 0.15, 0.15, 0.55); });
        }
      } else if (ambience) api.stopAmbience();
    },
    startAmbience(c) {
      try {
        const src = c.createBufferSource();
        src.buffer = noiseBuffer(c);
        src.loop = true;
        const filter = c.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 320;
        filter.Q.value = 0.5;
        const gain = c.createGain();
        gain.gain.value = 0.02;
        const lfo = c.createOscillator();
        const lfoGain = c.createGain();
        lfo.frequency.value = 0.11;
        lfoGain.gain.value = 0.014;
        lfo.connect(lfoGain).connect(gain.gain);
        src.connect(filter).connect(gain).connect(bus);
        src.start();
        lfo.start();
        ambience = { src, lfo, gain };
      } catch { ambience = null; }
    },
    stopAmbience() {
      try { ambience?.src.stop(); ambience?.lfo.stop(); } catch { /* already stopped */ }
      ambience = null;
    }
  };
  return api;
}
