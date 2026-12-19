// BRView — everything you see: renderer + the game's QualityManager (same graphics tiers as multiplayer), the island,
// operator characters (pooled), zombies, plant zombies, hover vehicles, loot, tracers, explosions, storm wall,
// third-person camera, freefall breeze effects and procedural audio.

import * as THREE from 'three';
import { QualityManager } from '../../graphics/quality.js';
import { MeshBuilder } from '../../maps/splatIsland/meshBuilder.js';
import { geometryFromBuilder } from '../../maps/splatIsland/mesh.js';
import { createOperatorGroup } from '../../operators/index.js';
import { loadOperatorAssets } from '../../operators/assets.js';
import { RARITY_COLOR, WEAPONS } from './data.js';

const TEAMS = {
  1: { ink: 0x20d8e9, deep: 0x0b7f93, light: 0x9af3fb, dark: 0x063a44 },
  2: { ink: 0xff7652, deep: 0xb83d1e, light: 0xffc0a8, dark: 0x4a1608 }
};
const hyp = Math.hypot;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const FACING = typeof window !== 'undefined' && window.BR_FACE !== undefined ? window.BR_FACE : 0;

// ------------------------------------------------------------------ procedural meshes
function build(fn) { const solid = new MeshBuilder(), glow = new MeshBuilder(), glass = new MeshBuilder(); fn(solid, glow, glass); return { solid: solid.vertexCount ? geometryFromBuilder(solid) : null, glow: glow.vertexCount ? geometryFromBuilder(glow) : null, glass: glass.vertexCount ? geometryFromBuilder(glass) : null }; }
function zombieGeo(type) {
  const skin = type === 'runner' ? 0xb7c987 : type === 'brute' ? 0x6f8f5a : 0x86a86f, cloth = type === 'brute' ? 0x4a3a52 : 0x3b4a5c;
  return build((s, g) => {
    s.box(-0.18, 0, 0, 0.26, 0.85, 0.3, 0, cloth); s.box(0.18, 0, 0, 0.26, 0.85, 0.3, 0, cloth);
    s.box(0, 0.8, 0, 0.72, 0.8, 0.42, 0, type === 'brute' ? 0x6a3f3f : 0x5a6b4d);
    s.box(-0.5, 1.15, 0.38, 0.22, 0.22, 0.8, 0, skin); s.box(0.5, 1.15, 0.38, 0.22, 0.22, 0.8, 0, skin);
    s.blob(0, 1.9, 0.04, 0.3, 0.32, 0.3, skin, () => 0.5, 0.1, 0);
    g.box(-0.1, 1.9, 0.28, 0.1, 0.06, 0.04, 0, 0xff3a3a); g.box(0.1, 1.9, 0.28, 0.1, 0.06, 0.04, 0, 0xff3a3a);
  });
}
function plantGeo(type) {
  return build((s, g) => {
    s.cyl(0, 0, 0, 0.35, type === 'spitter' ? 1.7 : 1.1, 0x3f8f45, 8, 0.22);
    for (let k = 0; k < 4; k++) { const a = k * 1.57; s.box(Math.cos(a) * 0.7, 0.1, Math.sin(a) * 0.7, 1.0, 0.1, 0.35, -a, 0x2c6b36); }
    if (type === 'snapper') { s.blob(0, 1.25, 0, 0.85, 0.7, 0.85, 0x7b3fa0, () => 0.5, 0.12, 1); for (let k = -2; k <= 2; k++) { s.cone(k * 0.28, 1.55, 0.66, 0.1, 0.4, 0xf2f2e8, 5); } g.box(0, 1.25, 0.7, 0.9, 0.16, 0.1, 0, 0xff3fa4); }
    else { s.blob(0, 2.05, 0, 0.65, 0.6, 0.65, 0xa03f6e, () => 0.5, 0.12, 1); g.box(0, 2.0, 0.6, 0.4, 0.3, 0.2, 0, 0xffb42e); }
  });
}
function vehicleGeo(type) {
  return build((s, g, gl) => {
    if (type === 'bike') {
      s.box(0, 0.2, 0, 0.7, 0.45, 2.5, 0, 0xe9eef4); s.pyramid(0, 0.2, -1.55, 0.6, 0.8, 0.4, 0, 0xe9eef4, 0); s.box(0, 0.65, 0.2, 0.55, 0.25, 0.9, 0, 0x2b3340);
      s.box(0, 0.55, 1.2, 1.5, 0.12, 0.5, 0, 0x2b3340); s.box(0, 0.62, 1.2, 0.2, 0.7, 0.3, 0, 0xff7652);
      for (const x of [-0.55, 0.55]) { s.box(x, 0.1, 0.6, 0.22, 0.28, 1.2, 0, 0x4a525e); g.box(x, 0.0, 1.25, 0.22, 0.1, 0.14, 0, 0x20d8e9); }
      gl.box(0, 0.7, -0.5, 0.4, 0.3, 0.5, 0, 0x9ad9ee); g.box(0, 0.06, 0, 0.5, 0.05, 2.2, 0, 0x20d8e9); g.box(0, 0.4, -1.28, 0.4, 0.06, 0.05, 0, 0xfff1c0);
    } else {
      s.box(0, 0.3, 0, 1.9, 0.55, 3.6, 0, 0xdfe6ee); s.box(0, 0.85, 0.2, 1.5, 0.5, 1.9, 0, 0x2b3340); s.box(0, 0.05, 0, 2.3, 0.18, 3.2, 0, 0x4a525e);
      s.pyramid(0, 0.3, -2.2, 1.6, 1.2, 0.35, 0, 0xdfe6ee, 0);
      for (const [x, z] of [[-1.15, -1.1], [1.15, -1.1], [-1.15, 1.2], [1.15, 1.2]]) { s.cyl(x, 0.02, z, 0.42, 0.34, 0x2b3340, 10); g.cyl(x, -0.02, z, 0.36, 0.05, 0x20d8e9, 10); }
      s.box(-0.8, 1.1, 1.0, 0.1, 0.5, 0.1, 0, 0xff7652); s.box(0.8, 1.1, 1.0, 0.1, 0.5, 0.1, 0, 0xff7652); s.box(0, 1.55, 1.0, 1.7, 0.1, 0.1, 0, 0xff7652);
      gl.box(0, 0.9, -0.55, 1.35, 0.42, 0.9, 0, 0x9ad9ee); g.box(-0.6, 0.55, -2.15, 0.35, 0.12, 0.05, 0, 0xfff1c0); g.box(0.6, 0.55, -2.15, 0.35, 0.12, 0.05, 0, 0xfff1c0); g.box(0, 1.6, 0.5, 1.2, 0.05, 0.12, 0, 0xff3fa4);
    }
  });
}

class SFX {
  constructor() { this.ctx = null; }
  start() {
    if (this.ctx) return;
    try {
      const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C();
      const len = this.ctx.sampleRate * 2, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;
      this.windSrc = this.ctx.createBufferSource(); this.windSrc.buffer = buf; this.windSrc.loop = true;
      this.windF = this.ctx.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.frequency.value = 600; this.windF.Q.value = 0.7;
      this.windG = this.ctx.createGain(); this.windG.gain.value = 0;
      this.windSrc.connect(this.windF); this.windF.connect(this.windG); this.windG.connect(this.ctx.destination); this.windSrc.start();
    } catch (e) { this.ctx = null; }
  }
  wind(i) { if (!this.ctx) return; const t = this.ctx.currentTime; this.windG.gain.setTargetAtTime(i * 0.34, t, 0.12); this.windF.frequency.setTargetAtTime(500 + i * 2400, t, 0.12); }
  burst(freq, dur, vol, q = 1) {
    if (!this.ctx || vol < 0.01) return;
    const s = this.ctx.createBufferSource(); s.buffer = this.noise; const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain(); const t = this.ctx.currentTime; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.ctx.destination); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  shot(type, dist) { const v = 0.35 / (1 + dist / 18); const f = { pistol: 1500, smg: 1800, rifle: 1100, shotgun: 500, sniper: 700, launcher: 300 }[type] || 1200; this.burst(f, type === 'launcher' ? 0.28 : 0.09, v, 0.8); }
  ping(freq, dur = 0.12) { if (!this.ctx) return; const o = this.ctx.createOscillator(), g = this.ctx.createGain(), t = this.ctx.currentTime; o.frequency.value = freq; g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + dur); }
}

export class BRView {
  constructor({ container, sim, island, sunDirection }) {
    this.sim = sim; this.island = island; this.container = container;
    this.canvas = document.createElement('canvas'); this.canvas.className = 'br-canvas'; container.appendChild(this.canvas);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.AgXToneMapping; this.renderer.toneMappingExposure = 1.12; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0xbfdcf0); this.scene.fog = new THREE.Fog(0xc4dcec, 900, 3700);
    this.camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.15, 9500);
    this.scene.add(new THREE.HemisphereLight(0xdff0ff, 0x6a7a5a, 1.0));
    this.sunDir = sunDirection.clone();
    this.sun = new THREE.DirectionalLight(0xfff2d8, 2.6);
    const sc = this.sun.shadow.camera; sc.left = -170; sc.right = 170; sc.top = 170; sc.bottom = -170; sc.near = 10; sc.far = 1400;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.4;
    this.scene.add(this.sun, this.sun.target);
    this.isTouch = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches);
    this.quality = new QualityManager({ renderer: this.renderer, scene: this.scene, camera: this.camera, sun: this.sun, isTouch: this.isTouch, onFx: () => {} });
    this.scene.add(island.group); island.configureCamera(this.camera);
    this.sfx = new SFX();
    this.look = { yaw: 0, pitch: -0.25 };
    this.t = 0; this.shake = 0; this.facing = FACING;
    this._initEntities();
    window.addEventListener('resize', this._resize = () => { this.camera.aspect = window.innerWidth / window.innerHeight; this.camera.updateProjectionMatrix(); this.quality.resize(window.innerWidth, window.innerHeight); });
  }

  async loadCharacters() { try { await loadOperatorAssets(); } catch (e) { console.warn('[BR] operator assets', e); } }

  _initEntities() {
    this.mats = { solid: new THREE.MeshLambertMaterial({ vertexColors: true }), glow: new THREE.MeshBasicMaterial({ vertexColors: true }), glass: new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.45, roughness: 0.1 }) };
    const mk = (geo, name) => { const g = new THREE.Group(); g.name = name; if (geo.solid) g.add(new THREE.Mesh(geo.solid, this.mats.solid)); if (geo.glow) g.add(new THREE.Mesh(geo.glow, this.mats.glow)); if (geo.glass) g.add(new THREE.Mesh(geo.glass, this.mats.glass)); return g; };
    this.geo = { walker: zombieGeo('walker'), runner: zombieGeo('runner'), brute: zombieGeo('brute'), snapper: plantGeo('snapper'), spitter: plantGeo('spitter'), bike: vehicleGeo('bike'), buggy: vehicleGeo('buggy') };
    this.zombieViews = new Map(); this.plantViews = new Map(); this.vehicleViews = new Map();
    this.entities = new THREE.Group(); this.scene.add(this.entities);
    for (const z of this.sim.zombies) { const g = mk(this.geo[z.type], 'zombie'); if (z.type === 'brute') g.scale.setScalar(1.5); this.entities.add(g); this.zombieViews.set(z.id, g); }
    for (const p of this.sim.plants) { const g = mk(this.geo[p.type], 'plant'); this.entities.add(g); this.plantViews.set(p.id, g); }
    for (const v of this.sim.vehicles) { const g = mk(this.geo[v.type], 'vehicle'); const holder = new THREE.Group(); holder.add(g); this.entities.add(holder); this.vehicleViews.set(v.id, holder); }
    // characters: pooled operator rigs near the camera, instanced markers further out
    this.rigs = []; this.rigOf = new Map(); this.maxRigs = this.isTouch ? 10 : 16;
    this.markers = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.4, 1.0, 2, 6), new THREE.MeshLambertMaterial({ color: 0xffffff }), 100);
    this.markers.frustumCulled = false; this.markers.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(300).fill(1), 3); this.scene.add(this.markers);
    // loot items
    this.itemGeo = { weapon: new THREE.BoxGeometry(0.9, 0.22, 0.35), ammo: new THREE.BoxGeometry(0.4, 0.28, 0.3), heal: new THREE.BoxGeometry(0.34, 0.34, 0.34), coin: new THREE.CylinderGeometry(0.2, 0.2, 0.06, 12), beacon: new THREE.OctahedronGeometry(0.34) };
    this.itemMats = {};
    this.itemPool = []; this.itemShown = new Map(); this.itemGroup = new THREE.Group(); this.scene.add(this.itemGroup);
    // tracers (one draw call), projectiles, explosions
    this.tracerMax = 64; this.tracerGeo = new THREE.BufferGeometry(); this.tracerPos = new Float32Array(this.tracerMax * 6); this.tracerGeo.setAttribute('position', new THREE.BufferAttribute(this.tracerPos, 3)); this.tracerGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.tracers = []; this.tracerLines = new THREE.LineSegments(this.tracerGeo, new THREE.LineBasicMaterial({ color: 0xfff1c0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); this.tracerLines.frustumCulled = false; this.scene.add(this.tracerLines);
    this.projMeshes = []; this.booms = [];
    const pg = new THREE.SphereGeometry(0.25, 8, 6);
    for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: 0xff8c42 })); m.visible = false; this.scene.add(m); this.projMeshes.push(m); }
    const bg = new THREE.SphereGeometry(1, 14, 10);
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffa23a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; m.userData.t = 9; this.scene.add(m); this.booms.push(m); }
    // storm wall
    const sg = new THREE.CylinderGeometry(1, 1, 1000, 96, 1, true);
    this.stormMat = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 } }, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'uniform float uTime; varying vec3 vP; void main(){ float s = 0.5 + 0.5*sin(vP.y*0.045 + uTime*1.4 + atan(vP.z, vP.x)*14.0); float f = smoothstep(500.0, -400.0, abs(vP.y)); gl_FragColor = vec4(vec3(0.62,0.22,0.95) * (0.55 + 0.45*s), (0.16 + 0.22*s) * f); }' });
    this.stormWall = new THREE.Mesh(sg, this.stormMat); this.stormWall.frustumCulled = false; this.stormWall.position.y = 250; this.scene.add(this.stormWall);
    // freefall breeze: world-space streaks + 2D speed lines
    this.wind = { n: 110, pos: new Float32Array(110 * 6), life: new Float32Array(110), int: 0 };
    this.windGeo = new THREE.BufferGeometry(); this.windGeo.setAttribute('position', new THREE.BufferAttribute(this.wind.pos, 3)); this.windGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.windLines = new THREE.LineSegments(this.windGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); this.windLines.frustumCulled = false; this.windLines.visible = false; this.scene.add(this.windLines);
    this.windCanvas = document.createElement('canvas'); this.windCanvas.className = 'br-wind'; this.windCanvas.width = 480; this.windCanvas.height = 270; this.container.appendChild(this.windCanvas); this.windCtx = this.windCanvas.getContext('2d');
    this.windSeeds = Array.from({ length: 70 }, () => ({ a: Math.random() * 6.283, r: 0.28 + Math.random() * 0.6, l: 0.1 + Math.random() * 0.25, p: Math.random() }));
  }
  async loadAircraft() {
    const [{ TransportAircraft }, { QUALITY }] = await Promise.all([import('../deploy/aircraft.js'), import('../deploy/constants.js')]);
    this.aircraft = new TransportAircraft({ qualityCfg: { ...QUALITY.low } });
    this.aircraft.setGear(0); this.aircraft.setRamp(1); this.aircraft.setRearDoor(1); this.aircraft.setInteriorLights(1); this.aircraft.setThrottle(0.6);
    this.aircraft.group.visible = false; this.scene.add(this.aircraft.group, this.aircraft.smoke.points);
  }

  // ------------------------------------------------------------------ characters
  _makeRig(a) {
    const group = createOperatorGroup({ team: a.team, variation: a.variation, isPlayer: a.isPlayer, palette: TEAMS[a.team] });
    const rig = { group, actorLike: { player: a.isPlayer, position: group.position, aimElevation: 0, grounded: true, landImpact: 0, recoil: 0, sliding: false, group, hitTimer: 0 }, id: -1 };
    this.scene.add(group);
    return rig;
  }
  _assignRigs(cam) {
    const sim = this.sim;
    const cand = [];
    for (const a of sim.actors) {
      if (!a.alive || a.state === 'bus' || a.state === 'flight' || a.state === 'await' || a.state === 'out') continue;
      const d = hyp(a.pos.x - cam.x, a.pos.z - cam.z);
      if (a.isPlayer || d < 150) cand.push([a.isPlayer ? -1 : d, a]);
    }
    cand.sort((x, y) => x[0] - y[0]);
    const want = new Set(cand.slice(0, this.maxRigs).map((c) => c[1].id));
    for (const [id, rig] of [...this.rigOf]) if (!want.has(id)) { rig.group.visible = false; rig.id = -1; this.rigOf.delete(id); }
    for (const c of cand.slice(0, this.maxRigs)) {
      const a = c[1];
      if (this.rigOf.has(a.id)) continue;
      let rig = this.rigs.find((r) => r.id === -1);
      try { if (!rig && this.rigs.length < this.maxRigs) { rig = this._makeRig(a); this.rigs.push(rig); } } catch (e) { rig = null; }
      if (!rig) continue;
      rig.id = a.id; rig.group.visible = true; this.rigOf.set(a.id, rig);
      try { rig.group.userData.character?.setTeam?.(a.team); } catch (e) { /* palette stays */ }
    }
  }
  _updateActors(dt, cam) {
    this._assignRigs(cam);
    const sim = this.sim;
    for (const [id, rig] of this.rigOf) {
      const a = sim.actors[id];
      const g = rig.group;
      const inVeh = a.state === 'vehicle';
      g.position.set(a.pos.x, a.pos.y - (a.state === 'freefall' || a.state === 'glide' ? 1 : 0) + (inVeh ? 0.2 : 0), a.pos.z);
      const face = inVeh && a.vehicle ? a.vehicle.yaw : a.yaw;
      g.rotation.y = face + this.facing;
      rig.actorLike.grounded = a.state === 'ground' ? a.grounded : false;
      rig.actorLike.sliding = !!a.sliding; rig.actorLike.landImpact = a.landImpact || 0; rig.actorLike.aimElevation = a.pitch; rig.actorLike.recoil = Math.max(0, a.fireCD - 0.02) * 0.3;
      const c = g.userData.character;
      if (c && c.animator) {
        try { const shot = a.fireCD > 0.05 ? 0.3 : 0; c.animator.update(dt, rig.actorLike, c.weapon, { weaponBlend: c.weaponBlend ?? 1, shotTimer: shot, shooting: shot > 0 ? 1 : 0, isPlayer: a.isPlayer, drink: a.using ? 1 : 0 }, hyp(a.pos.x - cam.x, a.pos.z - cam.z) < 38 ? 1 : 0); } catch (e) { /* animation optional */ }
      }
      if (a.isPlayer && (a.state === 'freefall' || a.state === 'glide')) g.rotation.x = a.state === 'freefall' ? 1.2 : 0;
      else g.rotation.x = 0;
    }
    // far markers
    let n = 0;
    const m = new THREE.Matrix4(), col = new THREE.Color();
    for (const a of sim.actors) {
      if (!a.alive || a.state !== 'ground' || this.rigOf.has(a.id)) continue;
      const d = hyp(a.pos.x - cam.x, a.pos.z - cam.z);
      if (d < 120 || d > 420 || n >= 100) continue;
      m.makeTranslation(a.pos.x, a.pos.y + 0.9, a.pos.z); this.markers.setMatrixAt(n, m);
      col.set(a.team === 1 ? 0x20d8e9 : 0xff7652); this.markers.setColorAt(n, col); n++;
    }
    this.markers.count = n; this.markers.instanceMatrix.needsUpdate = true; if (this.markers.instanceColor) this.markers.instanceColor.needsUpdate = true;
    // gliders over airborne players near the camera
    this._gliders(dt, cam);
  }
  async _ensureGlider() { if (this._gliderMod) return; const mod = await import('../deploy/glider.js'); this._gliderMod = mod; }
  _gliders(dt, cam) {
    if (!this._gliderMod) { this._ensureGlider(); return; }
    this.gliders = this.gliders || new Map();
    const { UmbrellaGlider, GLIDER_PRESETS } = this._gliderMod;
    const keep = new Set();
    for (const a of this.sim.actors) {
      if (!a.alive || a.state !== 'glide' && !(a.state === 'freefall' && false)) continue;
      if (hyp(a.pos.x - cam.x, a.pos.z - cam.z) > 500) continue;
      keep.add(a.id);
      let g = this.gliders.get(a.id);
      if (!g) { g = new UmbrellaGlider({ colors: GLIDER_PRESETS[['tint3d', 'coral', 'magenta', 'lime'][a.id % 4]], scale: 1.3 }); g.open(1.1); this.scene.add(g.group); this.gliders.set(a.id, g); }
      g.group.position.set(a.pos.x, a.pos.y + 1.2, a.pos.z); g.group.rotation.y = a.yaw;
      g.setWind(new THREE.Vector3(a.vel.x * 0.3, 0, a.vel.z * 0.3)); g.update(dt, this.t);
    }
    for (const [id, g] of [...this.gliders]) if (!keep.has(id)) { this.scene.remove(g.group); g.dispose(); this.gliders.delete(id); }
  }

  // ------------------------------------------------------------------ enemies, vehicles, loot
  _updateWorld(dt, cam) {
    const sim = this.sim;
    for (const z of sim.zombies) {
      const g = this.zombieViews.get(z.id); const d = hyp(z.pos.x - cam.x, z.pos.z - cam.z);
      g.visible = z.alive && d < 380; if (!g.visible) continue;
      const lurch = Math.sin(this.t * (z.state === 'chase' ? 9 : 3) + z.id) * (z.state === 'chase' ? 0.08 : 0.04);
      g.position.set(z.pos.x, z.pos.y, z.pos.z); g.rotation.set(lurch, z.yaw + Math.PI, z.state === 'chase' ? lurch * 0.6 : 0);
    }
    for (const p of sim.plants) {
      const g = this.plantViews.get(p.id); g.visible = p.alive && hyp(p.pos.x - cam.x, p.pos.z - cam.z) < 380; if (!g.visible) continue;
      g.position.set(p.pos.x, p.pos.y, p.pos.z); g.rotation.y = p.yaw + Math.PI; const s = 1 + Math.sin(this.t * 3 + p.id) * 0.04 + (p.cd > 0.3 ? 0.08 : 0); g.scale.set(1, s, 1);
    }
    for (const v of sim.vehicles) {
      const g = this.vehicleViews.get(v.id); g.visible = v.alive && hyp(v.pos.x - cam.x, v.pos.z - cam.z) < 450; if (!g.visible) continue;
      const bob = Math.sin(this.t * 4 + v.id) * 0.06;
      g.position.set(v.pos.x, v.pos.y + bob - 0.3, v.pos.z); g.rotation.set(0, v.yaw, -v.speed * 0.004 * (v.input?.steer || 0) * 10);
    }
    // ground items (pooled meshes, only those near the camera)
    const want = new Map(); let shown = 0;
    sim._near(sim.itemCells, cam.x, cam.z, 55, 24, (it) => { if (shown < 90 && hyp(it.x - cam.x, it.z - cam.z) < 55) { want.set(it.id, it); shown++; } });
    for (const [id, m] of this.itemShown) if (!want.has(id)) { m.visible = false; this.itemPool.push(m); this.itemShown.delete(id); }
    for (const [id, it] of want) {
      let m = this.itemShown.get(id);
      if (!m) {
        m = this.itemPool.pop();
        if (!m) { m = new THREE.Mesh(this.itemGeo.weapon, null); this.itemGroup.add(m); }
        const key = it.kind + (it.kind === 'weapon' ? it.rarity : it.kind === 'heal' ? it.type : '');
        if (!this.itemMats[key]) { const rc = it.kind === 'weapon' ? RARITY_COLOR[it.rarity] : it.kind === 'coin' ? '#ffd23a' : it.kind === 'beacon' ? '#b45cff' : it.kind === 'heal' ? (it.type.includes('hield') ? '#4aa8ff' : it.type === 'slurp' ? '#ff3fa4' : '#ff5a5a') : '#2ee6c8'; this.itemMats[key] = new THREE.MeshBasicMaterial({ color: new THREE.Color(rc) }); }
        m.geometry = this.itemGeo[it.kind] || this.itemGeo.ammo; m.material = this.itemMats[key]; m.visible = true; this.itemShown.set(id, m);
      }
      m.position.set(it.x, it.y + 0.35 + Math.sin(this.t * 2.2 + id) * 0.08, it.z); m.rotation.y = this.t * 1.4 + id;
    }
    // projectiles
    for (let i = 0; i < this.projMeshes.length; i++) { const m = this.projMeshes[i], p = sim.projectiles[i]; if (p) { m.visible = true; m.position.set(p.x, p.y, p.z); m.material.color.set(p.kind === 'spit' ? 0x9cff4f : 0xff8c42); } else m.visible = false; }
    for (const b of this.booms) if (b.userData.t < 0.6) { b.userData.t += dt; const k = b.userData.t / 0.6; b.scale.setScalar(b.userData.r * (0.3 + k * 1.1)); b.material.opacity = 0.8 * (1 - k); if (k >= 1) b.visible = false; }
    // tracers
    const live = [];
    for (const t of this.tracers) { t.life -= dt; if (t.life > 0) live.push(t); }
    this.tracers = live.slice(-this.tracerMax);
    this.tracerPos.fill(0);
    this.tracers.forEach((t, i) => { const k = 1 - t.life / 0.09; this.tracerPos.set([t.x0 + (t.x1 - t.x0) * k * 0.6, t.y0 + (t.y1 - t.y0) * k * 0.6, t.z0 + (t.z1 - t.z0) * k * 0.6, t.x0 + (t.x1 - t.x0) * Math.min(1, k * 0.6 + 0.35), t.y0 + (t.y1 - t.y0) * Math.min(1, k * 0.6 + 0.35), t.z0 + (t.z1 - t.z0) * Math.min(1, k * 0.6 + 0.35)], i * 6); });
    this.tracerGeo.attributes.position.needsUpdate = true;
    // storm wall
    const st = sim.storm; this.stormWall.visible = sim.phase === 'live' || sim.phase === 'ended'; this.stormWall.position.x = st.center.x; this.stormWall.position.z = st.center.z; this.stormWall.scale.set(st.radius, 1, st.radius); this.stormMat.uniforms.uTime.value = this.t;
    // aircraft (bus or respawn flight)
    if (this.aircraft) {
      const b = sim.bus && !sim.bus.over ? sim.bus : sim.pass;
      const ac = this.aircraft.group;
      ac.visible = !!b;
      if (b) { ac.position.set(b.pos.x, b.pos.y - 6, b.pos.z); ac.rotation.order = 'YZX'; ac.rotation.set(0, -Math.atan2(b.dir.z, b.dir.x), 0); this.aircraft.update(dt, this.t); }
    }
  }

  // ------------------------------------------------------------------ events
  handleEvents(events, onEvent) {
    const cam = this.camera.position;
    for (const e of events) {
      if (e.type === 'tracer') this.tracers.push({ ...e, life: 0.09 });
      else if (e.type === 'shot') { this.sfx.shot(e.type === 'shot' ? e.type : 'rifle', hyp(e.x - cam.x, e.z - cam.z)); if (e.a === 0) this.shake = Math.max(this.shake, 0.05); }
      else if (e.type === 'boom' || e.type === 'vehicleBoom') { const b = this.booms.find((m) => m.userData.t >= 0.6) || this.booms[0]; b.userData.t = 0; b.userData.r = e.r || 6; b.position.set(e.x, e.y, e.z); b.visible = true; this.sfx.burst(180, 0.5, 0.6 / (1 + hyp(e.x - cam.x, e.z - cam.z) / 40), 0.6); if (hyp(e.x - cam.x, e.z - cam.z) < 60) this.shake = Math.max(this.shake, 0.4); }
      else if (e.type === 'lootOpen') this.island.takeLoot?.(e.i);
      else if (e.type === 'pickup' && e.a === 0) this.sfx.ping(e.kind === 'coin' ? 880 : 620);
      else if (e.type === 'damage' && e.to === 0) { this.shake = Math.max(this.shake, 0.18); this.sfx.burst(120, 0.12, 0.25); }
      onEvent?.(e);
    }
  }

  // ------------------------------------------------------------------ breeze + camera
  _breeze(dt, cam, speedKm, intensity) {
    this.sfx.wind(intensity);
    const w = this.wind;
    this.windLines.visible = intensity > 0.05;
    const p = this.sim.player.pos;
    if (this.windLines.visible) {
      const len = clamp(speedKm * 0.04, 0.4, 3.2);
      for (let i = 0; i < w.n; i++) {
        w.life[i] -= dt;
        if (w.life[i] <= 0) { const a = Math.random() * 6.283, r = 1.5 + Math.random() * 9; w.pos[i * 6] = p.x + Math.cos(a) * r; w.pos[i * 6 + 1] = p.y - 6 + Math.random() * 14; w.pos[i * 6 + 2] = p.z + Math.sin(a) * r; w.life[i] = 0.4 + Math.random() * 0.6; }
        const rel = speedKm * dt * 0.9;
        w.pos[i * 6 + 1] += rel;
        w.pos[i * 6 + 3] = w.pos[i * 6]; w.pos[i * 6 + 4] = w.pos[i * 6 + 1] - len; w.pos[i * 6 + 5] = w.pos[i * 6 + 2];
      }
      this.windGeo.attributes.position.needsUpdate = true; this.windLines.material.opacity = 0.15 + intensity * 0.5;
    }
    const c = this.windCtx, W = this.windCanvas.width, H = this.windCanvas.height;
    c.clearRect(0, 0, W, H);
    if (intensity > 0.08) {
      c.strokeStyle = `rgba(255,255,255,${0.1 + intensity * 0.28})`; c.lineWidth = 1.2;
      for (const s of this.windSeeds) { s.p = (s.p + dt * (0.8 + intensity * 2.2)) % 1; const r0 = 0.3 + s.p * 0.7, r1 = r0 + s.l * (0.4 + intensity); const cx = W / 2, cy = H / 2, ax = Math.cos(s.a), ay = Math.sin(s.a); c.beginPath(); c.moveTo(cx + ax * r0 * W * 0.55, cy + ay * r0 * H * 0.55); c.lineTo(cx + ax * r1 * W * 0.55, cy + ay * r1 * H * 0.55); c.stroke(); }
    }
    this.windCanvas.style.opacity = String(clamp(intensity * 1.2, 0, 1));
  }

  updateCamera(dt, look) {
    const sim = this.sim, p = sim.player, cam = this.camera;
    let target = p, mode = 'ground';
    if (!p.alive) { const k = p.killer != null ? sim.actors[p.killer] : null; target = k && k.alive ? k : null; mode = 'spectate'; }
    else if (p.state === 'bus' || p.state === 'flight') mode = 'bus';
    else if (p.state === 'freefall') mode = 'fall';
    else if (p.state === 'glide') mode = 'glide';
    else if (p.state === 'vehicle') mode = 'vehicle';
    let yaw = look.yaw, pitch = look.pitch, dist = 3.3, height = 1.6, shoulder = 0.65, fov = look.aim ? 52 : 68;
    if (p.alive && p.state === 'ground' && p.sliding) height = 1.0;
    let pos = p.pos;
    if (mode === 'spectate') { pos = target ? target.pos : (p.deathPos || p.pos); dist = 5.5; shoulder = 0; yaw = this.t * 0.25 + (target ? target.yaw : 0); pitch = -0.35; }
    else if (mode === 'bus') { const b = sim.bus && !sim.bus.over ? sim.bus : sim.pass; if (b) { pos = { x: b.pos.x - b.dir.x * 70, y: b.pos.y + 14, z: b.pos.z - b.dir.z * 70 }; yaw = Math.atan2(b.dir.x, b.dir.z) + Math.PI + Math.sin(this.t * 0.2) * 0.3; pitch = -0.12; dist = 6; shoulder = 12; } }
    else if (mode === 'fall') { dist = 7.5; pitch = Math.min(pitch, -0.2); height = 0.5; shoulder = 0; }
    else if (mode === 'glide') { dist = 8.5; height = 0.5; shoulder = 0; pitch = Math.min(0.1, pitch); }
    else if (mode === 'vehicle') { const v = p.vehicle; if (v) { pos = v.pos; dist = 8; height = 2.2; shoulder = 0; } }
    const cp = Math.cos(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw);
    const fwd = new THREE.Vector3(-sy * cp, Math.sin(pitch), -cy * cp);
    const right = new THREE.Vector3(cy, 0, -sy);
    const head = new THREE.Vector3(pos.x, pos.y + height, pos.z);
    let want = head.clone().addScaledVector(fwd, -dist).addScaledVector(right, shoulder);
    const gy = Math.max(this.island.heightAt(want.x, want.z), 0) + 0.45;
    if (want.y < gy) want.y = gy;
    cam.position.lerp(want, mode === 'ground' ? Math.min(1, dt * 20) : Math.min(1, dt * 6)); if (mode === 'bus') cam.position.copy(want);
    let intensity = 0, speed = 0;
    if (p.alive && (mode === 'fall' || mode === 'glide')) { speed = hyp(p.vel.x, p.vel.y, p.vel.z) * 3.6; intensity = mode === 'fall' ? clamp(Math.abs(p.vel.y) / 42, 0, 1) : clamp(speed / 120, 0, 0.45); }
    else if (p.alive && mode === 'vehicle' && p.vehicle) { speed = Math.abs(p.vehicle.speed) * 3.6; intensity = clamp((Math.abs(p.vehicle.speed) - 22) / 28, 0, 0.7); }
    fov += intensity * 24 + (p.state === 'ground' ? (p.sprint ? 4 : 0) + (p.sliding ? 7 : 0) + (p.dashT > 0 ? 9 : 0) : 0);
    cam.fov += (fov - cam.fov) * Math.min(1, dt * 5); cam.updateProjectionMatrix();
    const sh = this.shake * 0.35 + intensity * 0.06; this.shake = Math.max(0, this.shake - dt * 1.4);
    cam.rotation.set(pitch + (Math.random() - 0.5) * sh * 0.02, yaw + (Math.random() - 0.5) * sh * 0.02, 0, 'YXZ');
    this._breeze(dt, cam, speed, intensity);
    return { mode, intensity, speed };
  }

  frame(dt, look) {
    this.t += dt;
    this.quality.update(this.camera.position);
    this.island.setTier(this.quality.tier);
    this.island.applyView(this.camera, this.scene);
    const cam = this.updateCamera(dt, look);
    this._updateActors(dt, this.camera.position);
    this._updateWorld(dt, this.camera.position);
    this.island.update(this.t, this.camera);
    const k = 340 / 1024, fx = Math.round(this.camera.position.x / k) * k, fy = Math.round(this.camera.position.y / k) * k, fz = Math.round(this.camera.position.z / k) * k;
    this.sun.position.set(fx + this.sunDir.x * 500, fy + this.sunDir.y * 500, fz + this.sunDir.z * 500); this.sun.target.position.set(fx, fy, fz);
    this.quality.render();
    return cam;
  }
  dispose() {
    window.removeEventListener('resize', this._resize);
    this.island.dispose?.();
    this.renderer.dispose(); this.canvas.remove(); this.windCanvas.remove();
  }
}
