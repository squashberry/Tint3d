// Bot brain: perception, target choice, looting (including walking into houses), healing, storm rotation,
// vehicle use, zombie/plant reactions (fight or flee depending on who can outrun whom), flanking and third-party caution.

import { WEAPONS, HEALS, ZOMBIES, PLANTS, VEHICLES, MAX_HP } from './data.js';

const hyp = Math.hypot;
const SPRINT = 13.8;
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const faceYaw = (dx, dz) => Math.atan2(-dx, -dz);
const doorFront = (h) => ({ x: h.x + (h.d / 2 + 2.6) * Math.sin(h.rot), z: h.z + (h.d / 2 + 2.6) * Math.cos(h.rot) });

export function botBrain(sim, a, dt) {
  const b = a.bot;
  if (a.state === 'vehicle') return botDrive(sim, a, dt);
  if (a.state !== 'ground') return;
  const c = a.cmd;
  b.thinkT -= dt;
  if (b.thinkT <= 0) { b.thinkT = 0.14 + sim.r() * 0.1; think(sim, a); }
  c.mx = 0; c.mz = 0; c.sprint = false; c.jump = false;
  act(sim, a, dt);
}

function los(sim, a, t, d) {
  const n = Math.min(14, Math.ceil(d / 8));
  const y0 = a.pos.y + 1.6, y1 = t.pos.y + 1.2;
  for (let i = 1; i < n; i++) { const k = i / n; if (sim.groundY(a.pos.x + (t.pos.x - a.pos.x) * k, a.pos.z + (t.pos.z - a.pos.z) * k) > y0 + (y1 - y0) * k + 0.3) return false; }
  return true;
}

function weaponScore(w, d) {
  const def = WEAPONS[w.type];
  const fit = 1 / (1 + Math.abs(Math.log((d + 6) / (def.ideal + 6))) * 1.4);
  return def.dmg * def.pellets / def.rate * fit * (1 + w.rarity * 0.12);
}
function chooseWeapon(sim, a, d) {
  let best = a.cur, bs = -1;
  a.slots.forEach((w, i) => { if (!w) return; const def = WEAPONS[w.type]; if (w.mag <= 0 && a.ammo[def.ammo] <= 0) return; const s = weaponScore(w, d); if (s > bs) { bs = s; best = i; } });
  if (best !== a.cur && a.reloadT <= 0) { a.cur = best; a.fireCD = Math.max(a.fireCD, 0.35); }
}
const hasGun = (a) => { const w = a.slots[a.cur]; return !!w && (w.mag > 0 || a.ammo[WEAPONS[w.type].ammo] > 0); };

function think(sim, a) {
  const b = a.bot, p = a.pos, st = sim.storm;
  const total = a.hp + a.shield;
  const vis = 55 + b.skill * 85;
  let enemy = null, ed = 1e9, nEnemies = 0;
  sim._near(sim.grid, p.x, p.z, vis, 32, (t) => {
    if (t === a || !t.alive || t.state !== 'ground') return;
    const d = hyp(t.pos.x - p.x, t.pos.z - p.z);
    if (d > vis) return;
    if (!los(sim, a, t, d)) return;
    nEnemies++;
    if (d < ed) { ed = d; enemy = t; }
  });
  let zomb = null, zd = 1e9;
  for (const z of sim.zombies) if (z.alive && Math.abs(z.pos.x - p.x) < 50 && Math.abs(z.pos.z - p.z) < 50) { const d = hyp(z.pos.x - p.x, z.pos.z - p.z); const chasing = z.target === a; if ((chasing || d < 24) && d < zd) { zd = d; zomb = z; } }
  let plant = null, pdist = 1e9;
  for (const pl of sim.plants) if (pl.alive && Math.abs(pl.pos.x - p.x) < 40 && Math.abs(pl.pos.z - p.z) < 40) { const d = hyp(pl.pos.x - p.x, pl.pos.z - p.z); if (d < pdist) { pdist = d; plant = pl; } }
  if (!enemy && a.lastHitBy && a.lastHitBy.alive && sim.sinceHit(a) < 4 && a.lastHitBy.state === 'ground') b.lastSeen = { x: a.lastHitBy.pos.x, z: a.lastHitBy.pos.z, t: sim.time };
  if (enemy) { b.acq = (b.acq || 0) + 0.18; if (b.acq < b.react) enemy = null; else b.lastSeen = { x: enemy.pos.x, z: enemy.pos.z, t: sim.time }; } else b.acq = 0;

  // early game: most bots loot first instead of rushing the nearest enemy
  if (enemy && sim.matchT < 80 && b.aggr < 0.85 && ed > 16 && sim.sinceHit(a) > 6) enemy = null;
  const gun = hasGun(a);
  const outside = sim.inStorm(p) || (st.shrinking && hyp(p.x - st.to.x, p.z - st.to.z) > st.to.radius - 20);
  b.enemy = enemy; b.ed = ed; b.zomb = zomb; b.zd = zd; b.plant = plant; b.pd = pdist; b.n = nEnemies;

  // --- zombies: fight or flee depending on who can run faster and how healthy we are
  if (zomb && zd < 24) {
    const def = ZOMBIES[zomb.type];
    const canOutrun = SPRINT > def.speed * 1.12;
    const weak = total < 70 || !gun || zomb.type === 'brute' || a.ammo[WEAPONS[a.slots[a.cur]?.type]?.ammo] < 6;
    if (weak && canOutrun) { b.mode = 'flee'; b.fleeFrom = zomb.pos; b.fleeT = 2.5; b.why = 'zombie'; return; }
    if (gun) { b.mode = 'fight'; b.target = zomb; b.kind = 'zombie'; return; }
    b.mode = 'flee'; b.fleeFrom = zomb.pos; b.fleeT = 2.5; return;
  }
  if (plant && pdist < PLANTS[plant.type].range + 4 && b.mode !== 'fight') {
    const long = a.slots.some((w) => w && (w.type === 'sniper' || w.type === 'rifle' || w.type === 'launcher') && w.mag > 0);
    if (long && pdist > PLANTS[plant.type].range - 2 && sim.r() < 0.5) { b.mode = 'fight'; b.target = plant; b.kind = 'plant'; return; }
    b.mode = 'avoid'; b.fleeFrom = plant.pos; b.fleeT = 1.5; return;
  }
  // --- enemies
  if (enemy) {
    const myPow = total * (gun ? 1 : 0.3), their = enemy.hp + enemy.shield;
    const crowd = nEnemies >= 3;
    if ((total < b.caution * MAX_HP * 0.9 && ed > 12) || crowd && total < 120 || !gun) {
      b.mode = 'flee'; b.fleeFrom = enemy.pos; b.fleeT = 3 + sim.r() * 2; return;
    }
    if (myPow * (0.6 + b.aggr) > their * 0.45 || ed < 25) { b.mode = 'fight'; b.target = enemy; b.kind = 'actor'; chooseWeapon(sim, a, ed); return; }
    b.mode = 'flee'; b.fleeFrom = enemy.pos; b.fleeT = 2; return;
  }
  if (b.mode === 'fight') { b.mode = b.lastSeen && sim.time - b.lastSeen.t < 6 && b.aggr > 0.4 ? 'search' : 'rotate'; }
  if (b.mode === 'flee' && b.fleeT > 0) return;
  // --- recover
  if (!a.using) {
    if (a.hp < 80 && a.heals.medkit > 0 && total < 110 && (!zomb)) { sim.useHeal(a, 'medkit'); b.mode = 'heal'; return; }
    if (a.hp < 70 && a.heals.slurp > 0) { sim.useHeal(a, 'slurp'); b.mode = 'heal'; return; }
    if (a.hp < 75 && a.heals.bandage > 0) { sim.useHeal(a, 'bandage'); b.mode = 'heal'; return; }
    if (a.shield < 50 && a.heals.bigShield > 0) { sim.useHeal(a, 'bigShield'); b.mode = 'heal'; return; }
    if (a.shield < 25 && a.heals.miniShield > 0) { sim.useHeal(a, 'miniShield'); b.mode = 'heal'; return; }
  } else { b.mode = 'heal'; return; }
  // --- storm rotation (with vehicles when the safe zone is far)
  if (outside || (st.shrinking && sim.matchT > 100)) {
    b.mode = 'rotate';
    const tx = st.next ? st.next.x : st.center.x, tz = st.next ? st.next.z : st.center.z;
    const rad = (st.shrinking ? st.to.radius : st.radius) * 0.55;
    if (!b.goal || b.goal.kind !== 'safe' || sim.r() < 0.02) { const ang = sim.r() * 6.28, rr = Math.sqrt(sim.r()) * rad; b.goal = { x: tx + Math.cos(ang) * rr, z: tz + Math.sin(ang) * rr, kind: 'safe' }; }
    const dd = hyp(b.goal.x - p.x, b.goal.z - p.z);
    if (dd > 380) { const v = findVehicle(sim, a, 90); if (v) { b.mode = 'vehicle'; b.vehicle = v; return; } }
    return;
  }
  // --- loot while it is useful
  const needGun = !gun || a.slots.filter(Boolean).length < 2;
  const wantLoot = needGun || b.greed > 0.35 || a.ammo.light + a.ammo.heavy + a.ammo.shells < 40 || sim.matchT < 240;
  if (wantLoot) {
    b.mode = 'loot';
    if (!b.loot || b.loot.pt.taken || (sim.time - b.loot.t0 > 40)) b.loot = pickLoot(sim, a);
    if (b.loot) return;
  }
  // --- hunt or roam towards the circle
  if (b.aggr > 0.55 && sim.aliveCount < 45) {
    let t = null, td = 380;
    for (const o of sim.actors) if (o !== a && o.alive && o.state === 'ground') { const d = hyp(o.pos.x - p.x, o.pos.z - p.z); if (d < td) { td = d; t = o; } }
    if (t) { b.mode = 'hunt'; b.goal = { x: t.pos.x, z: t.pos.z, kind: 'hunt' }; return; }
  }
  b.mode = 'rotate';
  if (!b.goal || b.goal.kind !== 'safe' || hyp(b.goal.x - p.x, b.goal.z - p.z) < 14) { const tx = st.center.x, tz = st.center.z, rad = st.radius * 0.6; const ang = sim.r() * 6.28, rr = Math.sqrt(sim.r()) * rad; b.goal = { x: tx + Math.cos(ang) * rr, z: tz + Math.sin(ang) * rr, kind: 'safe' }; }
}

function findVehicle(sim, a, maxD) {
  let best = null, bd = maxD;
  for (const v of sim.vehicles) if (v.alive && !v.driver && v.hp > 80) { const d = hyp(v.pos.x - a.pos.x, v.pos.z - a.pos.z); if (d < bd) { bd = d; best = v; } }
  return best;
}

function pickLoot(sim, a) {
  const b = a.bot, p = a.pos;
  let best = null, bs = -1e9;
  sim._near(sim.lootGrid, p.x, p.z, 230, 40, (pt) => {
    if (pt.taken || b.openedPts.has(pt.i)) return;
    if (Math.abs(pt.y - p.y) > 40) return;
    if (sim.inStorm(pt)) return;
    for (const pl of sim.plants) if (pl.alive && hyp(pl.pos.x - pt.x, pl.pos.z - pt.z) < 16) return;
    const d = hyp(pt.x - p.x, pt.z - p.z);
    const sc = (pt.tier || 1) * (1 + b.greed) * (pt.type === 'chest' ? 1.7 : 1) - d * 0.025;
    if (sc > bs) { bs = sc; best = pt; }
  });
  if (!best) return null;
  const h = sim.houseById.get(best.poi);
  return { pt: best, house: h || null, stage: h ? 'door' : 'direct', front: h ? doorFront(h) : null, t0: sim.time };
}

// ------------------------------------------------------------------ acting every frame
function moveTo(sim, a, gx, gz, sprint, stop = 1.2) {
  const c = a.cmd, p = a.pos, b = a.bot;
  let dx = gx - p.x, dz = gz - p.z;
  const d = hyp(dx, dz);
  if (d < stop) return true;
  dx /= d; dz /= d;
  // keep clear of plants and water
  for (const pl of sim.plants) if (pl.alive) { const px = p.x - pl.pos.x, pz = p.z - pl.pos.z, pd = hyp(px, pz); if (pd < 11 && pd > 0.1) { dx += (px / pd) * 1.5; dz += (pz / pd) * 1.5; } }
  if (sim.island.inWater(p.x + dx * 4, p.z + dz * 4) && !sim.island.inWater(p.x, p.z)) { const t = dx; dx = -dz; dz = t; }
  // steering round obstacles when this bot is simulated in detail
  if (a.detail && !a.ghost) {
    const cols = sim.island.queryColliders(p.x + dx * 2.2, p.z + dz * 2.2, 1.4);
    for (const col of cols) { if (col.kind === 'box' && !(col.y1 > p.y + 0.5 && col.y0 < p.y + 1.6)) continue; const ddx = p.x + dx * 2.2 - col.x, ddz = p.z + dz * 2.2 - col.z; const rr = col.kind === 'circle' ? col.r + 0.9 : Math.max(col.hx, col.hz) + 0.9; if (hyp(ddx, ddz) < rr) { const s = b.strafe || 1; const t = dx; dx = -dz * s; dz = t * s; break; } }
  }
  const n = hyp(dx, dz) || 1;
  c.mx = dx / n; c.mz = dz / n; c.sprint = sprint;
  // stuck detection
  b.stuckT = (b.stuckT || 0) + 0.016;
  if (!b.lp || hyp(b.lp.x - p.x, b.lp.z - p.z) > 1.2) { b.lp = { x: p.x, z: p.z }; b.stuckT = 0; }
  if (b.stuckT > 1.4) { b.strafe = -(b.strafe || 1); c.jump = true; b.stuckT = 0; if (b.loot && sim.time - b.loot.t0 > 14) b.openedPts.add(b.loot.pt.i), b.loot = null; }
  return false;
}

function act(sim, a, dt) {
  const b = a.bot, c = a.cmd, p = a.pos;
  b.fleeT = Math.max(0, (b.fleeT || 0) - dt);
  if (b.strafeT <= 0) { b.strafe = (sim.r() < 0.5 ? -1 : 1); b.strafeT = 0.7 + sim.r() * 1.2; }
  b.strafeT -= dt;
  if (b.mode !== 'loot' || !b.loot || b.loot.stage !== 'inside') { if (a.ghost) { a.ghost = false; a.ghostY = null; } }
  switch (b.mode) {
    case 'fight': {
      const t = b.target;
      if (!t || (t.alive === false) || (b.kind === 'actor' && t.state !== 'ground')) { b.mode = 'rotate'; break; }
      const dx = t.pos.x - p.x, dz = t.pos.z - p.z, d = hyp(dx, dz) || 1;
      const w = a.slots[a.cur]; const def = w ? WEAPONS[w.type] : null;
      const lead = def?.projSpeed ? d / def.projSpeed : d / 400;
      const vx = (t.vel?.x || 0) * lead, vz = (t.vel?.z || 0) * lead;
      a.yaw = faceYaw(dx + vx, dz + vz);
      a.pitch = Math.atan2((t.pos.y + 1.2) - (p.y + 1.62), d);
      const ideal = def ? def.ideal : 15;
      let mvx = 0, mvz = 0;
      if (b.kind === 'zombie' || b.kind === 'plant') { if (d < 12) { mvx = -dx / d; mvz = -dz / d; } }
      else if (d > ideal * 1.4) { mvx = dx / d; mvz = dz / d; }
      else if (d < ideal * 0.55) { mvx = -dx / d; mvz = -dz / d; }
      mvx += (-dz / d) * b.strafe * 0.8; mvz += (dx / d) * b.strafe * 0.8;
      const n = hyp(mvx, mvz) || 1; c.mx = mvx / n; c.mz = mvz / n; c.sprint = false;
      if (sim.r() < 0.015) c.jump = true;
      if (def && d <= def.range) { if (sim.r() < 0.35 + b.skill * 0.6 || def.auto) sim.tryFire(a); }
      else if (d > (def ? def.range : 40)) { c.mx = dx / d; c.mz = dz / d; c.sprint = true; }
      if (a.slots[a.cur] && a.slots[a.cur].mag < 3 && d > 20 && a.reloadT <= 0) sim.reload(a);
      break;
    }
    case 'flee': case 'avoid': {
      const f = b.fleeFrom;
      if (!f || b.fleeT <= 0) { b.mode = 'rotate'; break; }
      let dx = p.x - f.x, dz = p.z - f.z; const d = hyp(dx, dz) || 1; dx /= d; dz /= d;
      const st = sim.storm; const sx = st.center.x - p.x, sz = st.center.z - p.z, sd = hyp(sx, sz) || 1;
      const wgt = sim.inStorm(p) ? 0.9 : 0.25;
      const mx = dx + (sx / sd) * wgt, mz = dz + (sz / sd) * wgt; const n = hyp(mx, mz) || 1;
      c.mx = mx / n; c.mz = mz / n; c.sprint = b.mode === 'flee'; if (sim.r() < 0.01) c.jump = true; if (b.mode === 'flee' && a.grounded && sim.r() < 0.008) c.slide = true;
      a.yaw = faceYaw(c.mx, c.mz);
      if (b.mode === 'flee' && d > 40) b.fleeT = Math.min(b.fleeT, 0.3);
      break;
    }
    case 'heal': { a.yaw += Math.sin(sim.time) * 0.01; if (!a.using) b.mode = 'rotate'; break; }
    case 'search': {
      const ls = b.lastSeen;
      if (!ls || sim.time - ls.t > 7) { b.mode = 'rotate'; break; }
      moveTo(sim, a, ls.x, ls.z, true, 4); a.yaw = faceYaw(c.mx, c.mz);
      break;
    }
    case 'vehicle': {
      const v = b.vehicle;
      if (!v || !v.alive || v.driver) { b.mode = 'rotate'; break; }
      if (moveTo(sim, a, v.pos.x, v.pos.z, true, 3)) { sim.interactBot(a, v); b.mode = 'rotate'; } else a.yaw = faceYaw(c.mx, c.mz);
      break;
    }
    case 'loot': {
      const L = b.loot;
      if (!L) { b.mode = 'rotate'; break; }
      const pt = L.pt;
      if (L.stage === 'door') { if (moveTo(sim, a, L.front.x, L.front.z, a.hp > 40, 2.4)) { L.stage = 'inside'; a.ghost = true; a.ghostY = pt.y; } }
      else if (L.stage === 'inside') {
        a.ghost = true; a.ghostY = pt.y;
        if (moveTo(sim, a, pt.x, pt.z, false, 1.2)) { sim.openLootPoint(pt, a); b.openedPts.add(pt.i); sim.autoPickup(a, 3.5); L.stage = 'out'; }
      } else if (L.stage === 'out') { if (moveTo(sim, a, L.front.x, L.front.z, false, 1.8)) { a.ghost = false; a.ghostY = null; b.loot = null; } }
      else { if (moveTo(sim, a, pt.x, pt.z, true, 1.6)) { sim.openLootPoint(pt, a); b.openedPts.add(pt.i); sim.autoPickup(a, 3.5); b.loot = null; } }
      if (b.loot) a.yaw = faceYaw(c.mx, c.mz);
      // grab nearby ground items on the way
      break;
    }
    default: {
      const g = b.goal;
      if (g) { const far = hyp(g.x - p.x, g.z - p.z); if (moveTo(sim, a, g.x, g.z, far > 25 || sim.inStorm(p), 6)) b.goal = null; else a.yaw = faceYaw(c.mx, c.mz); }
      // idle: reload when topped down
      const w = a.slots[a.cur]; if (w && w.mag < WEAPONS[w.type].mag * 0.5 && !b.enemy) sim.reload(a);
    }
  }
  // pick up the best weapon on the ground within a short walk
  if (!b.enemy && sim.r() < 0.05) sim.autoPickup(a, 4);
}

function botDrive(sim, a, dt) {
  const b = a.bot, v = a.vehicle;
  if (!v) return;
  if (v.driver !== a) return;
  const st = sim.storm;
  const g = b.goal && b.goal.kind === 'safe' ? b.goal : { x: st.center.x, z: st.center.z, kind: 'safe' };
  const dx = g.x - v.pos.x, dz = g.z - v.pos.z, d = hyp(dx, dz);
  const want = faceYaw(dx, dz);
  const diff = wrap(want - v.yaw);
  let steer = -Math.max(-1, Math.min(1, diff * 2));
  let drive = d > 120 ? 1 : 0.4;
  if (Math.abs(v.speed) < 1.5) { v.stuck += dt; if (v.stuck > 1.5) { drive = -1; steer = (sim.r() < 0.5 ? -1 : 1); if (v.stuck > 2.6) v.stuck = 0; } } else v.stuck = 0;
  v.input = { drive, steer, boost: d > 420 };
  a.yaw = v.yaw;
  if (d < 90 || v.hp < v.hp * 0 + 40 || (!sim.inStorm(a.pos) && d < 160)) sim._exitVehicle(a, false);
}
