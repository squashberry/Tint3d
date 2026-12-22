// SNOW FORTRESS — fourth multiplayer paint arena (76 x 76 m, same spawn lines as the other arenas).
//
// A frozen stone keep in the middle (stairs on four sides, crenellated roof ring around a central tower), four corner
// watchtowers, ice walls, snow mounds and pine trunks for cover, wooden palisades and a stone gate behind each spawn,
// a frozen lake under the keep and a ring of snowy pines and mountains outside. Point-symmetric ((x,z) -> (-x,-z)).
// Bright snow makes every ink colour readable; ink lands on the floor and on every raised surface (walkable overlays).

import * as THREE from 'three';

export const SNOW_NAME = 'SNOW FORTRESS';
const mulberry = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

const C = { stone: 0x8e99a6, stoneD: 0x5e6a78, stoneL: 0xb4bfca, ice: 0x9fd6ee, iceL: 0xd2f0fc, snow: 0xf2f8fc, wood: 0x7a5a3a, woodD: 0x4e3724, fire: 0xff9a3c, cyan: 0x20d8e9, orange: 0xff835d, banner: 0xc7423a };

export function buildSnowFortress(api) {
  const { scene, HALF, ARENA, SPAWN_Z, solidBounds, batchBox, flushBatches, addFlatZone, addRampZone, overlayFor, makeApproachWedge, anisotropy = 4 } = api;
  const rnd = mulberry(9090);
  const group = new THREE.Group();
  group.name = 'snowFortress';
  scene.add(group);

  // ---------------------------------------------------------------- textures + materials
  const canvasTex = (size, draw, repeat) => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (repeat) t.repeat.set(repeat, repeat); return t; };
  const slabTex = canvasTex(256, (g, s) => {
    g.fillStyle = '#9aa6b3'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 600; i++) { const v = 130 + ((rnd() * 60) | 0); g.fillStyle = `rgba(${v},${v + 8},${v + 16},${0.14 + rnd() * 0.2})`; g.fillRect(rnd() * s, rnd() * s, 2 + rnd() * 9, 2 + rnd() * 9); }
    g.strokeStyle = 'rgba(55,66,80,.55)'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * s / 4, 0); g.lineTo(i * s / 4, s); g.stroke(); g.beginPath(); g.moveTo(0, i * s / 4); g.lineTo(s, i * s / 4); g.stroke(); }
    for (let i = 0; i < 50; i++) { g.fillStyle = `rgba(245,250,255,${0.25 + rnd() * 0.35})`; g.beginPath(); g.arc(rnd() * s, rnd() * s, 3 + rnd() * 10, 0, 7); g.fill(); }
  }, 3);
  const stairTex = canvasTex(256, (g, s) => {
    g.fillStyle = '#a5b0bc'; g.fillRect(0, 0, s, s);
    const steps = 8; for (let i = 0; i < steps; i++) { const y0 = (i / steps) * s; g.fillStyle = i % 2 ? '#99a5b2' : '#b0bbc6'; g.fillRect(0, y0, s, s / steps); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, y0, s, 4); g.fillStyle = 'rgba(40,52,66,.45)'; g.fillRect(0, y0 + s / steps - 4, s, 4); }
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(245,250,255,${0.2 + rnd() * 0.4})`; g.fillRect(rnd() * s, rnd() * s, 3 + rnd() * 9, 2 + rnd() * 4); }
  });
  const topMat = new THREE.MeshStandardMaterial({ map: slabTex, roughness: 0.82, metalness: 0.02 });
  const stairMat = new THREE.MeshStandardMaterial({ map: stairTex, roughness: 0.8, metalness: 0.02 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: C.stone, roughness: 0.9, flatShading: true });
  const woodMat = new THREE.MeshStandardMaterial({ color: C.wood, roughness: 0.95, flatShading: true });
  const iceMat = new THREE.MeshStandardMaterial({ color: C.ice, roughness: 0.18, metalness: 0.1, transparent: true, opacity: 0.88, flatShading: true });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true });
  const treeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, flatShading: true });

  // ---------------------------------------------------------------- primitives
  const solidPillar = (x, z, r, h, base, mat, sides = 9) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, h, sides), mat);
    m.position.set(x, base + h / 2, z); m.castShadow = true; m.receiveShadow = true; m.layers.enable(1); group.add(m);
    solidBounds.push({ shape: 'circle', x, z, radius: r, minY: base, maxY: base + h });
    return m;
  };
  const topPlane = (cx, cz, w, d, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), topMat); m.rotation.x = -Math.PI / 2; m.position.set(cx, y + 0.004, cz); m.receiveShadow = true; m.layers.enable(1); group.add(m); return m; };
  const rampMesh = (cx, cz, width, run, base, rise, dir) => {
    const wedge = new THREE.Mesh(makeApproachWedge(width, rise, run, 0.3), stairMat);
    wedge.position.set(cx, base, cz); wedge.rotation.y = { N: 0, S: Math.PI, E: -Math.PI / 2, W: Math.PI / 2 }[dir];
    wedge.castShadow = true; wedge.receiveShadow = true; wedge.layers.enable(1); group.add(wedge);
  };
  // Stairs ascending toward `dir` (N = -z, S = +z, E = +x, W = -x); keep rise/run under ~0.27 (movement step limit).
  function stairs(cx, cz, width, run, base, rise, dir, name) {
    rampMesh(cx, cz, width, run, base, rise, dir);
    const alongX = dir === 'E' || dir === 'W';
    const minX = alongX ? cx - run / 2 : cx - width / 2, maxX = alongX ? cx + run / 2 : cx + width / 2;
    const minZ = alongX ? cz - width / 2 : cz - run / 2, maxZ = alongX ? cz + width / 2 : cz + run / 2;
    const high = dir === 'N' || dir === 'W';
    addRampZone(minX, maxX, minZ, maxZ, alongX ? 'x' : 'z', base + (high ? rise : 0), base + (high ? 0 : rise));
    const ph = rise + 0.7;
    for (const side of [-1, 1]) {
      if (alongX) { batchBox(cx, base + ph / 2, cz + side * (width / 2 + 0.2), run, ph, 0.4, C.stoneD, { solid: true }); batchBox(cx, base + ph + 0.06, cz + side * (width / 2 + 0.2), run, 0.12, 0.5, C.snow); }
      else { batchBox(cx + side * (width / 2 + 0.2), base + ph / 2, cz, 0.4, ph, run, C.stoneD, { solid: true }); batchBox(cx + side * (width / 2 + 0.2), base + ph + 0.06, cz, 0.5, 0.12, run, C.snow); }
    }
    overlayFor(name, minX, maxX, minZ, maxZ);
  }
  function platform(cx, cz, w, d, h, name) {
    batchBox(cx, h / 2, cz, w, h, d, C.stone, { solid: true });
    batchBox(cx, h - 0.06, cz, w + 0.34, 0.14, d + 0.34, C.stoneL);
    batchBox(cx, 0.22, cz, w + 0.36, 0.44, d + 0.36, C.snow);
    for (const s of [-1, 1]) { batchBox(cx, h * 0.55, cz + s * (d / 2 + 0.04), w * 0.5, 0.09, 0.05, s > 0 ? C.cyan : C.orange, { glow: true }); batchBox(cx + s * (w / 2 + 0.04), h * 0.55, cz, 0.05, 0.09, d * 0.5, C.fire, { glow: true }); }
    topPlane(cx, cz, w - 0.3, d - 0.3, h);
    addFlatZone(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, h);
    overlayFor(name, cx - w / 2 + 0.2, cx + w / 2 - 0.2, cz - d / 2 + 0.2, cz + d / 2 - 0.2);
  }
  const brazier = (x, y, z) => { batchBox(x, y + 0.45, z, 0.5, 0.9, 0.5, C.stoneD); batchBox(x, y + 1.0, z, 0.62, 0.22, 0.62, C.fire, { glow: true }); };
  const banner = (x, y, z, color, rot = 0) => { batchBox(x, y + 2.6, z, 0.14, 5.2, 0.14, C.woodD); batchBox(x + 0.04, y + 4.2, z + 0.5 * Math.cos(rot), 0.05, 1.6, 1.0, color, { glow: true, ry: rot }); };

  // ---------------------------------------------------------------- the keep: stairs on four sides, crenellated roof ring, central tower
  const KH = 1.2;
  platform(0, 0, 16, 16, KH, 'Keep roof ink');
  stairs(0, 10.4, 5, 4.8, 0, KH, 'N', 'Keep south stairs ink');
  stairs(0, -10.4, 5, 4.8, 0, KH, 'S', 'Keep north stairs ink');
  stairs(10.4, 0, 5, 4.8, 0, KH, 'W', 'Keep east stairs ink');
  stairs(-10.4, 0, 5, 4.8, 0, KH, 'E', 'Keep west stairs ink');
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) {                           // parapets with a gap at every stair mouth
    batchBox(sx * 5.25, KH + 0.45, sz * 7.7, 5.5, 0.9, 0.6, C.stoneD, { solid: true }); batchBox(sx * 5.25, KH + 0.93, sz * 7.7, 5.7, 0.12, 0.8, C.snow);
    batchBox(sx * 7.7, KH + 0.45, sz * 5.25, 0.6, 0.9, 5.5, C.stoneD, { solid: true }); batchBox(sx * 7.7, KH + 0.93, sz * 5.25, 0.8, 0.12, 5.7, C.snow);
  }
  batchBox(0, KH + 3, 0, 5, 6, 5, C.stone, { solid: true });                       // central tower
  batchBox(0, KH + 6.1, 0, 5.6, 0.3, 5.6, C.stoneL); batchBox(0, KH + 6.4, 0, 5.8, 0.3, 5.8, C.snow);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { batchBox(sx * 2.5, KH + 6.9, sz * 2.5, 0.8, 0.9, 0.8, C.stoneD); }
  for (const s of [-1, 1]) { batchBox(s * 2.53, KH + 3.5, 0, 0.06, 0.2, 3, C.cyan, { glow: true }); batchBox(0, KH + 3.5, s * 2.53, 3, 0.2, 0.06, C.orange, { glow: true }); }
  for (const [x, z] of [[-3.6, -3.6], [3.6, 3.6], [-3.6, 3.6], [3.6, -3.6]]) { solidPillar(x, z, 0.38, 0.9, KH, stoneMat, 8); batchBox(x, KH + 1.0, z, 0.5, 0.2, 0.5, C.fire, { glow: true }); }
  for (const [x, z] of [[-9.8, -9.8], [9.8, 9.8], [-9.8, 9.8], [9.8, -9.8]]) brazier(x, 0, z);

  // ---------------------------------------------------------------- four corner watchtowers (stairs face the centre lane)
  const tower = (cx, cz) => {
    const w = 7, h = 1.5, run = 6, east = cx > 0, inner = east ? -1 : 1;
    platform(cx, cz, w, w, h, `Watchtower ${cx}/${cz} ink`);
    stairs(east ? cx - w / 2 - run / 2 : cx + w / 2 + run / 2, cz, 3.5, run, 0, h, east ? 'E' : 'W', `Watchtower stairs ${cx}/${cz} ink`);
    for (const s of [-1, 1]) { batchBox(cx, h + 0.45, cz + s * 3.3, w - 0.2, 0.9, 0.4, C.stoneD, { solid: true }); batchBox(cx, h + 0.93, cz + s * 3.3, w, 0.12, 0.6, C.snow); }
    batchBox(cx - inner * 3.3, h + 0.45, cz, 0.4, 0.9, w - 0.2, C.stoneD, { solid: true }); batchBox(cx - inner * 3.3, h + 0.93, cz, 0.6, 0.12, w, C.snow);
    for (const s of [-1, 1]) { batchBox(cx + inner * 3.3, h + 0.45, cz + s * 2.4, 0.4, 0.9, 1.7, C.stoneD, { solid: true }); batchBox(cx + inner * 3.3, h + 0.93, cz + s * 2.4, 0.6, 0.12, 1.9, C.snow); }
    brazier(cx - inner * 2.2, h, cz + 2.2); brazier(cx - inner * 2.2, h, cz - 2.2);
    banner(cx - inner * 3.0, h, cz, east ? C.orange : C.cyan);
  };
  for (const [x, z] of [[26, 16], [-26, -16], [26, -16], [-26, 16]]) tower(x, z);

  // ---------------------------------------------------------------- ice walls, snow mounds, pines, palisades
  const both = (fn) => (x, z, ...rest) => { fn(x, z, ...rest); fn(-x, -z, ...rest); };
  const iceWall = both((x, z, w, d, h) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), iceMat); m.position.set(x, h / 2, z); m.castShadow = true; m.receiveShadow = true; m.layers.enable(1); group.add(m);
    solidBounds.push({ x, z, minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, minY: 0, maxY: h });
    batchBox(x, h + 0.07, z, w + 0.16, 0.14, d + 0.16, C.snow);
  });
  iceWall(-12, 19, 7, 0.9, 2.2); iceWall(12, 19, 0.9, 5.5, 2.2); iceWall(-28, 3, 0.9, 8, 2.4); iceWall(-20, -9, 5, 0.9, 2.2); iceWall(-6, 14, 0.9, 3.2, 1.6);
  const mound = both((x, z, r, h) => {
    solidPillar(x, z, r, h, 0, snowMat, 8);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 0.88, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), snowMat); cap.position.set(x, h, z); cap.layers.enable(1); cap.castShadow = true; group.add(cap);
  });
  for (const [x, z, r, h] of [[-16, 10, 1.7, 1.0], [8, 13, 1.5, 0.9], [-31, -12, 2.0, 1.1], [15, 29, 1.6, 1.0]]) mound(x, z, r, h);
  const treeCones = [];
  const pine = both((x, z) => {
    solidPillar(x, z, 0.6, 3.2, 0, woodMat, 8);
    treeCones.push([x, 3.6, z, 2.4, 4.2, 0x2f6b49], [x, 5.4, z, 1.8, 3.2, 0x3a7a55], [x, 7.0, z, 1.2, 2.4, 0x44895f]);
  });
  pine(-31, 22); pine(20, -30);
  const palisade = (sign) => { for (const x of [-17, -11, 11, 17]) { const z = sign * (SPAWN_Z - 4.5); batchBox(x, 0.9, z, 4.4, 1.8, 0.35, C.wood, { solid: true }); for (let k = -2; k <= 2; k++) batchBox(x + k * 0.9, 1.95, z, 0.4, 0.5, 0.36, C.woodD); batchBox(x, 1.84, z - sign * 0.2, 4.5, 0.1, 0.06, sign > 0 ? C.cyan : C.orange, { glow: true }); } };
  palisade(1); palisade(-1);

  // ---------------------------------------------------------------- spawn gates + boundary
  for (const sign of [1, -1]) {
    const back = sign * (HALF - 1.6), accent = sign > 0 ? C.cyan : C.orange;
    for (const x of [-8, 8]) { solidPillar(x, back, 0.9, 5.2, 0, stoneMat, 10); batchBox(x, 5.35, back, 2.0, 0.3, 2.0, C.snow); brazier(x + (x > 0 ? -1.5 : 1.5), 0, back - sign * 0.5); banner(x, 0, back - sign * 1.2, accent); }
    batchBox(0, 5.2, back, 18, 0.7, 1.2, C.woodD); batchBox(0, 5.65, back, 18.6, 0.25, 1.5, C.snow); batchBox(0, 4.78, back - sign * 0.62, 14, 0.12, 0.06, accent, { glow: true });
  }
  for (const z of [-HALF - 0.6, HALF + 0.6]) { batchBox(0, 1.7, z, ARENA + 3, 3.4, 1.0, 0xa9c8d8, { solid: true }); batchBox(0, 3.5, z, ARENA + 3.2, 0.3, 1.3, C.snow); }
  for (const x of [-HALF - 0.6, HALF + 0.6]) { batchBox(x, 1.7, 0, 1.0, 3.4, ARENA + 1, 0xa9c8d8, { solid: true }); batchBox(x, 3.5, 0, 1.3, 0.3, ARENA + 1, C.snow); }
  for (const [x, z] of [[-22, 30], [22, -30], [-30, -6], [30, 6]]) brazier(x, 0, z);

  // ---------------------------------------------------------------- pines outside, mountains (decor only)
  for (let i = 0; i < 120; i++) {
    const side = i % 4, t = (rnd() - 0.5) * (ARENA + 20), off = HALF + 2.5 + rnd() * 13, s = 0.9 + rnd() * 0.9;
    const x = side < 2 ? t : (side === 2 ? -off : off), z = side < 2 ? (side === 0 ? -off : off) : t;
    treeCones.push([x, 3.2 * s, z, 2.6 * s, 6 * s, 0x2c6246], [x, 6.3 * s, z, 1.9 * s, 5 * s, 0x37734f]);
  }
  const coneGeo = new THREE.ConeGeometry(1, 1, 7);
  const cones = new THREE.InstancedMesh(coneGeo, treeMat, treeCones.length);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  treeCones.forEach(([x, y, z, r, h, c], i) => { dummy.position.set(x, y + h / 2 - 1.0, z); dummy.scale.set(r, h, r); dummy.rotation.set(0, rnd() * 3, 0); dummy.updateMatrix(); cones.setMatrixAt(i, dummy.matrix); col.setHex(c); col.offsetHSL((rnd() - 0.5) * 0.02, 0, (rnd() - 0.5) * 0.04); cones.setColorAt(i, col); });
  cones.castShadow = false; group.add(cones);
  const caps = new THREE.InstancedMesh(coneGeo, snowMat, treeCones.length);
  treeCones.forEach(([x, y, z, r, h], i) => { dummy.position.set(x, y + h * 0.78 - 1.0, z); dummy.scale.set(r * 0.55, h * 0.4, r * 0.55); dummy.updateMatrix(); caps.setMatrixAt(i, dummy.matrix); });
  group.add(caps);
  const mountains = [[-70, -60, 30, 62], [-20, -90, 36, 70], [45, -80, 32, 58], [85, -20, 34, 66], [80, 50, 30, 56], [30, 90, 38, 72], [-40, 85, 32, 60], [-85, 20, 34, 64]];
  const peakMat = new THREE.MeshStandardMaterial({ color: 0xaab8c8, roughness: 1, flatShading: true });
  mountains.forEach(([x, z, r, h]) => {
    const m = new THREE.Mesh(coneGeo, peakMat); m.position.set(x, h / 2 - 4, z); m.scale.set(r, h, r); group.add(m);
    const c = new THREE.Mesh(coneGeo, snowMat); c.position.set(x, h * 0.78 - 4, z); c.scale.set(r * 0.42, h * 0.44, r * 0.42); group.add(c);
  });

  flushBatches();

  // ---------------------------------------------------------------- floor artwork (1024 px canvas, z grows downwards)
  const S = 1024 / ARENA;
  const X = (x) => (x + HALF) * S, Z = (z) => (z + HALF) * S;
  function drawBase(ctx) {
    const r = mulberry(55);
    ctx.save();
    ctx.fillStyle = '#e4eef6'; ctx.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 5000; i++) { const v = 205 + ((r() * 50) | 0); ctx.fillStyle = `rgba(${v - 8},${v},${Math.min(255, v + 10)},${0.12 + r() * 0.25})`; ctx.beginPath(); ctx.ellipse(r() * 1024, r() * 1024, 2 + r() * 12, 1.5 + r() * 6, r() * 3, 0, 7); ctx.fill(); }
    ctx.save(); ctx.beginPath(); ctx.ellipse(X(0), Z(0), 24 * S, 21 * S, 0.2, 0, 7); ctx.clip();       // frozen lake under the keep
    const lg = ctx.createRadialGradient(X(0), Z(0), 2 * S, X(0), Z(0), 24 * S); lg.addColorStop(0, '#b9e6f6'); lg.addColorStop(1, '#8cc6e2'); ctx.fillStyle = lg; ctx.fillRect(0, 0, 1024, 1024);
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; for (let i = 0; i < 26; i++) { let x = X(0) + (r() - 0.5) * 40 * S, y = Z(0) + (r() - 0.5) * 36 * S; ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 70; y += (r() - 0.5) * 70; ctx.lineTo(x, y); } ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(110,160,190,.8)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(X(0), Z(0), 24 * S, 21 * S, 0.2, 0, 7); ctx.stroke();
    const paving = (cx, cz, w, d, tile) => { ctx.fillStyle = '#8b97a5'; ctx.fillRect(X(cx - w / 2), Z(cz - d / 2), w * S, d * S); ctx.strokeStyle = 'rgba(46,58,72,.55)'; ctx.lineWidth = 2; for (let u = 0; u <= w; u += tile) { ctx.beginPath(); ctx.moveTo(X(cx - w / 2 + u), Z(cz - d / 2)); ctx.lineTo(X(cx - w / 2 + u), Z(cz + d / 2)); ctx.stroke(); } for (let v = 0; v <= d; v += tile) { ctx.beginPath(); ctx.moveTo(X(cx - w / 2), Z(cz - d / 2 + v)); ctx.lineTo(X(cx + w / 2), Z(cz - d / 2 + v)); ctx.stroke(); } };
    paving(0, 0, 5.8, 74, 2); paving(0, 0, 74, 5.8, 2);
    for (const sign of [1, -1]) {                                                         // spawn plazas
      paving(0, sign * SPAWN_Z, 26, 12, 2); const colr = sign > 0 ? '#20d8e9' : '#ff835d';
      ctx.strokeStyle = colr; ctx.globalAlpha = 0.9; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(X(0), Z(sign * SPAWN_Z), 3.6 * S, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(X(0), Z(sign * SPAWN_Z), 2.2 * S, 0, 7); ctx.stroke();
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(X(0) + Math.cos(a) * 2.2 * S, Z(sign * SPAWN_Z) + Math.sin(a) * 2.2 * S); ctx.lineTo(X(0) + Math.cos(a) * 3.6 * S, Z(sign * SPAWN_Z) + Math.sin(a) * 3.6 * S); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    for (const [x, z] of [[26, 16], [-26, -16], [26, -16], [-26, 16]]) paving(x, z, 9.4, 9.4, 2.3);
    for (let i = 0; i < 90; i++) { ctx.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.4})`; ctx.beginPath(); ctx.ellipse(r() * 1024, r() * 1024, 6 + r() * 24, 3 + r() * 10, r() * 3, 0, 7); ctx.fill(); }   // drifts
    for (let i = 0; i < 160; i++) { ctx.fillStyle = `rgba(120,140,165,${0.08 + r() * 0.12})`; ctx.beginPath(); ctx.ellipse(r() * 1024, r() * 1024, 3 + r() * 6, 1.5 + r() * 3, r() * 3, 0, 7); ctx.fill(); }   // footprints
    ctx.restore();
  }
  function drawSky(ctx, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#6aa8e0'); g.addColorStop(0.4, '#a9d0ee'); g.addColorStop(0.68, '#e4f0f9'); g.addColorStop(0.8, '#f5f9fc'); g.addColorStop(1, '#cfdceb');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const r = mulberry(21);
    const sun = ctx.createRadialGradient(W * 0.72, H * 0.3, 4, W * 0.72, H * 0.3, 150); sun.addColorStop(0, 'rgba(255,250,225,.95)'); sun.addColorStop(1, 'rgba(255,250,225,0)'); ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 22; i++) { const x = r() * W, y = H * (0.1 + r() * 0.42), w = 60 + r() * 150; ctx.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.3})`; ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.22, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#9fb4cb'; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 24) ctx.lineTo(x, H * 0.74 - Math.abs(Math.sin(x * 0.012) * 60) - Math.abs(Math.sin(x * 0.041 + 1) * 28)); ctx.lineTo(W, H); ctx.fill();
    ctx.fillStyle = '#e8f1f8'; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 24) ctx.lineTo(x, H * 0.81 - Math.abs(Math.sin(x * 0.017 + 2) * 36)); ctx.lineTo(W, H); ctx.fill();
    ctx.fillStyle = '#2f5a45'; for (let x = 0; x < W; x += 9) { const h = 14 + r() * 22; ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + 5, H - h); ctx.lineTo(x + 10, H); ctx.fill(); }
  }
  const look = {
    background: 0xcfe6f5, fog: { color: 0xdbe9f4, near: 60, far: 190 },
    sun: { color: 0xfff1da, intensity: 2.2 }, hemi: { sky: 0xeaf5ff, ground: 0xa3b6ca, intensity: 1.4 },
    fill: 0x9fd8ff, warm: 0xffd49a, rim: 0xffffff
  };
  return { name: SNOW_NAME, group, drawBase, drawSky, look };
}
