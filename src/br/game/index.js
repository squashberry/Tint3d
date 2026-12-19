// Battle Royale mode entry. Hooked into the menu's BATTLE ROYALE button (see main.js: 'tint3d:play').
// 100 combatants (you + 99 bots), loot, healing, storm, zombies, plant zombies, hover vehicles, free respawn flights.

import * as THREE from 'three';
import { createSplatIsland } from '../../maps/splatIsland/index.js';
import { BRSim } from './sim.js';
import { BRView } from './view.js';
import { BRHud } from './hud.js';
import { BRControls } from './controls.js';

let session = null;

// Fullscreen + landscape lock (needs a user gesture; iPhone Safari has no fullscreen API for pages, so it is skipped there).
export function requestBRFullscreen() {
  try {
    const el = document.documentElement;
    const rq = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (!rq || document.fullscreenElement || document.webkitFullscreenElement) return;
    const p = rq.call(el, { navigationUI: 'hide' });
    if (p && p.then) p.then(() => { try { screen.orientation?.lock?.('landscape')?.catch(() => {}); } catch (e) { /* not supported */ } }).catch(() => {});
  } catch (e) { /* fullscreen unavailable */ }
}

export async function startBattleRoyale() {
  if (session) return session;
  window.__brActive = true;
  const root = document.createElement('div');
  root.className = 'br-root';
  root.innerHTML = '<div style="position:absolute;inset:0;display:grid;place-content:center;text-align:center;color:#20d8e9;letter-spacing:.35em;font:700 26px Rajdhani,system-ui,sans-serif">LOADING THE ISLAND…<br><small id="br-load" style="color:#ff7652;font-size:13px">GENERATING MAP</small></div>';
  document.body.appendChild(root);
  const say = (m) => { const e = root.querySelector('#br-load'); if (e) e.textContent = m; };
  const tick = () => new Promise((r) => setTimeout(r, 30));
  await tick();
  const sunDir = new THREE.Vector3(0.5, 0.62, -0.6).normalize();
  const island = createSplatIsland({ quality: 'medium', sunDirection: sunDir });
  say('SPAWNING 99 BOTS, ZOMBIES AND VEHICLES'); await tick();
  const sim = new BRSim(island, { seed: (Date.now() & 0xffff) + 1 });
  say('LOADING CHARACTERS'); await tick();
  root.innerHTML = '';
  const view = new BRView({ container: root, sim, island, sunDirection: sunDir });
  await view.loadCharacters();
  await view.loadAircraft().catch((e) => console.warn('[BR] aircraft', e));
  const controls = new BRControls(view.canvas, root, view.isTouch);
  const hud = new BRHud({ container: root, sim, island, onPlayAgain: () => { stopBattleRoyale(); startBattleRoyale(); }, onExit: () => stopBattleRoyale() });
  let started = false;
  let raf = 0;
  const route = island.busRoute(Math.random);
  const dir = { x: route.end.x - route.start.x, z: route.end.z - route.start.z };
  const startBus = () => {
    if (started) return;
    started = true;
    view.sfx.start();
    sim.startBus({ x: route.start.x, y: 420, z: route.start.z }, dir);
    controls.s.yaw = Math.atan2(-dir.x, -dir.z);
    controls.s.pitch = -0.2;
    view.canvas.requestPointerLock?.();
  };
  hud.onStart(() => { requestBRFullscreen(); startBus(); });
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const c = controls.poll();
    const p = sim.player;
    if (started) {
      p.yaw = c.yaw; p.pitch = c.pitch;
      const cm = p.cmd;
      cm.mx = c.mx; cm.mz = c.mz; cm.fire = c.fire; cm.jump = c.jump; cm.sprint = c.sprint; cm.dive = c.dive; cm.boost = c.boost; cm.drive = c.mz; cm.steer = c.mx;
      cm.reload = c.reload; cm.slide = cm.slide || c.slide; cm.dash = cm.dash || c.dash; cm.interact = cm.interact || c.interact; cm.slot = c.slot; cm.slotDelta = c.slotDelta; cm.use = c.use;
      if (c.map) hud.toggleMap();
      if (c.respawn && !p.alive && !p.out) sim.requestRespawn(p, 'auto');
      sim.update(Math.min(dt, 0.05));
      view.handleEvents(sim.drain(), (e) => hud.onEvent(e));
    }
    const info = view.frame(dt, { yaw: c.yaw, pitch: c.pitch, aim: c.aim });
    hud.update(dt, view, info, c.yaw);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  session = { sim, island, view, hud, controls, stop() { cancelAnimationFrame(raf); controls.dispose(); hud.dispose(); view.dispose(); root.remove(); document.exitPointerLock?.(); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); try { screen.orientation?.unlock?.(); } catch (e) { /* ignore */ } window.__brActive = false; session = null; } };
  window.__br = session;
  return session;
}

export function stopBattleRoyale() { session?.stop(); }
