// BRSim — the battle-royale game rules and AI, independent of rendering (runs headless, 100 combatants).
//
// Phases: lobby -> bus (everyone rides the transport, jumping at will) -> live -> ended.
// Systems: freefall + umbrella glider, loot (chests, ground items, rarities), inventory + healing, hitscan/projectile
// combat, storm circles, zombies + plant zombies, hover vehicles, free respawn (loot / coins) via three respawn flights.

import { mulberry32 } from '../../maps/splatIsland/noise.js';
import { botBrain } from './botai.js';
import { WEAPONS, AMMO, HEALS, RARITY_W, MAX_HP, MAX_SHIELD, ZOMBIES, PLANTS, ZONES, VEHICLES, MATCH, respawnCost } from './data.js';

const EYE = 1.62, HGT = 1.8, RAD = 0.4;
const WALK = 4.6, SPRINT = 8.3, GRAV = 22, JUMP = 7.2;
const hyp = Math.hypot;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const A_NAMES = ['Neon', 'Ink', 'Glitch', 'Turbo', 'Pixel', 'Savage', 'Ghost', 'Nova', 'Rogue', 'Static', 'Blaze', 'Frost', 'Echo', 'Viper', 'Hyper', 'Cobalt', 'Mango', 'Zero', 'Atlas', 'Raven'];
const B_NAMES = ['Fox', 'Jaguar', 'Splat', 'Drift', 'Wolf', 'Mantis', 'Rider', 'Bolt', 'Shade', 'Panda', 'Comet', 'Hawk', 'Titan', 'Sprite', 'Gecko', 'Falcon', 'Cobra', 'Moth', 'Lynx', 'Orca'];

export class BRSim {
  constructor(island, { seed = 1, bots = MATCH.bots } = {}) {
    this.island = island;
    this.rng = mulberry32(seed);
    this.r = () => this.rng();
    this.time = 0;
    this.phase = 'lobby';
    this.events = [];
    this.actors = [];
    this.zombies = [];
    this.plants = [];
    this.vehicles = [];
    this.items = new Map();
    this.itemCells = new Map();
    this.projectiles = [];
    this.nid = 1;
    this.matchT = 0; // seconds since the first jump
    this.landCount = {};
    this.bus = null;
    this.passIndex = -1;
    this.pass = null;
    this.winner = null;
    this.houseById = new Map(island.houses.map((h) => [h.id, h]));
    this.lootPts = island.loot.map((p, i) => ({ ...p, i, taken: false, openedBy: null }));
    this.lootGrid = new Map();
    for (const p of this.lootPts) this._gadd(this.lootGrid, p, 40);
    this.grid = new Map();
    this._createActors(bots);
    this._spawnEnemies();
    this._spawnVehicles();
    this._initStorm();
  }

  // ------------------------------------------------------------------ helpers
  _botBrain(a, dt) { botBrain(this, a, dt); }
  sinceHit(a) { return this.time - a.lastHitT; }
  interactBot(a, v) { this._enterVehicle(a, v); }
  ev(type, d = {}) { this.events.push({ type, t: this.time, ...d }); }
  drain() { const e = this.events; this.events = []; return e; }
  _gk(x, z, c) { return Math.floor(x / c) * 4096 + Math.floor(z / c); }
  _gadd(map, o, c) { const k = this._gk(o.x ?? o.pos.x, o.z ?? o.pos.z, c); let a = map.get(k); if (!a) map.set(k, (a = [])); a.push(o); }
  _near(map, x, z, rad, c, fn) {
    const k0x = Math.floor((x - rad) / c), k1x = Math.floor((x + rad) / c), k0z = Math.floor((z - rad) / c), k1z = Math.floor((z + rad) / c);
    for (let cx = k0x; cx <= k1x; cx++) for (let cz = k0z; cz <= k1z; cz++) { const a = map.get(cx * 4096 + cz); if (a) for (const o of a) fn(o); }
  }
  groundY(x, z) { return this.island.heightAt(x, z); }
  get player() { return this.actors[0]; }
  get aliveCount() { let n = 0; for (const a of this.actors) if (a.alive) n++; return n; }

  // ------------------------------------------------------------------ actors
  _createActors(bots) {
    const mk = (i, isPlayer) => {
      const skill = isPlayer ? 0.7 : clamp(0.28 + this.r() * 0.5 + (this.r() < 0.12 ? 0.2 : 0), 0.25, 0.97);
      const a = {
        id: i, name: isPlayer ? 'YOU' : `${A_NAMES[(i * 7) % 20]}${B_NAMES[(i * 13) % 20]}${(i * 17) % 90 + 10}`,
        isPlayer, isBot: !isPlayer, team: isPlayer ? 1 : this.r() < 0.5 ? 1 : 2, variation: i % 6,
        pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0,
        hp: MAX_HP, shield: 0, alive: false, state: 'lobby', grounded: false, sprint: false, glider: false,
        slots: [null, null, null, null, null], cur: 0, ammo: { light: 0, heavy: 0, shells: 0, rockets: 0 }, heals: { bandage: 0, medkit: 0, miniShield: 0, bigShield: 0, slurp: 0 }, coins: MATCH.startCoins, beacons: 0,
        fireCD: 0, reloadT: 0, using: null, kills: 0, damageDealt: 0, lives: 1, placement: 0, diedAt: 0, deathPos: null, deathCause: '', killer: null,
        cmd: { mx: 0, mz: 0, fire: false, jump: false, sprint: false, reload: false, interact: false, drive: 0, steer: 0, boost: false },
        vehicle: null, seat: 0, detail: false, ghost: false, slowT: 0, lastHitBy: null, lastHitT: -99, awaiting: false, out: false, respawns: 0, spend: 0
      };
      if (!isPlayer) a.bot = { skill, aggr: this.r(), caution: 0.25 + this.r() * 0.45, greed: this.r(), react: 0.2 + (1 - skill) * 0.35, mode: 'idle', goal: null, thinkT: this.r(), strafe: 1, strafeT: 0, target: null, targetT: 0, jumpAt: 0, landing: null, openAlt: 130 + this.r() * 70, stuck: 0, fleeT: 0, openedPts: new Set(), lastSeen: null };
      return a;
    };
    this.actors.push(mk(0, true));
    for (let i = 1; i <= bots; i++) this.actors.push(mk(i, false));
  }

  giveWeapon(a, type, rarity = 0, mag = null) {
    const w = { type, rarity, mag: mag ?? WEAPONS[type].mag };
    const sc = (x) => (x ? WEAPONS[x.type].value * (1 + x.rarity * 0.3) : -1);
    let slot = a.slots.findIndex((s) => !s);
    if (slot < 0) {
      let worst = 0;
      for (let i = 1; i < 5; i++) if (sc(a.slots[i]) < sc(a.slots[worst])) worst = i;
      if (sc(w) <= sc(a.slots[worst])) return false;
      this.addItem('weapon', a.slots[worst].type, a.slots[worst].rarity, 1, a.pos.x + 1, this.groundY(a.pos.x + 1, a.pos.z), a.pos.z, a.slots[worst].mag);
      slot = worst;
    }
    a.slots[slot] = w;
    if (!a.slots[a.cur] || sc(w) > sc(a.slots[a.cur])) a.cur = slot;
    return true;
  }
  giveAmmo(a, type, qty) { const m = AMMO[type].max; const take = Math.min(qty, m - a.ammo[type]); a.ammo[type] += take; return take; }
  giveHeal(a, type, qty) { const m = HEALS[type].max; const take = Math.min(qty, m - a.heals[type]); a.heals[type] += take; return take; }
  lootValue(a) {
    let v = 0;
    for (const s of a.slots) if (s) v += WEAPONS[s.type].value * (1 + s.rarity * 0.3);
    for (const k in a.heals) v += a.heals[k] * HEALS[k].value;
    for (const k in a.ammo) v += a.ammo[k] * 0.15;
    return Math.round(v);
  }

  addItem(kind, type, rarity, qty, x, y, z, mag = null) {
    const it = { id: this.nid++, kind, type, rarity, qty, mag, x, y: y + 0.3, z, t: this.time };
    this.items.set(it.id, it);
    this._gadd(this.itemCells, it, 24);
    this.ev('itemSpawn', { item: it });
    return it;
  }
  removeItem(it) {
    this.items.delete(it.id);
    const k = this._gk(it.x, it.z, 24);
    const a = this.itemCells.get(k);
    if (a) { const i = a.indexOf(it); if (i >= 0) a.splice(i, 1); }
    this.ev('itemGone', { id: it.id });
  }
  _pickType(table) { let sum = 0; for (const k in table) sum += table[k].w ?? 1; let r = this.r() * sum; for (const k in table) { r -= table[k].w ?? 1; if (r <= 0) return k; } return Object.keys(table)[0]; }
  _rarity(tier) {
    const w = RARITY_W.map((v, i) => v * (i === 0 ? 1 - 0.2 * (tier - 1) : 1 + 0.55 * (tier - 1) * i));
    let sum = w.reduce((a, b) => a + b, 0); let r = this.r() * sum;
    for (let i = 0; i < 5; i++) { r -= w[i]; if (r <= 0) return i; }
    return 0;
  }
  // chest / floor loot roll
  openLootPoint(p, by) {
    if (p.taken) return false;
    p.taken = true; p.openedBy = by?.id ?? -1;
    this.ev('lootOpen', { i: p.i, by: by?.id });
    const x = p.x, z = p.z, y = p.y;
    const sp = (n) => [x + (this.r() - 0.5) * 1.6, z + (this.r() - 0.5) * 1.6];
    const tier = p.tier || 1;
    const drop = (kind, type, rarity, qty, mag) => { const [dx, dz] = sp(); return this.addItem(kind, type, rarity, qty, dx, y, dz, mag); };
    if (p.type === 'chest') {
      const wt = this._pickType(WEAPONS);
      drop('weapon', wt, this._rarity(tier));
      drop('ammo', WEAPONS[wt].ammo, 0, Math.ceil(AMMO[WEAPONS[wt].ammo].stack * (0.6 + this.r() * 0.6)));
      if (this.r() < 0.9) { const h = this.r(); drop('heal', h < 0.4 ? 'bandage' : h < 0.65 ? 'miniShield' : h < 0.82 ? 'medkit' : h < 0.94 ? 'bigShield' : 'slurp', 0, 1 + (this.r() < 0.4 ? 1 : 0)); }
      if (this.r() < 0.55) drop('coin', 'coin', 0, Math.round((12 + this.r() * 50) * (1 + tier * 0.3)));
      if (this.r() < 0.05 + tier * 0.025) drop('beacon', 'beacon', 3, 1);
    } else {
      const r = this.r();
      if (r < 0.34) { const at = this._pickType({ light: { w: 4 }, heavy: { w: 3 }, shells: { w: 2 }, rockets: { w: 0.4 } }); drop('ammo', at, 0, Math.ceil(AMMO[at].stack * (0.5 + this.r() * 0.5))); }
      else if (r < 0.62) { const h = this.r(); drop('heal', h < 0.55 ? 'bandage' : h < 0.85 ? 'miniShield' : 'medkit', 0, 1); }
      else if (r < 0.8) drop('coin', 'coin', 0, Math.round(8 + this.r() * 28));
      else if (r < 0.93) drop('weapon', this._pickType({ pistol: { w: 5 }, smg: { w: 4 }, shotgun: { w: 3 }, rifle: { w: 3 }, sniper: { w: 1 } }), this._rarity(Math.max(1, tier - 1)));
      else drop('heal', 'bandage', 0, 2);
    }
    return true;
  }
  // take ground items in reach (ammo / coins / heals always; weapons if better or free slot)
  autoPickup(a, reach = 2.4) {
    const list = [];
    this._near(this.itemCells, a.pos.x, a.pos.z, reach, 24, (it) => { if (hyp(it.x - a.pos.x, it.z - a.pos.z) < reach && Math.abs(it.y - a.pos.y) < 2.5) list.push(it); });
    for (const it of list) {
      if (it.kind === 'coin') { a.coins += it.qty; this.removeItem(it); this.ev('pickup', { a: a.id, what: `${it.qty} coins`, kind: 'coin' }); }
      else if (it.kind === 'beacon') { a.beacons++; this.removeItem(it); this.ev('pickup', { a: a.id, what: 'Respawn Beacon', kind: 'beacon', rarity: 3 }); }
      else if (it.kind === 'ammo') { const t = this.giveAmmo(a, it.type, it.qty); if (t > 0) { it.qty -= t; this.ev('pickup', { a: a.id, what: `${t} ${AMMO[it.type].name}`, kind: 'ammo' }); if (it.qty <= 0) this.removeItem(it); } }
      else if (it.kind === 'heal') { const t = this.giveHeal(a, it.type, it.qty); if (t > 0) { it.qty -= t; this.ev('pickup', { a: a.id, what: HEALS[it.type].name, kind: 'heal' }); if (it.qty <= 0) this.removeItem(it); } }
      else if (it.kind === 'weapon' && (a.isBot || a.cmd.pickup)) { if (this.giveWeapon(a, it.type, it.rarity, it.mag)) { this.removeItem(it); this.ev('pickup', { a: a.id, what: WEAPONS[it.type].name, kind: 'weapon', rarity: it.rarity }); } }
    }
  }

  // ------------------------------------------------------------------ enemies, plants, vehicles
  _spawnEnemies() {
    const poi = (id) => this.island.pois.find((p) => p.id === id) || this.island.landmarks.find((p) => p.id === id);
    for (const [id, rad, nw, nr, nb, ns, np] of ZONES) {
      const c = poi(id);
      if (!c) continue;
      const put = (kind, type) => {
        for (let k = 0; k < 20; k++) {
          const a = this.r() * Math.PI * 2, d = Math.sqrt(this.r()) * rad;
          const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
          if (this.groundY(x, z) < 2) continue;
          if (kind === 'z') this.zombies.push({ id: this.nid++, type, pos: { x, y: this.groundY(x, z), z }, home: { x: c.x, z: c.z, r: rad * 1.5 }, hp: ZOMBIES[type].hp, state: 'idle', target: null, cd: 0, yaw: this.r() * 6.28, vel: { x: 0, z: 0 }, alive: true, wander: this.r() * 4, zone: id });
          else this.plants.push({ id: this.nid++, type, pos: { x, y: this.groundY(x, z), z }, hp: PLANTS[type].hp, cd: this.r(), alive: true, yaw: this.r() * 6.28, zone: id, target: null });
          return;
        }
      };
      for (let i = 0; i < nw; i++) put('z', 'walker');
      for (let i = 0; i < nr; i++) put('z', 'runner');
      for (let i = 0; i < nb; i++) put('z', 'brute');
      for (let i = 0; i < ns; i++) put('p', 'snapper');
      for (let i = 0; i < np; i++) put('p', 'spitter');
    }
  }
  _spawnVehicles() {
    const pts = [];
    for (const r of this.island.roads) for (let i = 4; i < r.points.length; i += 14) pts.push(r.points[i]);
    for (const p of this.island.pois) pts.push({ x: p.x + 14, z: p.z + 22 }, { x: p.x - 18, z: p.z - 14 });
    for (let n = 0; n < MATCH.vehicles && pts.length; n++) {
      const p = pts.splice(Math.floor(this.r() * pts.length), 1)[0];
      const x = p.x + (this.r() - 0.5) * 8, z = p.z + (this.r() - 0.5) * 8;
      if (this.groundY(x, z) < 2.5) { n--; continue; }
      const type = this.r() < 0.6 ? 'bike' : 'buggy';
      this.vehicles.push({ id: this.nid++, type, pos: { x, y: this.groundY(x, z) + 1, z }, vel: { x: 0, z: 0 }, yaw: this.r() * 6.28, speed: 0, hp: VEHICLES[type].hp, driver: null, passengers: [], energy: 100, alive: true, hoverT: 0, stuck: 0, lastHit: 0 });
    }
  }

  // ------------------------------------------------------------------ storm
  _initStorm() {
    const plan = this.island.stormPlan(1234);
    this.storm = { plan, i: 0, center: { x: 0, z: 0 }, radius: plan.circles[0].radius, from: null, to: null, t: 0, hold: MATCH.stormHold[0], shrink: 0, shrinking: false, dps: 1 };
  }
  _stormUpdate(dt) {
    const s = this.storm;
    if (this.phase !== 'live') return;
    s.t += dt;
    const circles = s.plan.circles;
    if (!s.shrinking) {
      if (s.t >= s.hold && s.i + 1 < circles.length) {
        s.shrinking = true; s.t = 0; s.from = { x: s.center.x, z: s.center.z, r: s.radius }; s.to = circles[s.i + 1]; s.shrink = s.to.shrinkSeconds || 60; this.ev('stormShrink', { phase: s.i + 1 });
      }
    } else {
      const k = clamp(s.t / s.shrink, 0, 1);
      s.center.x = lerp(s.from.x, s.to.x, k); s.center.z = lerp(s.from.z, s.to.z, k); s.radius = lerp(s.from.r, s.to.radius, k);
      if (k >= 1) { s.i++; s.shrinking = false; s.t = 0; s.hold = MATCH.stormHold[Math.min(s.i, MATCH.stormHold.length - 1)]; s.dps = circles[s.i].damagePerSecond; }
    }
    s.dps = circles[Math.min(s.i + (s.shrinking ? 1 : 0), circles.length - 1)].damagePerSecond;
    // next safe zone preview (for AI / HUD)
    const nx = circles[Math.min(s.i + 1, circles.length - 1)];
    s.next = { x: nx.x, z: nx.z, r: nx.radius };
  }
  inStorm(p) { return hyp(p.x - this.storm.center.x, p.z - this.storm.center.z) > this.storm.radius; }

  // ------------------------------------------------------------------ match flow
  startBus(pos, dir, speed = 92, jumpWindow = 3400) {
    this.landCount = {};
    this.phase = 'bus';
    const n = hyp(dir.x, dir.z) || 1;
    this.bus = { pos: { x: pos.x, y: pos.y, z: pos.z }, dir: { x: dir.x / n, z: dir.z / n }, speed, travelled: 0, window: jumpWindow, over: false };
    for (const a of this.actors) {
      a.alive = true; a.state = 'bus'; a.pos = { ...pos }; a.vel = { x: 0, y: 0, z: 0 }; a.hp = MAX_HP; a.shield = 0;
      this.giveWeapon(a, 'pistol', 0); a.ammo.light = 36; a.heals.bandage = 1;
      if (a.bot) this._planLanding(a);
    }
    this.ev('bus');
  }
  _planLanding(a) {
    const b = a.bot, bus = this.bus;
    const cands = [...this.island.pois, ...this.island.landmarks.filter((l) => !l.minor)];
    let best = null, bs = -1;
    for (const p of cands) {
      const along = (p.x - bus.pos.x) * bus.dir.x + (p.z - bus.pos.z) * bus.dir.z;
      const lat = Math.abs((p.x - bus.pos.x) * -bus.dir.z + (p.z - bus.pos.z) * bus.dir.x);
      if (along < 80 || along > bus.window - 300 || lat > 1300) continue;
      const sc = (p.tier || 1) * (0.7 + this.r() * 0.9) * (b.greed + 0.4) / (1 + lat / 700) / (1 + (this.landCount[p.id] || 0) * 0.22);
      if (sc > bs) { bs = sc; best = p; }
    }
    if (!best) best = { x: bus.pos.x + bus.dir.x * 1200, z: bus.pos.z + bus.dir.z * 1200 };
    const ox = (this.r() - 0.5) * 60, oz = (this.r() - 0.5) * 60;
    this.landCount[best.id] = (this.landCount[best.id] || 0) + 1;
    b.landing = { x: best.x + ox * 2.2, z: best.z + oz * 2.2 };
    const along = (best.x - bus.pos.x) * bus.dir.x + (best.z - bus.pos.z) * bus.dir.z;
    b.jumpAt = clamp(along - 520 - this.r() * 220, 60, bus.window - 200);
  }
  jump(a, from = null) {
    if (a.state !== 'bus' && a.state !== 'flight') return;
    const src = from || this.bus;
    a.state = 'freefall'; a.glider = false; a.grounded = false;
    a.pos = { x: src.pos.x, y: src.pos.y - 3, z: src.pos.z };
    a.vel = { x: src.dir.x * src.speed * 0.45, y: -4, z: src.dir.z * src.speed * 0.45 };
    this.ev('jump', { a: a.id });
  }

  // ------------------------------------------------------------------ main update
  update(dt) {
    this.time += dt;
    if (this.phase === 'bus' || this.phase === 'live') this.matchT += dt;
    this._rebuildGrid();
    const pp = this.player.pos;
    for (const a of this.actors) a.detail = a.isPlayer || (a.alive && Math.abs(a.pos.x - pp.x) < 130 && Math.abs(a.pos.z - pp.z) < 130);
    if (this.bus) this._busUpdate(dt);
    this._passUpdate(dt);
    for (const a of this.actors) if (a.alive) this._actorUpdate(a, dt);
    for (const z of this.zombies) if (z.alive) this._zombieUpdate(z, dt);
    for (const p of this.plants) if (p.alive) this._plantUpdate(p, dt);
    for (const v of this.vehicles) if (v.alive) this._vehicleUpdate(v, dt);
    this._projectiles(dt);
    this._stormUpdate(dt);
    if (this.phase === 'live') this._stormDamage(dt);
    this._respawnTick(dt);
    this._endCheck();
  }
  _rebuildGrid() {
    this.grid.clear();
    for (const a of this.actors) if (a.alive && (a.state === 'ground' || a.state === 'vehicle')) this._gadd(this.grid, a, 32);
  }

  _busUpdate(dt) {
    const b = this.bus;
    if (b.over) return;
    b.pos.x += b.dir.x * b.speed * dt; b.pos.z += b.dir.z * b.speed * dt; b.travelled += b.speed * dt;
    for (const a of this.actors) {
      if (a.state !== 'bus') continue;
      a.pos.x = b.pos.x; a.pos.y = b.pos.y; a.pos.z = b.pos.z;
      if (a.bot ? b.travelled >= a.bot.jumpAt : (a.cmd.jump || b.travelled > b.window)) this.jump(a);
      else if (b.travelled > b.window) this.jump(a);
    }
    if (b.travelled > b.window + 80) { b.over = true; this.phase = 'live'; this.ev('live'); }
    if (this.phase === 'bus' && b.travelled > 120) { this.phase = 'live'; this.ev('live'); }
  }

  // ------------------------------------------------------------------ actors
  _actorUpdate(a, dt) {
    a.fireCD = Math.max(0, a.fireCD - dt);
    a.slowT = Math.max(0, a.slowT - dt);
    if (a.bot && a.state !== 'bus') this._botBrain(a, dt);
    if (a.state === 'freefall') this._freefall(a, dt);
    else if (a.state === 'glide') this._glide(a, dt);
    else if (a.state === 'ground') this._ground(a, dt);
    else if (a.state === 'vehicle') this._inVehicle(a, dt);
    if (a.alive && a.state !== 'bus') {
      a.pos.x = clamp(a.pos.x, -1580, 1580); a.pos.z = clamp(a.pos.z, -1580, 1580);
      if (this.phase === 'live' && a.pos.y < -30) this.damageActor(a, 9999, null, false, 'drowned');
    }
  }

  _freefall(a, dt) {
    const c = a.cmd, b = a.bot;
    let wx = 0, wz = 0, dive = 0;
    if (b) { const g = b.landing; if (g) { wx = g.x - a.pos.x; wz = g.z - a.pos.z; const d = hyp(wx, wz) || 1; wx /= d; wz /= d; dive = d > 260 ? 1 : 0.2; } }
    else { const sy = Math.sin(a.yaw), cy = Math.cos(a.yaw); wx = c.mz * -sy + c.mx * cy; wz = c.mz * -cy + c.mx * -sy; dive = c.dive ? 1 : 0.5; }
    const maxH = 18 + dive * 18, maxV = -(34 + dive * 20);
    a.vel.x = lerp(a.vel.x, wx * maxH, Math.min(1, dt * 1.4));
    a.vel.z = lerp(a.vel.z, wz * maxH, Math.min(1, dt * 1.4));
    a.vel.y = Math.max(maxV, a.vel.y - 24 * dt);
    a.pos.x += a.vel.x * dt; a.pos.y += a.vel.y * dt; a.pos.z += a.vel.z * dt;
    const agl = a.pos.y - Math.max(0, this.groundY(a.pos.x, a.pos.z));
    if ((b && agl < b.openAlt) || (!b && (c.jump && a.glideReady || agl < 95))) { a.state = 'glide'; a.glider = true; a.glideReady = false; this.ev('glider', { a: a.id }); }
    if (!c.jump) a.glideReady = true;
    if (agl <= 0.4) this._land(a);
  }
  _glide(a, dt) {
    const c = a.cmd, b = a.bot;
    let wx = 0, wz = 0, sp = 15;
    if (b && b.landing) { wx = b.landing.x - a.pos.x; wz = b.landing.z - a.pos.z; const d = hyp(wx, wz) || 1; wx /= d; wz /= d; sp = d > 80 ? 20 : 8; }
    else { const sy = Math.sin(a.yaw), cy = Math.cos(a.yaw); wx = c.mz * -sy + c.mx * cy; wz = c.mz * -cy + c.mx * -sy; sp = 10 + Math.max(0, c.mz) * 12; if (!c.mx && !c.mz) { wx = -Math.sin(a.yaw); wz = -Math.cos(a.yaw); sp = 8; } }
    a.vel.x = lerp(a.vel.x, wx * sp, Math.min(1, dt * 1.6)); a.vel.z = lerp(a.vel.z, wz * sp, Math.min(1, dt * 1.6)); a.vel.y = lerp(a.vel.y, -5.4, Math.min(1, dt * 3));
    a.pos.x += a.vel.x * dt; a.pos.y += a.vel.y * dt; a.pos.z += a.vel.z * dt;
    const gy = Math.max(0.2, this.groundY(a.pos.x, a.pos.z));
    if (a.pos.y <= gy + 0.2) { a.pos.y = gy; this._land(a); }
  }
  _land(a) {
    a.state = 'ground'; a.glider = false; a.grounded = true; a.vel = { x: 0, y: 0, z: 0 }; a.pos.y = Math.max(0.2, this.groundY(a.pos.x, a.pos.z));
    this.ev('land', { a: a.id });
    if (a.bot) { a.bot.mode = 'loot'; a.bot.goal = null; }
  }

  // walking, jumping, swimming; collisions against walls/floors only for actors near the player
  _ground(a, dt) {
    const c = a.cmd, b = a.bot;
    let dx = 0, dz = 0;
    if (a.using && a.using.t > 0) { a.using.t -= dt; if (a.using.t <= 0) this._finishUse(a); }
    if (!b) { const sy = Math.sin(a.yaw), cy = Math.cos(a.yaw); dx = c.mx * cy + c.mz * -sy; dz = c.mx * -sy + c.mz * -cy; if (c.reload) this.reload(a); if (c.fire && !a.using) this.tryFire(a); if (c.slotDelta) { this.cycleSlot(a, c.slotDelta); c.slotDelta = 0; } if (c.slot != null) { a.cur = c.slot; c.slot = null; } if (c.use) { this.useHeal(a, c.use); c.use = null; } if (c.interact) { this.interact(a); c.interact = false; } }
    else { dx = c.mx; dz = c.mz; }
    this.autoPickup(a);
    if (a.reloadT > 0) { a.reloadT -= dt; if (a.reloadT <= 0) this._finishReload(a); }
    // ---- multiplayer movement: any real input = full run speed, sprint, dash (Q), slide (C), buffered/coyote jump, variable jump height
    const n = hyp(dx, dz);
    const moving = n > 0.12;
    const mvx = moving ? dx / n : 0, mvz = moving ? dz / n : 0;
    const inWater = this.island.inWater(a.pos.x, a.pos.z);
    a.slideCD = Math.max(0, (a.slideCD || 0) - dt); a.dashT = Math.max(0, (a.dashT || 0) - dt); a.dashCD = Math.max(0, (a.dashCD || 0) - dt);
    a.landImpact = Math.max(0, (a.landImpact || 0) - dt * 2.5);
    const firing = !!c.fire, wantSprint = !a.using && !inWater && !!c.sprint, sf = (a.bot ? 0.92 : 1) * (a.slowT > 0 ? 0.7 : 1);
    if (c.dash) { c.dash = false; if (!a.using && a.dashCD <= 0) { const fx = moving ? mvx : -Math.sin(a.yaw), fz = moving ? mvz : -Math.cos(a.yaw); a.dashT = 0.38; a.dashCD = 2.0; a.sliding = false; a.vel.x = fx * 19.5; a.vel.z = fz * 19.5; this.ev('dash', { a: a.id }); } }
    if (c.slide) {
      c.slide = false; const sp = hyp(a.vel.x, a.vel.z);
      if (!a.sliding && a.slideCD <= 0 && a.grounded && !a.using && (moving || sp > 1)) {
        let sx = sp > 2 ? a.vel.x / sp : mvx, sz = sp > 2 ? a.vel.z / sp : mvz;
        if (hyp(sx, sz) < 0.01) { sx = -Math.sin(a.yaw); sz = -Math.cos(a.yaw); }
        a.sliding = true; a.slideT = 1.24; a.slideCD = 1.12; a.slideDir = { x: sx, z: sz };
        a.slideSpeed = clamp(Math.max(wantSprint ? 17.0 : 15.3, sp * 1.18), 14.2, 18.2); a.vel.x = sx * a.slideSpeed; a.vel.z = sz * a.slideSpeed;
        this.ev('slide', { a: a.id });
      }
    }
    a.jumpBuf = c.jump && !a.jumpWas ? 0.17 : Math.max(0, (a.jumpBuf || 0) - dt); a.jumpWas = !!c.jump;
    a.coyote = a.grounded ? 0.15 : Math.max(0, (a.coyote || 0) - dt);
    if (a.jumpBuf > 0 && (a.grounded || a.coyote > 0) && !a.using) {
      const sj = a.sliding; a.sliding = false; a.grounded = false;
      a.vel.y = 8.45 + (wantSprint && moving ? 0.82 : 0) + (sj ? 0.58 : 0);
      if ((wantSprint || sj) && hyp(a.vel.x, a.vel.z) > 0.3) { const carry = sj ? 1.12 : 1.055; a.vel.x *= carry; a.vel.z *= carry; const cs = hyp(a.vel.x, a.vel.z); if (cs > 17.2) { a.vel.x *= 17.2 / cs; a.vel.z *= 17.2 / cs; } }
      a.jumpBuf = 0; a.coyote = 0; a.jumpHold = 0; a.landImpact = 0; this.ev('jumpUp', { a: a.id });
    }
    const flow = a.dashT > 0;
    a.sprint = !a.sliding && wantSprint && moving && !firing && !flow;
    const target = (flow ? 16.2 : wantSprint && !firing ? 13.8 : a.using ? 3.4 : 8.35) * (inWater ? 0.5 : 1) * sf;
    if (a.sliding) {
      a.slideT -= dt;
      if (moving) { const st = 1 - Math.exp(-2.15 * dt); a.slideDir.x += (mvx - a.slideDir.x) * st; a.slideDir.z += (mvz - a.slideDir.z) * st; const l = hyp(a.slideDir.x, a.slideDir.z) || 1; a.slideDir.x /= l; a.slideDir.z /= l; }
      a.slideSpeed = clamp(a.slideSpeed * Math.exp(-0.58 * dt), 5.2, 18.8);
      a.vel.x = a.slideDir.x * a.slideSpeed; a.vel.z = a.slideDir.z * a.slideSpeed;
      if (a.slideT <= 0 || !a.grounded) a.sliding = false;
    } else {
      const tx = mvx * target, tz = mvz * target;
      if (a.grounded) { const rev = moving && a.vel.x * mvx + a.vel.z * mvz < -0.4; const k = 1 - Math.exp(-(moving ? (rev ? 25 : 17.5) : 14.5) * dt); a.vel.x += (tx - a.vel.x) * k; a.vel.z += (tz - a.vel.z) * k; }
      else if (moving) { const k = 1 - Math.exp(-3.1 * dt); a.vel.x += (tx - a.vel.x) * k; a.vel.z += (tz - a.vel.z) * k; }
      else { a.vel.x *= Math.exp(-0.24 * dt); a.vel.z *= Math.exp(-0.24 * dt); }
    }
    a.jumpHold = (a.jumpHold || 0) + dt;
    a.vel.y -= (a.vel.y > 0 ? (c.jump && a.jumpHold < 0.22 ? 12.8 : 20.5) : 27.0) * dt;
    const nx = a.pos.x + a.vel.x * dt, nz = a.pos.z + a.vel.z * dt;
    a.pos.x = nx; a.pos.z = nz; a.pos.y += a.vel.y * dt;
    let ground = Math.max(this.groundY(a.pos.x, a.pos.z), 0.15);
    if (a.detail && !a.ghost) {
      const cols = this.island.queryColliders(a.pos.x, a.pos.z, 2.2);
      for (let it = 0; it < 2; it++) for (const col of cols) { if (col.kind === 'box' && !(col.y1 > a.pos.y + 0.55 && col.y0 < a.pos.y + 1.6)) continue; this._pushOut(a.pos, 0.38, col); }
      for (const col of cols) {
        if (col.kind !== 'box' || col.y1 > a.pos.y + 0.6) continue;
        const ddx = a.pos.x - col.x, ddz = a.pos.z - col.z, cs = Math.cos(col.rot), sn = Math.sin(col.rot);
        if (Math.abs(ddx * cs - ddz * sn) < col.hx && Math.abs(ddx * sn + ddz * cs) < col.hz) ground = Math.max(ground, col.y1);
      }
    } else if (a.ghost && a.ghostY != null) ground = Math.max(ground, a.ghostY);
    if (a.pos.y <= ground) { a.pos.y = lerp(a.pos.y, ground, Math.min(1, dt * 18)); if (a.vel.y < -2.8) { a.landImpact = clamp(Math.abs(a.vel.y) * 0.075, 0.18, 1); this.ev('landHard', { a: a.id, impact: a.landImpact }); } if (a.vel.y < 0) a.vel.y = 0; a.grounded = true; if (Math.abs(a.pos.y - ground) < 0.02) a.pos.y = ground; } else a.grounded = false;
  }
  _pushOut(pos, r, col) {
    if (col.kind === 'circle') { const dx = pos.x - col.x, dz = pos.z - col.z, d = hyp(dx, dz), rr = r + col.r; if (d < rr && d > 1e-4) { pos.x += (dx / d) * (rr - d); pos.z += (dz / d) * (rr - d); } return; }
    const dx = pos.x - col.x, dz = pos.z - col.z, c = Math.cos(col.rot), s = Math.sin(col.rot);
    const lx = dx * c - dz * s, lz = dx * s + dz * c, px = Math.abs(lx) - col.hx, pz = Math.abs(lz) - col.hz;
    if (px > r || pz > r || (px > 0 && pz > 0 && hyp(px, pz) > r)) return;
    const pX = r - px, pZ = r - pz;
    const nx = pX < pZ ? Math.sign(lx || 1) * pX : 0, nz = pX < pZ ? 0 : Math.sign(lz || 1) * pZ;
    pos.x += nx * c + nz * s; pos.z += -nx * s + nz * c;
  }

  // ------------------------------------------------------------------ weapons
  cycleSlot(a, d) { for (let i = 1; i <= 5; i++) { const s = (a.cur + d * i + 50) % 5; if (a.slots[s]) { a.cur = s; return; } } }
  curWeapon(a) { return a.slots[a.cur]; }
  reload(a) { const w = this.curWeapon(a); if (!w || a.reloadT > 0) return; const d = WEAPONS[w.type]; if (w.mag >= d.mag || a.ammo[d.ammo] <= 0) return; a.reloadT = d.reload; this.ev('reload', { a: a.id }); }
  _finishReload(a) { const w = this.curWeapon(a); if (!w) return; const d = WEAPONS[w.type]; const need = d.mag - w.mag; const take = Math.min(need, a.ammo[d.ammo]); w.mag += take; a.ammo[d.ammo] -= take; }
  tryFire(a) {
    const w = this.curWeapon(a);
    if (!w || a.fireCD > 0 || a.reloadT > 0) return false;
    const d = WEAPONS[w.type];
    if (w.mag <= 0) { this.reload(a); return false; }
    w.mag--; a.fireCD = d.rate;
    const ox = a.pos.x, oy = a.pos.y + EYE, oz = a.pos.z;
    const cp = Math.cos(a.pitch), dirx = -Math.sin(a.yaw) * cp, diry = Math.sin(a.pitch), dirz = -Math.cos(a.yaw) * cp;
    const moving = hyp(a.vel.x, a.vel.z) > 1 ? 1.3 : 1;
    const sp = (d.spread + (a.bot ? (1 - a.bot.skill) * 0.045 : 0)) * moving;
    this.ev('shot', { a: a.id, type: w.type, x: ox, y: oy, z: oz, dx: dirx, dy: diry, dz: dirz });
    for (let p = 0; p < d.pellets; p++) {
      let rx = dirx + (this.r() - 0.5) * 2 * sp, ry = diry + (this.r() - 0.5) * 2 * sp, rz = dirz + (this.r() - 0.5) * 2 * sp;
      const n = hyp(rx, ry, rz); rx /= n; ry /= n; rz /= n;
      if (d.projSpeed) this.projectiles.push({ x: ox, y: oy - 0.2, z: oz, vx: rx * d.projSpeed, vy: ry * d.projSpeed, vz: rz * d.projSpeed, owner: a, dmg: d.dmg * (1 + w.rarity * 0.1), splash: d.splash, ttl: d.range / d.projSpeed + 1, kind: 'rocket', gravity: 6 });
      else this._hitscan(a, ox, oy, oz, rx, ry, rz, d, w);
    }
    if (w.mag <= 0) this.reload(a);
    return true;
  }
  _targetsNear(x, z, rad, fn) {
    this._near(this.grid, x, z, rad, 32, fn);
  }
  _hitscan(a, ox, oy, oz, dx, dy, dz, d, w) {
    const maxT = d.range;
    let best = null, bt = maxT;
    const test = (obj, px, py, pz, r, h, type) => {
      const rx = px - ox, rz = pz - oz;
      const b = rx * dx + rz * dz, c = rx * rx + rz * rz - r * r, dd = dx * dx + dz * dz;
      if (dd < 1e-9) return;
      const disc = b * b - dd * c; if (disc < 0) return;
      const t = (b - Math.sqrt(disc)) / dd; if (t < 0.2 || t > bt) return;
      const y = oy + dy * t; if (y < py || y > py + h) return;
      best = { obj, type, t, head: y > py + h * 0.82 }; bt = t;
    };
    const rad = Math.min(maxT, 160);
    const cx = ox + dx * rad * 0.5, cz = oz + dz * rad * 0.5;
    this._targetsNear(cx, cz, rad * 0.55 + 4, (t) => { if (t !== a && t.alive && t.state === 'ground') test(t, t.pos.x, t.pos.y, t.pos.z, RAD, HGT, 'actor'); });
    for (const z of this.zombies) if (z.alive && Math.abs(z.pos.x - cx) < rad && Math.abs(z.pos.z - cz) < rad) test(z, z.pos.x, z.pos.y, z.pos.z, 0.5, 1.9, 'zombie');
    for (const p of this.plants) if (p.alive && Math.abs(p.pos.x - cx) < rad && Math.abs(p.pos.z - cz) < rad) test(p, p.pos.x, p.pos.y, p.pos.z, 0.8, 1.6, 'plant');
    for (const v of this.vehicles) if (v.alive && Math.abs(v.pos.x - cx) < rad && Math.abs(v.pos.z - cz) < rad) test(v, v.pos.x, v.pos.y - 0.6, v.pos.z, VEHICLES[v.type].radius, 1.6, 'vehicle');
    if (best) {
      // blocked by terrain or walls first?
      const step = 3;
      for (let t = 2; t < bt; t += step) {
        const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t;
        if (this.groundY(x, z) > y) { bt = t; best = null; break; }
        if (a.detail) { const cols = this.island.queryColliders(x, z, 1.2); let hit = false; for (const col of cols) { if (col.kind === 'box') { if (y < col.y0 || y > col.y1) continue; const ddx = x - col.x, ddz = z - col.z, cs = Math.cos(col.rot), sn = Math.sin(col.rot); if (Math.abs(ddx * cs - ddz * sn) < col.hx && Math.abs(ddx * sn + ddz * cs) < col.hz) { hit = true; break; } } else if (hyp(x - col.x, z - col.z) < col.r && y < 9) { hit = true; break; } } if (hit) { bt = t; best = null; break; } }
      }
    }
    this.ev('tracer', { x0: ox, y0: oy - 0.2, z0: oz, x1: ox + dx * bt, y1: oy + dy * bt, z1: oz + dz * bt, hit: !!best, a: a.id });
    if (!best) return;
    let dmg = d.dmg * (1 + w.rarity * 0.1) * (1 - Math.min(0.5, (best.t / d.range) * 0.45));
    if (best.head) dmg *= d.head;
    if (best.type === 'actor') this.damageActor(best.obj, dmg, a, best.head, w.type);
    else if (best.type === 'zombie') this.damageZombie(best.obj, dmg, a);
    else if (best.type === 'plant') this.damagePlant(best.obj, dmg, a);
    else this.damageVehicle(best.obj, dmg, a);
  }

  damageActor(t, amt, src, head = false, cause = '') {
    if (!t.alive || (this.phase === 'bus')) return;
    let rest = amt;
    if (t.shield > 0) { const s = Math.min(t.shield, rest); t.shield -= s; rest -= s; }
    t.hp -= rest;
    t.lastHitBy = src && src.id !== undefined ? src : null; t.lastHitT = this.time;
    if (t.using && src) { t.using = null; }
    if (src && src.damageDealt !== undefined) src.damageDealt += amt;
    this.ev('damage', { to: t.id, from: src?.id ?? -1, amount: amt, head, fx: src?.pos?.x, fz: src?.pos?.z, shieldLeft: t.shield });
    if (t.hp <= 0) this._die(t, src, cause);
  }
  damageZombie(z, amt, src) {
    z.hp -= amt; z.target = z.target || src;
    this.ev('zombieHit', { id: z.id, amount: amt, from: src?.id });
    if (z.hp <= 0) {
      z.alive = false; this.ev('zombieDown', { id: z.id, by: src?.id });
      const cz = ZOMBIES[z.type].coins; if (src?.coins !== undefined) { const q = Math.round(cz[0] + this.r() * (cz[1] - cz[0])); this.addItem('coin', 'coin', 0, q, z.pos.x, z.pos.y, z.pos.z); }
      if (this.r() < 0.35) this.addItem('ammo', this._pickType({ light: { w: 4 }, heavy: { w: 3 }, shells: { w: 2 } }), 0, 18, z.pos.x + 0.6, z.pos.y, z.pos.z);
      if (this.r() < 0.2) this.addItem('heal', 'bandage', 0, 1, z.pos.x - 0.6, z.pos.y, z.pos.z);
    }
  }
  damagePlant(p, amt, src) { p.hp -= amt; p.target = p.target || src; this.ev('plantHit', { id: p.id, amount: amt }); if (p.hp <= 0) { p.alive = false; this.ev('plantDown', { id: p.id, by: src?.id }); if (this.r() < 0.5) this.addItem('coin', 'coin', 0, Math.round(10 + this.r() * 20), p.pos.x, p.pos.y, p.pos.z); } }
  damageVehicle(v, amt, src) { v.hp -= amt; this.ev('vehicleHit', { id: v.id, amount: amt }); if (v.hp <= 0) this._explodeVehicle(v, src); }
  _explodeVehicle(v, src) {
    v.alive = false; this.ev('vehicleBoom', { id: v.id, x: v.pos.x, y: v.pos.y, z: v.pos.z });
    this._splash(v.pos.x, v.pos.y, v.pos.z, 6.5, 70, src);
    for (const occ of [v.driver, ...v.passengers]) if (occ) this._exitVehicle(occ, true);
  }
  _splash(x, y, z, r, dmg, src) {
    this.ev('boom', { x, y, z, r });
    for (const a of this.actors) if (a.alive && a.state === 'ground') { const d = hyp(a.pos.x - x, a.pos.z - z); if (d < r && Math.abs(a.pos.y - y) < r) this.damageActor(a, dmg * (1 - d / r * 0.7), src, false, 'explosion'); }
    for (const zb of this.zombies) if (zb.alive) { const d = hyp(zb.pos.x - x, zb.pos.z - z); if (d < r) this.damageZombie(zb, dmg * (1 - d / r * 0.7), src); }
    for (const p of this.plants) if (p.alive) { const d = hyp(p.pos.x - x, p.pos.z - z); if (d < r) this.damagePlant(p, dmg * (1 - d / r * 0.7), src); }
  }
  _projectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.vy -= (p.gravity || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.ttl -= dt;
      let boom = p.ttl <= 0 || p.y < this.groundY(p.x, p.z);
      if (!boom) this._targetsNear(p.x, p.z, 3, (t) => { if (t !== p.owner && t.alive && hyp(t.pos.x - p.x, t.pos.z - p.z) < 1.0 && p.y > t.pos.y - 0.2 && p.y < t.pos.y + 2) boom = true; });
      if (!boom && p.kind === 'rocket') for (const z of this.zombies) if (z.alive && hyp(z.pos.x - p.x, z.pos.z - p.z) < 1.0) { boom = true; break; }
      if (!boom && p.owner?.detail) for (const col of this.island.queryColliders(p.x, p.z, 1)) { if (col.kind === 'box' && p.y > col.y0 && p.y < col.y1) { const ddx = p.x - col.x, ddz = p.z - col.z, cs = Math.cos(col.rot), sn = Math.sin(col.rot); if (Math.abs(ddx * cs - ddz * sn) < col.hx && Math.abs(ddx * sn + ddz * cs) < col.hz) { boom = true; break; } } }
      if (boom) {
        if (p.kind === 'rocket') this._splash(p.x, p.y, p.z, p.splash, p.dmg, p.owner);
        else if (p.kind === 'spit') this._targetsNear(p.x, p.z, 3, (t) => { if (t.alive && hyp(t.pos.x - p.x, t.pos.z - p.z) < 1.6) { this.damageActor(t, p.dmg, null, false, 'plant'); t.slowT = 1.5; } });
        this.projectiles.splice(i, 1);
      } else if (this.time % 1 < dt && p.kind !== 'rocket') { /* spit keeps flying */ }
    }
  }

  // ------------------------------------------------------------------ death, loot drops, respawn economy
  _die(a, killer, cause) {
    a.alive = false; a.hp = 0; a.state = 'dead'; a.diedAt = this.time; a.deathPos = { ...a.pos }; a.deathCause = cause; a.killer = killer && killer.id !== undefined ? killer.id : null;
    if (a.state === 'vehicle' || a.vehicle) this._exitVehicle(a, true);
    a.vehicle = null;
    const k = killer && killer.kills !== undefined && killer !== a ? killer : null;
    if (k) { k.kills++; k.coins += MATCH.killCoins; this.ev('pickup', { a: k.id, what: `${MATCH.killCoins} coins (elimination)`, kind: 'coin' }); }
    a.placement = this.aliveCount + 1;
    // drop everything
    const x = a.pos.x, y = Math.max(this.groundY(a.pos.x, a.pos.z), a.pos.y > this.groundY(a.pos.x, a.pos.z) + 3 ? this.groundY(a.pos.x, a.pos.z) : a.pos.y), z = a.pos.z;
    a.slots.forEach((s, i) => { if (s) this.addItem('weapon', s.type, s.rarity, 1, x + Math.cos(i * 1.3) * 1.2, y, z + Math.sin(i * 1.3) * 1.2, s.mag); });
    for (const t in a.ammo) if (a.ammo[t] > 0) this.addItem('ammo', t, 0, a.ammo[t], x + (this.r() - 0.5) * 2, y, z + (this.r() - 0.5) * 2);
    for (const t in a.heals) if (a.heals[t] > 0) this.addItem('heal', t, 0, a.heals[t], x + (this.r() - 0.5) * 2, y, z + (this.r() - 0.5) * 2);
    for (let i = 0; i < a.beacons; i++) this.addItem('beacon', 'beacon', 3, 1, x + 0.5, y, z);
    if (a.coins > 0) { const drop = Math.floor(a.coins * 0.5); if (drop > 0) this.addItem('coin', 'coin', 0, drop, x, y, z); a.coins -= drop; }
    a.slots = [null, null, null, null, null]; a.ammo = { light: 0, heavy: 0, shells: 0, rockets: 0 }; a.heals = { bandage: 0, medkit: 0, miniShield: 0, bigShield: 0, slurp: 0 }; a.beacons = 0; a.using = null; a.reloadT = 0;
    this.ev('kill', { victim: a.id, killer: a.killer, cause, weapon: killer?.slots?.[killer.cur]?.type, placement: a.placement, victimIsPlayer: a.isPlayer });
    this._markRespawn(a);
  }
  nextPass() { for (let i = 0; i < MATCH.passTimes.length; i++) if (this.matchT < MATCH.passTimes[i] - 10 && i > this.passIndex) return { i, t: MATCH.passTimes[i] }; return null; }
  respawnOptions(a) {
    const np = this.nextPass();
    const cost = respawnCost(np ? np.t : this.matchT);
    const lv = a.lootValueAtDeath ?? 0;
    return { available: !!np, nextIn: np ? Math.max(0, np.t - this.matchT) : 0, cost, coins: a.coins, lootValue: lv, canPay: a.coins >= cost, canForfeit: lv >= cost, hasBeacon: !!a.beaconAtDeath, passIndex: np?.i ?? -1 };
  }
  _markRespawn(a) {
    a.lootValueAtDeath = 0; a.beaconAtDeath = false;
    for (const it of this.items.values()) if (hyp(it.x - a.pos.x, it.z - a.pos.z) < 3.5) { if (it.kind === 'weapon') a.lootValueAtDeath += WEAPONS[it.type].value * (1 + it.rarity * 0.3); else if (it.kind === 'heal') a.lootValueAtDeath += HEALS[it.type].value * it.qty; else if (it.kind === 'beacon') a.beaconAtDeath = true; }
    a.lootValueAtDeath = Math.round(a.lootValueAtDeath);
  }
  // method: 'coins' | 'loot' | 'beacon'
  requestRespawn(a, method = 'auto') {
    if (a.alive || a.out) return false;
    const o = this.respawnOptions(a);
    if (!o.available) return false;
    let m = method;
    if (m === 'auto') m = o.hasBeacon ? 'beacon' : o.canPay ? 'coins' : o.canForfeit ? 'loot' : null;
    if (m === 'beacon' && o.hasBeacon) {
      for (const it of [...this.items.values()]) if (it.kind === 'beacon' && hyp(it.x - a.pos.x, it.z - a.pos.z) < 3.5) { this.removeItem(it); break; }
    } else if (m === 'coins' && o.canPay) a.coins -= o.cost;
    else if (m === 'loot' && o.canForfeit) { for (const it of [...this.items.values()]) if (hyp(it.x - a.pos.x, it.z - a.pos.z) < 3.5 && it.kind !== 'coin') this.removeItem(it); }
    else return false;
    a.awaiting = true; a.awaitPass = o.passIndex; a.state = 'await'; a.respawns++;
    this.ev('respawnQueued', { a: a.id, pass: o.passIndex, method: m });
    return true;
  }
  _respawnTick(dt) {
    for (const a of this.actors) {
      if (a.alive || a.out || a.awaiting) continue;
      if (this.phase !== 'live' && this.phase !== 'bus') continue;
      if (this.time - a.diedAt < 1.2) continue;
      if (a.bot) { if (this.time - a.diedAt > 2 + this.r() * 4 && !a._tried) { a._tried = true; if (!this.requestRespawn(a, 'auto')) { if (!this.respawnOptions(a).available) this._eliminate(a); } } }
      else if (!this.respawnOptions(a).available) this._eliminate(a);
    }
    for (const a of this.actors) if (a._tried && !a.alive && !a.awaiting && !a.out && !this.respawnOptions(a).available) this._eliminate(a);
  }
  _eliminate(a) { if (a.out) return; a.out = true; a.state = 'out'; if (!a.placement) a.placement = this.aliveCount + 1; this.ev('eliminated', { a: a.id, placement: a.placement, isPlayer: a.isPlayer }); }
  _passUpdate(dt) {
    if (this.phase !== 'live' && this.phase !== 'bus') return;
    const next = MATCH.passTimes[this.passIndex + 1];
    if (!this.pass && next !== undefined && this.matchT >= next - 15) {
      this.passIndex++;
      const ang = this.r() * Math.PI * 2, d = { x: Math.cos(ang), z: Math.sin(ang) }, off = (this.r() - 0.5) * 700;
      const start = { x: -d.x * 2100 - d.z * off, y: 380, z: -d.z * 2100 + d.x * off };
      this.pass = { i: this.passIndex, pos: start, dir: d, speed: 85, travelled: 0, length: 4200, jumpers: [] };
      this.ev('passStart', { i: this.passIndex });
      for (const a of this.actors) if (a.awaiting && a.awaitPass === this.passIndex) { a.state = 'flight'; a.awaiting = false; a.pos = { ...start }; a.hp = MAX_HP * 0.67; a.shield = 0; a.alive = true; a.lives++; a._tried = false; this.giveWeapon(a, 'pistol', 0); a.ammo.light = 30; a.heals.bandage = 2; a.respawnJump = 700 + this.r() * 2300; if (a.bot) { this.bus = this.bus || { pos: start, dir: d, speed: 0, window: 0, travelled: 0, over: true }; this._planFlightLanding(a); } }
    }
    const p = this.pass;
    if (p) {
      p.pos.x += p.dir.x * p.speed * dt; p.pos.z += p.dir.z * p.speed * dt; p.travelled += p.speed * dt;
      for (const a of this.actors) if (a.state === 'flight') { a.pos.x = p.pos.x; a.pos.y = p.pos.y; a.pos.z = p.pos.z; if ((a.bot && p.travelled >= a.respawnJump) || (a.isPlayer && a.cmd.jump) || p.travelled > p.length - 200) this.jump(a, p); }
      if (p.travelled > p.length) { this.ev('passEnd', { i: p.i }); this.pass = null; }
    }
  }
  _planFlightLanding(a) {
    const cands = this.island.pois;
    const p = cands[Math.floor(this.r() * cands.length)];
    a.bot.landing = { x: p.x + (this.r() - 0.5) * 80, z: p.z + (this.r() - 0.5) * 80 };
    const tc = this.storm.center;
    if (this.inStorm(a.bot.landing)) a.bot.landing = { x: tc.x + (this.r() - 0.5) * 100, z: tc.z + (this.r() - 0.5) * 100 };
    a.respawnJump = clamp(((a.bot.landing.x - this.pass.pos.x) * this.pass.dir.x + (a.bot.landing.z - this.pass.pos.z) * this.pass.dir.z) - 450 - this.r() * 200, 100, this.pass.length - 400);
  }
  _stormDamage(dt) {
    for (const a of this.actors) if (a.alive && a.state !== 'bus' && a.state !== 'flight' && this.inStorm(a.pos)) { a._stormT = (a._stormT || 0) + dt; if (a._stormT >= 1) { a._stormT = 0; this.damageActor(a, this.storm.dps, null, false, 'storm'); } }
  }
  _endCheck() {
    if (this.phase !== 'live' || this.winner) return;
    const alive = this.actors.filter((a) => a.alive);
    const pending = this.actors.filter((a) => !a.alive && !a.out && (a.awaiting || this.respawnOptions(a).available));
    if (alive.length <= 1 && pending.length === 0 && this.matchT > 60) {
      this.winner = alive[0] || null; this.phase = 'ended';
      if (this.winner) this.winner.placement = 1;
      this.ev('ended', { winner: this.winner?.id ?? -1 });
    } else if (alive.length === 0) { this.phase = 'ended'; this.ev('ended', { winner: -1 }); }
  }

  // ------------------------------------------------------------------ healing items
  useHeal(a, type) {
    const h = HEALS[type];
    if (!h || a.heals[type] <= 0 || a.using || a.state !== 'ground') return false;
    if ((h.hp && a.hp >= h.cap) && (!h.shield || a.shield >= h.cap)) return false;
    if (h.shield && !h.hp && a.shield >= h.cap) return false;
    a.using = { type, t: h.time, dur: h.time }; this.ev('useStart', { a: a.id, type });
    return true;
  }
  _finishUse(a) {
    const u = a.using, h = HEALS[u.type]; a.using = null;
    if (a.heals[u.type] <= 0) return;
    a.heals[u.type]--;
    if (h.hp) a.hp = Math.min(MAX_HP, Math.max(a.hp, Math.min(h.cap, a.hp + h.hp)));
    if (h.shield) a.shield = Math.min(MAX_SHIELD, Math.max(a.shield, Math.min(h.cap, a.shield + h.shield)));
    this.ev('used', { a: a.id, type: u.type });
  }

  // ------------------------------------------------------------------ interact (player): loot point, item, vehicle
  interact(a) {
    if (a.state === 'vehicle') return this._exitVehicle(a, false);
    let bestV = null, bd = 4.5;
    for (const v of this.vehicles) if (v.alive) { const d = hyp(v.pos.x - a.pos.x, v.pos.z - a.pos.z); if (d < bd && (!v.driver || v.passengers.length < VEHICLES[v.type].seats - 1)) { bd = d; bestV = v; } }
    let bestP = null, pd = 3.2;
    for (const p of this.lootPts) if (!p.taken && Math.abs(p.y - a.pos.y) < 3) { const d = hyp(p.x - a.pos.x, p.z - a.pos.z); if (d < pd) { pd = d; bestP = p; } }
    if (bestP && pd <= bd) return this.openLootPoint(bestP, a);
    if (bestV) return this._enterVehicle(a, bestV);
    a.cmd.pickup = true; this.autoPickup(a, 3.2); a.cmd.pickup = false;
    return true;
  }

  // ------------------------------------------------------------------ vehicles
  _enterVehicle(a, v) {
    if (a.state !== 'ground') return false;
    if (!v.driver) { v.driver = a; a.seat = 0; } else { v.passengers.push(a); a.seat = v.passengers.length; }
    a.vehicle = v; a.state = 'vehicle'; a.ghost = false; this.ev('enterVehicle', { a: a.id, v: v.id }); return true;
  }
  _exitVehicle(a, hurt) {
    const v = a.vehicle; if (!v) return false;
    if (v.driver === a) v.driver = null; else v.passengers = v.passengers.filter((p) => p !== a);
    a.vehicle = null; if (a.alive) { a.state = 'ground'; a.pos = { x: v.pos.x + 2.4, y: this.groundY(v.pos.x + 2.4, v.pos.z), z: v.pos.z }; a.vel = { x: v.vel.x * 0.5, y: 2, z: v.vel.z * 0.5 }; if (hurt) this.damageActor(a, 18 + Math.hypot(v.vel.x, v.vel.z) * 0.8, null, false, 'crash'); }
    this.ev('exitVehicle', { a: a.id, v: v.id }); return true;
  }
  _inVehicle(a, dt) {
    const v = a.vehicle;
    if (!v || !v.alive) { a.state = 'ground'; a.vehicle = null; return; }
    a.pos.x = v.pos.x; a.pos.y = v.pos.y; a.pos.z = v.pos.z; a.vel = { x: v.vel.x, y: 0, z: v.vel.z };
    if (v.driver === a) { if (!a.bot) { v.input = { drive: a.cmd.drive, steer: a.cmd.steer, boost: a.cmd.boost }; } }
    if (!a.bot && a.cmd.interact) { a.cmd.interact = false; this._exitVehicle(a, false); }
    else if (!a.bot && a.seat > 0 && a.cmd.fire) this.tryFire(a);
  }
  _vehicleUpdate(v, dt) {
    const def = VEHICLES[v.type];
    const inp = v.driver ? v.input || { drive: 0, steer: 0, boost: false } : { drive: 0, steer: 0, boost: false };
    const max = def.max * (inp.boost && v.energy > 2 ? def.boost : 1);
    if (inp.boost && v.energy > 0) v.energy = Math.max(0, v.energy - 22 * dt); else v.energy = Math.min(100, v.energy + 9 * dt);
    v.speed += (inp.drive * max - v.speed) * Math.min(1, dt * (inp.drive ? def.accel / max * 2.2 : 0.7));
    v.yaw += -inp.steer * def.turn * dt * Math.min(1, Math.abs(v.speed) / 8 + 0.2) * (v.speed < 0 ? -1 : 1);
    const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
    v.vel.x = lerp(v.vel.x, fx * v.speed, Math.min(1, dt * 4)); v.vel.z = lerp(v.vel.z, fz * v.speed, Math.min(1, dt * 4));
    v.pos.x += v.vel.x * dt; v.pos.z += v.vel.z * dt;
    const gy = Math.max(this.groundY(v.pos.x, v.pos.z), 0.3) + (v.type === 'bike' ? 0.9 : 1.1);
    v.pos.y = lerp(v.pos.y, gy, Math.min(1, dt * 8));
    const pd = this.player.pos; const near = hyp(v.pos.x - pd.x, v.pos.z - pd.z) < 150;
    if (near && Math.hypot(v.vel.x, v.vel.z) > 1) {
      for (const col of this.island.queryColliders(v.pos.x, v.pos.z, def.radius + 1)) {
        if (col.kind === 'box' && !(col.y1 > v.pos.y - 0.4 && col.y0 < v.pos.y + 1.4)) continue;
        const before = { x: v.pos.x, z: v.pos.z }; this._pushOut(v.pos, def.radius, col);
        if (hyp(v.pos.x - before.x, v.pos.z - before.z) > 0.02 && this.time - v.lastHit > 0.4) { const sp = Math.abs(v.speed); v.lastHit = this.time; if (sp > 8) { this.damageVehicle(v, sp * 1.6, null); if (v.driver) this.damageActor(v.driver, sp * 0.35, null, false, 'crash'); } v.speed *= 0.4; }
      }
    }
    if (Math.abs(v.speed) > 9) {
      this._targetsNear(v.pos.x, v.pos.z, 3, (t) => { if (t.alive && t.state === 'ground' && t !== v.driver && hyp(t.pos.x - v.pos.x, t.pos.z - v.pos.z) < def.radius + 0.8 && this.time - (t._runOver || 0) > 0.6) { t._runOver = this.time; this.damageActor(t, Math.abs(v.speed) * 2.1, v.driver, false, 'vehicle'); } });
      for (const z of this.zombies) if (z.alive && hyp(z.pos.x - v.pos.x, z.pos.z - v.pos.z) < def.radius + 0.8) this.damageZombie(z, Math.abs(v.speed) * 4, v.driver);
    }
    if (v.pos.y < 0.4 && this.groundY(v.pos.x, v.pos.z) < 0) v.speed *= 0.98;
  }

  // ------------------------------------------------------------------ zombies + plants
  _zombieUpdate(z, dt) {
    const def = ZOMBIES[z.type];
    z.cd = Math.max(0, z.cd - dt);
    const pp = this.player.pos;
    const far = hyp(z.pos.x - pp.x, z.pos.z - pp.z) > 260;
    // acquire
    if (z.state === 'idle' || z.state === 'wander') {
      let best = null, bd = def.aggro;
      this._targetsNear(z.pos.x, z.pos.z, def.aggro, (t) => { if (t.alive) { const d = hyp(t.pos.x - z.pos.x, t.pos.z - z.pos.z); if (d < bd * (t.sprint ? 1 : 0.8)) { bd = d; best = t; } } });
      if (best) { z.target = best; z.state = 'chase'; this.ev('zombieAlert', { id: z.id }); }
      else { z.wander -= dt; if (z.wander <= 0) { z.wander = 2 + this.r() * 5; z.yaw += (this.r() - 0.5) * 3; z.state = this.r() < 0.5 ? 'wander' : 'idle'; } if (z.state === 'wander' && !far) { z.pos.x += -Math.sin(z.yaw) * 0.8 * dt; z.pos.z += -Math.cos(z.yaw) * 0.8 * dt; } }
    }
    if (z.state === 'chase') {
      const t = z.target;
      if (!t || !t.alive || t.state === 'vehicle' || hyp(t.pos.x - z.pos.x, t.pos.z - z.pos.z) > def.aggro * 2.4 || hyp(z.pos.x - z.home.x, z.pos.z - z.home.z) > z.home.r) { z.state = 'return'; z.target = null; }
      else {
        const dx = t.pos.x - z.pos.x, dz = t.pos.z - z.pos.z, d = hyp(dx, dz) || 1;
        z.yaw = Math.atan2(-dx, -dz);
        if (d > 1.7) { const sp = def.speed * (this.island.inWater(z.pos.x, z.pos.z) ? 0.5 : 1); z.pos.x += (dx / d) * sp * dt; z.pos.z += (dz / d) * sp * dt; }
        else if (z.cd <= 0) { z.cd = def.rate; this.damageActor(t, def.dmg, null, false, 'zombie'); this.ev('zombieBite', { id: z.id, to: t.id }); }
      }
    }
    if (z.state === 'return') {
      const dx = z.home.x - z.pos.x, dz = z.home.z - z.pos.z, d = hyp(dx, dz) || 1;
      if (d < 18) z.state = 'idle'; else { z.pos.x += (dx / d) * def.speed * 0.8 * dt; z.pos.z += (dz / d) * def.speed * 0.8 * dt; z.yaw = Math.atan2(-dx, -dz); }
    }
    z.pos.y = Math.max(this.groundY(z.pos.x, z.pos.z), 0.1);
  }
  _plantUpdate(p, dt) {
    const def = PLANTS[p.type];
    p.cd = Math.max(0, p.cd - dt);
    if (p.cd > 0) return;
    let best = null, bd = def.range + 0.5;
    this._targetsNear(p.pos.x, p.pos.z, def.range, (t) => { if (t.alive) { const d = hyp(t.pos.x - p.pos.x, t.pos.z - p.pos.z); if (d < bd) { bd = d; best = t; } } });
    if (!best) return;
    p.yaw = Math.atan2(-(best.pos.x - p.pos.x), -(best.pos.z - p.pos.z)); p.cd = def.rate; p.target = best;
    if (p.type === 'snapper') { this.damageActor(best, def.dmg, null, false, 'plant'); this.ev('plantAttack', { id: p.id, to: best.id }); }
    else { const dx = best.pos.x - p.pos.x, dz = best.pos.z - p.pos.z, d = hyp(dx, dz) || 1; this.projectiles.push({ x: p.pos.x, y: p.pos.y + 1.4, z: p.pos.z, vx: (dx / d) * def.projSpeed, vy: 3, vz: (dz / d) * def.projSpeed, owner: null, dmg: def.dmg, ttl: d / def.projSpeed + 0.6, kind: 'spit', gravity: 9 }); this.ev('plantSpit', { id: p.id }); }
  }
}
