// JUNGLE TEMPLE — second multiplayer paint arena (76 x 76 m, same spawn lines as BREAKWATER).
//
// A stepped temple in the middle (three tiers, stairs on every side), four shrines on the flanks, ruined walls,
// giant banyan trunks and boulders for cover, a stone gate behind each spawn. Everything is point-symmetric
// ((x,z) -> (-x,-z)) so both crews get identical routes. Paint lands on the mossy floor and on every raised
// stone surface (walkable ink overlays), exactly like the harbour.
//
// buildJungleTemple(api) is called by main.js with the arena helpers; it returns the floor artwork painter and the look.

import * as THREE from 'three';

export const JUNGLE_NAME = 'JUNGLE TEMPLE';
const mulberry = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

const C = { stone: 0x7a8573, stoneD: 0x535e50, stoneL: 0x9aa591, moss: 0x4f7b3b, mossD: 0x35572a, wood: 0x6a4a2e, woodD: 0x4a3320, gold: 0xe0aa3e, vine: 0x2f6e2c, teal: 0x20d8e9, orange: 0xff835d };

export function buildJungleTemple(api) {
  const { scene, HALF, ARENA, SPAWN_Z, solidBounds, batchBox, flushBatches, addFlatZone, addRampZone, overlayFor, makeApproachWedge, anisotropy = 4 } = api;
  const rnd = mulberry(7071);
  const group = new THREE.Group();
  group.name = 'jungleTemple';
  scene.add(group);

  // ---------------------------------------------------------------- textures + materials
  const stoneCanvas = (size, draw) => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const slabTex = stoneCanvas(256, (g, s) => {
    g.fillStyle = '#7d8776'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 700; i++) { const v = 100 + ((rnd() * 60) | 0); g.fillStyle = `rgba(${v},${v + 8},${v - 4},${0.12 + rnd() * 0.18})`; g.fillRect(rnd() * s, rnd() * s, 2 + rnd() * 9, 2 + rnd() * 9); }
    g.strokeStyle = 'rgba(40,48,38,.55)'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * s / 4, 0); g.lineTo(i * s / 4, s); g.stroke(); g.beginPath(); g.moveTo(0, i * s / 4); g.lineTo(s, i * s / 4); g.stroke(); }
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${60 + rnd() * 25},${105 + rnd() * 40},${50 + rnd() * 20},${0.18 + rnd() * 0.25})`; g.beginPath(); g.arc(rnd() * s, rnd() * s, 3 + rnd() * 9, 0, 7); g.fill(); }
  });
  slabTex.repeat.set(3, 3);
  const stairTex = stoneCanvas(256, (g, s) => {
    g.fillStyle = '#8a9482'; g.fillRect(0, 0, s, s);
    const steps = 8; for (let i = 0; i < steps; i++) { const y0 = (i / steps) * s; g.fillStyle = i % 2 ? '#7b8573' : '#8f9a87'; g.fillRect(0, y0, s, s / steps); g.fillStyle = 'rgba(255,255,230,.25)'; g.fillRect(0, y0, s, 3); g.fillStyle = 'rgba(20,28,18,.45)'; g.fillRect(0, y0 + s / steps - 4, s, 4); }
    for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(70,${100 + rnd() * 50},55,${0.1 + rnd() * 0.2})`; g.fillRect(rnd() * s, rnd() * s, 3 + rnd() * 8, 2 + rnd() * 5); }
  });
  const topMat = new THREE.MeshStandardMaterial({ map: slabTex, roughness: 0.92, metalness: 0.02 });
  const stairMat = new THREE.MeshStandardMaterial({ map: stairTex, roughness: 0.9, metalness: 0.02 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: C.stone, roughness: 0.95, metalness: 0.02, flatShading: true });
  const woodMat = new THREE.MeshStandardMaterial({ color: C.wood, roughness: 0.96, flatShading: true });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, flatShading: true });

  // ---------------------------------------------------------------- primitives
  const solidPillar = (x, z, r, h, base, mat, sides = 10) => {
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
  // Stone stairs ascending toward `dir` (N = -z, S = +z, E = +x, W = -x); `base` is the height of the low end.
  // Keep rise/run under ~0.27: the movement code only lets a player step onto a platform edge on slopes that gentle.
  function stairs(cx, cz, width, run, base, rise, dir, name) {
    rampMesh(cx, cz, width, run, base, rise, dir);
    const alongX = dir === 'E' || dir === 'W';
    const minX = alongX ? cx - run / 2 : cx - width / 2, maxX = alongX ? cx + run / 2 : cx + width / 2;
    const minZ = alongX ? cz - width / 2 : cz - run / 2, maxZ = alongX ? cz + width / 2 : cz + run / 2;
    const high = dir === 'N' || dir === 'W';
    addRampZone(minX, maxX, minZ, maxZ, alongX ? 'x' : 'z', base + (high ? rise : 0), base + (high ? 0 : rise));
    const ph = rise + 0.7;
    for (const side of [-1, 1]) {
      if (alongX) batchBox(cx, base + ph / 2, cz + side * (width / 2 + 0.2), run, ph, 0.4, C.stoneD, { solid: true });
      else batchBox(cx + side * (width / 2 + 0.2), base + ph / 2, cz, 0.4, ph, run, C.stoneD, { solid: true });
    }
    overlayFor(name, minX, maxX, minZ, maxZ);
  }
  // Stone platform (flat walkable top, paintable).
  function platform(cx, cz, w, d, h, name) {
    batchBox(cx, h / 2, cz, w, h, d, C.stone, { solid: true });
    batchBox(cx, h - 0.06, cz, w + 0.34, 0.14, d + 0.34, C.stoneL);
    batchBox(cx, 0.2, cz, w + 0.3, 0.4, d + 0.3, C.mossD);
    for (const s of [-1, 1]) { batchBox(cx, h * 0.55, cz + s * (d / 2 + 0.04), w * 0.5, 0.09, 0.05, s > 0 ? C.teal : C.orange, { glow: true }); batchBox(cx + s * (w / 2 + 0.04), h * 0.55, cz, 0.05, 0.09, d * 0.5, C.gold, { glow: true }); }
    topPlane(cx, cz, w - 0.3, d - 0.3, h);
    addFlatZone(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, h);
    overlayFor(name, cx - w / 2 + 0.2, cx + w / 2 - 0.2, cz - d / 2 + 0.2, cz + d / 2 - 0.2);
  }
  const torch = (x, y, z) => { batchBox(x, y + 0.6, z, 0.22, 1.2, 0.22, C.woodD); batchBox(x, y + 1.38, z, 0.38, 0.46, 0.38, C.orange, { glow: true }); };

  // ---------------------------------------------------------------- the temple: 3 tiers + stairs on every side
  const H1 = 0.9, H2 = 1.8, H3 = 2.7;
  platform(0, 0, 23.2, 23.2, H1, 'Temple tier 1 ink');
  platform(0, 0, 16, 16, H2, 'Temple tier 2 ink');
  platform(0, 0, 6, 6, H3, 'Temple summit ink');
  stairs(0, 13.4, 5, 3.6, 0, H1, 'N', 'Temple south stairs ink');
  stairs(0, -13.4, 5, 3.6, 0, H1, 'S', 'Temple north stairs ink');
  stairs(13.4, 0, 5, 3.6, 0, H1, 'W', 'Temple east stairs ink');
  stairs(-13.4, 0, 5, 3.6, 0, H1, 'E', 'Temple west stairs ink');
  stairs(9.8, 0, 4, 3.6, H1, 0.9, 'W', 'Tier 2 east stairs ink');
  stairs(-9.8, 0, 4, 3.6, H1, 0.9, 'E', 'Tier 2 west stairs ink');
  stairs(0, 4.8, 3, 3.6, H2, 0.9, 'N', 'Summit south stairs ink');
  stairs(0, -4.8, 3, 3.6, H2, 0.9, 'S', 'Summit north stairs ink');
  // summit: altar, pillars, low parapets with a gap for each stair
  batchBox(0, H3 + 0.45, 0, 1.6, 0.9, 1.6, C.stoneL, { solid: true });
  batchBox(0, H3 + 0.95, 0, 1.0, 0.1, 1.0, C.gold, { glow: true });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) solidPillar(sx * 2.45, sz * 2.45, 0.5, 2.9, H3, stoneMat, 8);
  for (const sx of [-1, 1]) batchBox(sx * 2.9, H3 + 0.45, 0, 0.3, 0.9, 5.4, C.stoneD, { solid: true });
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) batchBox(sx * 2.25, H3 + 0.45, sz * 2.9, 1.3, 0.9, 0.3, C.stoneD, { solid: true });
  // canopy over the altar (high enough to stay out of the way) + spirit crystal
  batchBox(0, 6.3, 0, 7.4, 0.45, 7.4, C.stoneD); batchBox(0, 6.6, 0, 8.2, 0.2, 8.2, C.gold);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) batchBox(sx * 2.45, 4.85, sz * 2.45, 0.4, 3.1, 0.4, C.stoneL);
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.7), new THREE.MeshStandardMaterial({ color: 0x70f6ff, emissive: 0x20d8e9, emissiveIntensity: 1.5, roughness: 0.2 }));
  crystal.position.set(0, 5.0, 0); crystal.scale.y = 1.5; group.add(crystal);
  for (const [x, z] of [[-10.6, -10.6], [10.6, 10.6], [-10.6, 10.6], [10.6, -10.6]]) torch(x, H1, z);

  // ---------------------------------------------------------------- four flank shrines (ramp faces the centre lane)
  const shrine = (cx, cz) => {
    const w = 7, h = 1.2, run = 4.8;
    platform(cx, cz, w, w, h, `Shrine ${cx}/${cz} ink`);
    const east = cx > 0;
    stairs(east ? cx - w / 2 - run / 2 : cx + w / 2 + run / 2, cz, 3.5, run, 0, h, east ? 'E' : 'W', `Shrine stairs ${cx}/${cz} ink`);
    for (const s of [-1, 1]) solidPillar(cx + (east ? 1 : -1) * 2.7, cz + s * 2.7, 0.55, 3.0, h, stoneMat, 8);
    batchBox(cx + (east ? 1 : -1) * 2.6, h + 0.8, cz, 1.2, 1.6, 1.2, C.stoneL, { solid: true });
    torch(cx - (east ? 1 : -1) * 2.8, h, cz + 2.8); torch(cx - (east ? 1 : -1) * 2.8, h, cz - 2.8);
  };
  for (const [x, z] of [[24, 14], [-24, -14], [24, -14], [-24, 14]]) shrine(x, z);

  // ---------------------------------------------------------------- ruined walls, pedestals, boulders, banyan trunks
  const both = (fn) => (x, z, ...rest) => { fn(x, z, ...rest); fn(-x, -z, ...rest); };
  const ruinWall = both((x, z, w, d, h = 2.4) => {
    batchBox(x, h / 2, z, w, h, d, C.stone, { solid: true });
    batchBox(x, h + 0.08, z, w + 0.2, 0.16, d + 0.2, C.mossD);
    batchBox(x, 0.3, z + (d > w ? 0 : d / 2 + 0.03), d > w ? d + 0.2 : w * 0.9, 0.2, d > w ? w * 0.9 : 0.06, C.moss);
  });
  ruinWall(-12, 22, 6.0, 0.9); ruinWall(12, 22, 0.9, 5.0); ruinWall(-26, 4, 0.9, 7.0); ruinWall(-20, -8, 5.0, 0.9);
  ruinWall(-30, 24, 4.0, 0.9, 1.9); ruinWall(-8, 14, 0.9, 3.5, 1.6); ruinWall(18, -22, 0.9, 6.0);
  const lowBlock = both((x, z, w, d) => { batchBox(x, 0.6, z, w, 1.2, d, C.stoneL, { solid: true }); batchBox(x, 1.25, z, w + 0.2, 0.1, d + 0.2, C.gold); });
  lowBlock(0, 20.5, 3.0, 3.0); lowBlock(-16, 0, 2.2, 2.2);
  const boulder = both((x, z, r, h) => {
    solidPillar(x, z, r, h, 0, stoneMat, 7);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 0.86, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: C.mossD, roughness: 1, flatShading: true }));
    cap.position.set(x, h, z); cap.castShadow = true; cap.layers.enable(1); group.add(cap);
  });
  for (const [x, z, r, h] of [[-17, 16, 1.2, 1.3], [9, 13, 1.0, 1.1], [-30, -18, 1.4, 1.5], [-31, 12, 1.1, 1.2], [15, 30, 1.0, 1.2]]) boulder(x, z, r, h);
  const idol = both((x, z) => { batchBox(x, 0.35, z, 1.8, 0.7, 1.8, C.stoneD, { solid: true }); batchBox(x, 1.95, z, 1.3, 2.5, 1.3, C.stone, { solid: true }); batchBox(x, 3.5, z, 1.6, 0.6, 1.6, C.stoneL); batchBox(x, 2.3, z + 0.67, 0.5, 0.2, 0.05, C.teal, { glow: true }); });
  idol(-10, -17); idol(31, 4);
  const foliage = [];
  const banyan = both((x, z) => {
    solidPillar(x, z, 1.35, 11, 0, woodMat, 9);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3; batchBox(x + Math.cos(a) * 1.5, 0.6, z + Math.sin(a) * 1.5, 0.5, 1.2, 1.1, C.woodD, { ry: -a }); }
    for (let i = 0; i < 6; i++) foliage.push([x + (rnd() - 0.5) * 7, 11 + rnd() * 3, z + (rnd() - 0.5) * 7, 3.4 + rnd() * 2.2]);
  });
  banyan(-31, 6); banyan(14, 29.5); banyan(-6, -26);

  // ---------------------------------------------------------------- spawn gates (clear floor in front of them)
  for (const sign of [1, -1]) {
    const back = sign * (HALF - 1.6), accent = sign > 0 ? C.teal : C.orange;
    for (const x of [-8, 8]) { solidPillar(x, back, 0.85, 5.2, 0, stoneMat, 10); torch(x + (x > 0 ? -1.4 : 1.4), 0, back - sign * 0.6); }
    batchBox(0, 5.45, back, 18, 0.8, 1.4, C.stoneD); batchBox(0, 5.95, back, 18.6, 0.2, 1.7, C.gold); batchBox(0, 4.95, back - sign * 0.72, 14, 0.12, 0.06, accent, { glow: true });
    for (const x of [-18, -11.5, 11.5, 18]) { batchBox(x, 0.65, sign * (SPAWN_Z - 3.6), 3.6, 1.3, 1.1, C.stoneL, { solid: true }); batchBox(x, 1.34, sign * (SPAWN_Z - 3.6), 3.7, 0.07, 1.2, accent, { glow: true }); }
  }
  // boundary: ruined outer wall with moss caps
  for (const z of [-HALF - 0.6, HALF + 0.6]) { batchBox(0, 1.4, z, ARENA + 3, 2.8, 1.0, C.stoneD, { solid: true }); batchBox(0, 2.86, z, ARENA + 3.2, 0.16, 1.2, C.moss); }
  for (const x of [-HALF - 0.6, HALF + 0.6]) { batchBox(x, 1.4, 0, 1.0, 2.8, ARENA + 1, C.stoneD, { solid: true }); batchBox(x, 2.86, 0, 1.2, 0.16, ARENA + 1, C.moss); }

  // ---------------------------------------------------------------- foliage, vines, ferns (decor only, no collision)
  for (let i = 0; i < 140; i++) {
    const side = i % 4, t = (rnd() - 0.5) * (ARENA + 24), off = HALF + 2 + rnd() * 9;
    const x = side < 2 ? t : (side === 2 ? -off : off), z = side < 2 ? (side === 0 ? -off : off) : t;
    foliage.push([x, 6 + rnd() * 7, z, 3 + rnd() * 3.6]);
  }
  const blobGeo = new THREE.IcosahedronGeometry(1, 1);
  const leaves = new THREE.InstancedMesh(blobGeo, leafMat, foliage.length);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  foliage.forEach(([x, y, z, s], i) => { dummy.position.set(x, y, z); dummy.scale.set(s, s * 0.78, s); dummy.rotation.set(rnd() * 3, rnd() * 3, 0); dummy.updateMatrix(); leaves.setMatrixAt(i, dummy.matrix); col.setHSL(0.27 + rnd() * 0.08, 0.5 + rnd() * 0.2, 0.2 + rnd() * 0.14); leaves.setColorAt(i, col); });
  leaves.castShadow = false; leaves.receiveShadow = false; group.add(leaves);
  const ferns = [];
  for (let i = 0; i < 110; i++) { const a = rnd() * Math.PI * 2, d = 4 + rnd() * (HALF - 3); const x = Math.cos(a) * d * (rnd() < 0.5 ? 1 : 0.7) + (rnd() - 0.5) * 3, z = Math.sin(a) * d + (rnd() - 0.5) * 3; if (Math.abs(x) < 19 && Math.abs(z) < 19) continue; if (Math.abs(x) < 9 && Math.abs(z) > 21) continue; ferns.push([x, z, 0.7 + rnd() * 0.9]); }
  const fernMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.34, 1, 5), leafMat, Math.max(1, ferns.length));
  ferns.forEach(([x, z, s], i) => { dummy.position.set(x, s * 0.5, z); dummy.scale.set(s, s, s); dummy.rotation.set(0, rnd() * 3, (rnd() - 0.5) * 0.4); dummy.updateMatrix(); fernMesh.setMatrixAt(i, dummy.matrix); col.setHSL(0.28 + rnd() * 0.07, 0.6, 0.25 + rnd() * 0.12); fernMesh.setColorAt(i, col); });
  fernMesh.count = ferns.length; group.add(fernMesh);
  for (let i = 0; i < 70; i++) { const side = i % 4, t = (rnd() - 0.5) * (ARENA - 6); const len = 0.8 + rnd() * 2.0; const x = side < 2 ? t : (side === 2 ? -HALF + 0.15 : HALF - 0.15), z = side < 2 ? (side === 0 ? -HALF + 0.15 : HALF - 0.15) : t; batchBox(x, 2.8 - len / 2, z, 0.07, len, 0.07, C.vine); }

  flushBatches();

  // ---------------------------------------------------------------- floor artwork (1024 px canvas, z grows downwards)
  const S = 1024 / ARENA;
  const X = (x) => (x + HALF) * S, Z = (z) => (z + HALF) * S;
  function drawBase(ctx) {
    const r = mulberry(99);
    ctx.save();
    ctx.fillStyle = '#35502e'; ctx.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 5200; i++) { const g = 60 + ((r() * 70) | 0); ctx.fillStyle = `rgba(${g * 0.55 | 0},${g},${g * 0.42 | 0},${0.1 + r() * 0.22})`; ctx.beginPath(); ctx.ellipse(r() * 1024, r() * 1024, 2 + r() * 11, 1.5 + r() * 6, r() * 3, 0, 7); ctx.fill(); }
    ctx.lineCap = 'round';
    for (const [flip, w] of [[1, 36], [-1, 36]]) {            // twin streams (decor) crossing the lanes
      ctx.strokeStyle = 'rgba(31,107,106,.85)'; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(X(-HALF), Z(flip * -22)); ctx.bezierCurveTo(X(-18), Z(flip * -10), X(16), Z(flip * -32), X(HALF), Z(flip * -20)); ctx.stroke();
      ctx.strokeStyle = 'rgba(120,214,206,.35)'; ctx.lineWidth = w * 0.4; ctx.stroke();
    }
    const paving = (cx, cz, w, d, tile) => { ctx.fillStyle = '#7c8675'; ctx.fillRect(X(cx - w / 2), Z(cz - d / 2), w * S, d * S); ctx.strokeStyle = 'rgba(38,46,35,.55)'; ctx.lineWidth = 2; for (let u = 0; u <= w; u += tile) { ctx.beginPath(); ctx.moveTo(X(cx - w / 2 + u), Z(cz - d / 2)); ctx.lineTo(X(cx - w / 2 + u), Z(cz + d / 2)); ctx.stroke(); } for (let v = 0; v <= d; v += tile) { ctx.beginPath(); ctx.moveTo(X(cx - w / 2), Z(cz - d / 2 + v)); ctx.lineTo(X(cx + w / 2), Z(cz - d / 2 + v)); ctx.stroke(); } };
    paving(0, 0, 6.2, 74, 2.1); paving(0, 0, 74, 6.2, 2.1);                         // stone cross paths
    ctx.strokeStyle = '#7c8675'; ctx.lineWidth = 3.4 * S; ctx.beginPath(); ctx.arc(X(0), Z(0), 18.4 * S, 0, 7); ctx.stroke(); ctx.strokeStyle = 'rgba(38,46,35,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(0), Z(0), 20.1 * S, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(X(0), Z(0), 16.7 * S, 0, 7); ctx.stroke();
    for (const sign of [1, -1]) {                                                         // spawn plazas
      paving(0, sign * SPAWN_Z, 26, 12, 2); const colr = sign > 0 ? '#20d8e9' : '#ff835d';
      ctx.strokeStyle = colr; ctx.globalAlpha = 0.85; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(X(0), Z(sign * SPAWN_Z), 3.6 * S, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(X(0), Z(sign * SPAWN_Z), 2.2 * S, 0, 7); ctx.stroke();
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(X(0) + Math.cos(a) * 2.2 * S, Z(sign * SPAWN_Z) + Math.sin(a) * 2.2 * S); ctx.lineTo(X(0) + Math.cos(a) * 3.6 * S, Z(sign * SPAWN_Z) + Math.sin(a) * 3.6 * S); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    for (const [x, z] of [[24, 14], [-24, -14], [24, -14], [-24, 14]]) paving(x, z, 9.4, 9.4, 2.3);   // shrine courts
    for (let i = 0; i < 1500; i++) { const x = r() * 1024, y = r() * 1024; ctx.fillStyle = r() < 0.5 ? `rgba(${90 + r() * 40},${70 + r() * 30},30,.35)` : `rgba(${50 + r() * 30},${90 + r() * 50},40,.3)`; ctx.beginPath(); ctx.ellipse(x, y, 2 + r() * 5, 1 + r() * 2.5, r() * 3, 0, 7); ctx.fill(); }   // leaf litter
    for (let i = 0; i < 180; i++) { ctx.fillStyle = `rgba(${55 + r() * 25},${115 + r() * 40},${45 + r() * 20},${0.2 + r() * 0.25})`; ctx.beginPath(); ctx.arc(r() * 1024, r() * 1024, 5 + r() * 15, 0, 7); ctx.fill(); }                                  // moss
    ctx.restore();
  }
  function drawSky(ctx, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#16463f'); g.addColorStop(0.3, '#2f7a62'); g.addColorStop(0.58, '#78b67f'); g.addColorStop(0.74, '#d3d79d'); g.addColorStop(1, '#4d7a55');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const r = mulberry(5);
    ctx.save(); for (let i = 0; i < 7; i++) { const x = W * (0.1 + 0.13 * i), w = 40 + r() * 70; ctx.fillStyle = 'rgba(255,244,190,.07)'; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + w, 0); ctx.lineTo(x + w * 3.2 - 140, H * 0.74); ctx.lineTo(x + w * 2 - 140, H * 0.74); ctx.closePath(); ctx.fill(); } ctx.restore();
    for (let i = 0; i < 16; i++) { const x = r() * W, y = H * (0.22 + r() * 0.3), w = 80 + r() * 140; const c = ctx.createRadialGradient(x, y, 2, x, y, w); c.addColorStop(0, 'rgba(235,250,220,.25)'); c.addColorStop(1, 'rgba(235,250,220,0)'); ctx.fillStyle = c; ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.2); ctx.translate(-x, -y); ctx.beginPath(); ctx.arc(x, y, w, 0, 7); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = '#1d3d27'; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 16) ctx.lineTo(x, H * 0.82 - Math.abs(Math.sin(x * 0.021) * 26) - Math.abs(Math.sin(x * 0.067 + 2) * 14)); ctx.lineTo(W, H); ctx.fill();
  }
  const look = {
    background: 0x6fa98a, fog: { color: 0x6c9d83, near: 44, far: 150 },
    sun: { color: 0xfff0c2, intensity: 2.5 }, hemi: { sky: 0xcfe8c4, ground: 0x2f4a2a, intensity: 1.35 },
    fill: 0x4fe0b0, warm: 0xffb25e, rim: 0x9aff9a
  };
  return { name: JUNGLE_NAME, group, drawBase, drawSky, look, crystal };
}
