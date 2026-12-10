// In-game sound effects: thin, spatial layer over the sample library.
import { library } from './library.js';

export function createSfx({ listener }) {
  const last = {};
  let stepClock = 0;
  let heartClock = 0;
  const gate = (name, ms) => { const now = performance.now(); if (now - (last[name] || 0) < ms) return false; last[name] = now; return true; };
  const play = (bank, ms, opts) => { if (gate(bank + (opts?.tag || ''), ms)) library.play(bank, opts); };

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
    shot(weapon, sp, own) { play('shot.' + weapon, own ? 30 : 70, { sp, tag: own ? 'o' : 'b', gain: own ? 1 : 0.8 }); },
    empty() { play('empty', 220); },
    splat(sp, big) { play(big ? 'splat.big' : 'splat', 40, { sp }); },
    hitMarker() { play('hit', 45); },
    hurt() { play('hurt', 120); },
    eliminate(sp, own) { play('eliminate', 80, { sp, gain: own ? 1 : 0.9 }); },
    jump() { play('jump', 90); },
    land(intensity = 0.4) { play('land', 80, { gain: 0.6 + intensity * 0.6 }); },
    slide() { play('slide', 300); },
    dash() { play('dash', 200); },
    diveIn(sp) { play('dive.in', 150, { sp }); },
    diveOut(sp) { play('dive.out', 150, { sp }); },
    footstep(onInk) { play(onInk ? 'step.ink' : 'step', 120); },
    throwItem(sp) { play('throw', 120, { sp }); },
    explode(sp, kind) { play(kind === 'sticky' ? 'explode.sticky' : 'explode.grenade', 60, { sp }); },
    iceBurst(sp) { play('ice', 100, { sp }); },
    shatter(sp) { play('shatter', 120, { sp }); },
    freeze(sp) { play('freeze', 200, { sp }); },
    smoke(sp) { play('smoke', 200, { sp }); },
    drink(sp) { for (let i = 0; i < 4; i++) library.play('gulp', { sp, delay: 0.25 + i * 0.5 }); },
    pickup() { play('pickup', 80); },
    weaponPick() { play('weaponpick', 120); },
    click() { play('click', 40); },
    pop(power = 1) { play(power > 1.2 ? 'pickup' : 'splat', 80, { gain: 0.6 }); },
    respawn() { play('respawn', 300); },
    matchEnd(win = true) { library.play(win ? 'win' : 'lose'); },
    update(delta, state) {
      if (!state.playing) { stepClock = 0.2; return; }
      if (state.moving) {
        stepClock += delta;
        if (stepClock > (state.speed > 11 ? 0.25 : 0.34)) { stepClock = 0; api.footstep(state.onInk); }
      } else stepClock = 0.2;
      if (state.health < 30) {
        heartClock += delta;
        if (heartClock > 0.9) { heartClock = 0; library.play('heart'); library.play('heart', { delay: 0.17, gain: 0.7 }); }
      } else heartClock = 0.6;
    },
    startAmbience() {},
    stopAmbience() {}
  };
  return api;
}
