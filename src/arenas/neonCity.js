// NEON CITY — third multiplayer paint arena (76 x 76 m, same spawn lines as the other arenas).
//
// A night-time cyberpunk plaza: a raised reactor stage with a glowing spire in the middle, four rooftop pads, two
// parking decks, low street blocks, parked cars and holo-barriers for cover, neon lane markings on dark asphalt and a
// skyline of lit towers around the edge. Point-symmetric ((x,z) -> (-x,-z)) so both crews get identical routes.
// Ink pops against the dark floor and lands on every raised surface (walkable ink overlays), exactly like the harbour.

import * as THREE from 'three';

export const NEON_NAME = 'NEON CITY';
const mulberry = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

const C = { steel: 0x2b3448, steelD: 0x161b29, steelL: 0x46516b, panel: 0x39435c, cyan: 0x20e6ff, magenta: 0xff3fb4, violet: 0x8e5cff, orange: 0xff835d, lime: 0xb4ff4f, glass: 0x1e2d4a, rubber: 0x0d0f16 };

export function buildNeonCity(api) {
  const { scene, HALF, ARENA, SPAWN_Z, solidBounds, batchBox, flushBatches, addFlatZone, addRampZone, overlayFor, makeApproachWedge, anisotropy = 4 } = api;
  const rnd = mulberry(4242);
  const group = new THREE.Group();
  group.name = 'neonCity';
  scene.add(group);

  // ---------------------------------------------------------------- textures + materials
  const canvasTex = (w, h, draw, repeat) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (repeat) t.repeat.set(repeat, repeat); return t; };
  const plateTex = canvasTex(256, 256, (g, s) => {
    g.fillStyle = '#1c2336'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 500; i++) { const v = 30 + ((rnd() * 40) | 0); g.fillStyle = `rgba(${v},${v + 8},${v + 22},${0.2 + rnd() * 0.3})`; g.fillRect(rnd() * s, rnd() * s, 2 + rnd() * 8, 2 + rnd() * 8); }
    g.strokeStyle = 'rgba(90,110,150,.55)'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * s / 4, 0); g.lineTo(i * s / 4, s); g.stroke(); g.beginPath(); g.moveTo(0, i * s / 4); g.lineTo(s, i * s / 4); g.stroke(); }
    g.fillStyle = 'rgba(32,230,255,.8)'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.fillRect(i * s / 4 + 6, j * s / 4 + 6, 4, 4);
  }, 3);
  const stairTex = canvasTex(256, 256, (g, s) => {
    g.fillStyle = '#222b40'; g.fillRect(0, 0, s, s);
    const steps = 8; for (let i = 0; i < steps; i++) { const y0 = (i / steps) * s; g.fillStyle = i % 2 ? '#273148' : '#2d3852'; g.fillRect(0, y0, s, s / steps); g.fillStyle = 'rgba(32,230,255,.9)'; g.fillRect(0, y0 + s / steps - 5, s, 3); }
  });
  const windowTex = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#0a0d18'; g.fillRect(0, 0, w, h);
    for (let y = 6; y < h - 6; y += 14) for (let x = 6; x < w - 6; x += 12) { if (rnd() < 0.55) { const c = [[255, 214, 120], [120, 230, 255], [255, 120, 200], [200, 160, 255]][(rnd() * 4) | 0]; g.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${0.55 + rnd() * 0.45})`; g.fillRect(x, y, 7, 8); } }
  });
  const topMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.5, metalness: 0.45 });
  const stairMat = new THREE.MeshStandardMaterial({ map: stairTex, roughness: 0.55, metalness: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ color: C.steel, roughness: 0.45, metalness: 0.6 });
  const carMat = new THREE.MeshStandardMaterial({ color: 0x1b2236, roughness: 0.28, metalness: 0.7 });
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x0d1220, roughness: 0.6, metalness: 0.3, emissive: 0xffffff, emissiveMap: windowTex, emissiveIntensity: 1.25 });

  // ---------------------------------------------------------------- primitives
  const solidPillar = (x, z, r, h, base, mat, sides = 14) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r, h, sides), mat);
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
      if (alongX) { batchBox(cx, base + ph / 2, cz + side * (width / 2 + 0.2), run, ph, 0.4, C.steelL, { solid: true }); batchBox(cx, base + ph + 0.02, cz + side * (width / 2 + 0.2), run, 0.05, 0.1, side > 0 ? C.magenta : C.cyan, { glow: true }); }
      else { batchBox(cx + side * (width / 2 + 0.2), base + ph / 2, cz, 0.4, ph, run, C.steelL, { solid: true }); batchBox(cx + side * (width / 2 + 0.2), base + ph + 0.02, cz, 0.1, 0.05, run, side > 0 ? C.magenta : C.cyan, { glow: true }); }
    }
    overlayFor(name, minX, maxX, minZ, maxZ);
  }
  function platform(cx, cz, w, d, h, name) {
    batchBox(cx, h / 2, cz, w, h, d, C.steel, { solid: true });
    batchBox(cx, h - 0.05, cz, w + 0.3, 0.12, d + 0.3, C.steelL);
    batchBox(cx, 0.1, cz, w + 0.3, 0.2, d + 0.3, C.steelD);
    for (const s of [-1, 1]) { batchBox(cx, h * 0.6, cz + s * (d / 2 + 0.04), w * 0.8, 0.1, 0.05, s > 0 ? C.cyan : C.orange, { glow: true }); batchBox(cx + s * (w / 2 + 0.04), h * 0.6, cz, 0.05, 0.1, d * 0.8, C.magenta, { glow: true }); }
    topPlane(cx, cz, w - 0.3, d - 0.3, h);
    addFlatZone(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, h);
    overlayFor(name, cx - w / 2 + 0.2, cx + w / 2 - 0.2, cz - d / 2 + 0.2, cz + d / 2 - 0.2);
  }
  const lamp = (x, z, color = C.cyan) => { batchBox(x, 2.0, z, 0.18, 4.0, 0.18, C.steelL); batchBox(x, 4.05, z, 0.5, 0.14, 0.5, color, { glow: true }); };

  // ---------------------------------------------------------------- reactor stage with the spire
  const H1 = 0.9;
  platform(0, 0, 18, 18, H1, 'Reactor stage ink');
  stairs(0, 10.8, 5, 3.6, 0, H1, 'N', 'Stage south stairs ink');
  stairs(0, -10.8, 5, 3.6, 0, H1, 'S', 'Stage north stairs ink');
  stairs(10.8, 0, 5, 3.6, 0, H1, 'W', 'Stage east stairs ink');
  stairs(-10.8, 0, 5, 3.6, 0, H1, 'E', 'Stage west stairs ink');
  solidPillar(0, 0, 1.6, 16, H1, steelMat);
  for (const [y, col, s] of [[H1 + 3, C.cyan, 4.6], [H1 + 6.5, C.magenta, 4.1], [H1 + 10, C.violet, 3.6], [H1 + 13.5, C.cyan, 3.1]]) batchBox(0, y, 0, s, 0.16, s, col, { glow: true });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.1), new THREE.MeshStandardMaterial({ color: 0x9ff7ff, emissive: C.cyan, emissiveIntensity: 1.8, roughness: 0.2 }));
  core.position.set(0, H1 + 17.5, 0); core.scale.y = 1.7; group.add(core);
  for (const s of [-1, 1]) { batchBox(s * 4.6, H1 + 0.5, 0, 0.4, 1.0, 4.0, C.steelL, { solid: true }); batchBox(s * 4.6, H1 + 1.03, 0, 0.12, 0.06, 4.0, C.magenta, { glow: true }); batchBox(0, H1 + 0.5, s * 4.6, 4.0, 1.0, 0.4, C.steelL, { solid: true }); batchBox(0, H1 + 1.03, s * 4.6, 4.0, 0.06, 0.12, C.cyan, { glow: true }); }
  for (const [x, z] of [[-8.4, -8.4], [8.4, 8.4], [-8.4, 8.4], [8.4, -8.4]]) lamp(x, z, C.magenta);

  // ---------------------------------------------------------------- four rooftop pads (ramp faces the centre lane)
  const pad = (cx, cz) => {
    const w = 8, h = 1.5, run = 6;
    platform(cx, cz, w, w, h, `Pad ${cx}/${cz} ink`);
    const east = cx > 0;
    stairs(east ? cx - w / 2 - run / 2 : cx + w / 2 + run / 2, cz, 3.5, run, 0, h, east ? 'E' : 'W', `Pad stairs ${cx}/${cz} ink`);
    batchBox(cx + (east ? 1 : -1) * 2.2, h + 0.6, cz, 2.0, 1.2, 2.0, C.steelL, { solid: true });                // rooftop AC unit
    batchBox(cx + (east ? 1 : -1) * 2.2, h + 1.25, cz, 1.8, 0.08, 1.8, C.violet, { glow: true });
    batchBox(cx + (east ? 1 : -1) * 3.9, h + 3.0, cz, 0.2, 6.0, 5.0, C.glass);                                  // billboard frame (decor, high enough to be out of the way)
    batchBox(cx + (east ? 1 : -1) * 3.78, h + 4.2, cz, 0.06, 3.0, 4.4, east ? C.magenta : C.cyan, { glow: true });
  };
  for (const [x, z] of [[24, 14], [-24, -14], [24, -14], [-24, 14]]) pad(x, z);
  // two parking decks (ramp faces the centre)
  const deck = (cx, cz) => {
    const w = 9, d = 6, h = 1.8, run = 7, east = cx > 0;
    platform(cx, cz, w, d, h, `Deck ${cx}/${cz} ink`);
    stairs(east ? cx - w / 2 - run / 2 : cx + w / 2 + run / 2, cz, 3.5, run, 0, h, east ? 'E' : 'W', `Deck stairs ${cx}/${cz} ink`);
    batchBox(cx, h + 0.5, cz + (cz > 0 ? 2.6 : -2.6), w - 0.6, 1.0, 0.4, C.steelL, { solid: true });          // roof-edge barrier
    batchBox(cx, h + 1.03, cz + (cz > 0 ? 2.6 : -2.6), w - 0.6, 0.06, 0.12, C.lime, { glow: true });
  };
  deck(27, 25); deck(-27, -25);

  // ---------------------------------------------------------------- street blocks, cars, holo-barriers
  const both = (fn) => (x, z, ...rest) => { fn(x, z, ...rest); fn(-x, -z, ...rest); };
  const block = both((x, z, w, d, h) => {
    batchBox(x, h / 2, z, w, h, d, C.steelD, { solid: true });
    batchBox(x, h + 0.08, z, w + 0.2, 0.16, d + 0.2, C.steelL);
    batchBox(x, h * 0.45, z + (d / 2 + 0.03), w * 0.8, 0.12, 0.05, C.cyan, { glow: true });
    batchBox(x, h * 0.7, z - (d / 2 + 0.03), w * 0.8, 0.12, 0.05, C.magenta, { glow: true });
  });
  block(-12, 19, 8, 4.5, 4.2); block(11, 19, 4.5, 6, 4.2); block(-30, 4, 4, 9, 3.6);
  const car = both((x, z, w, d) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, d), carMat); m.position.set(x, 0.65, z); m.castShadow = true; m.receiveShadow = true; m.layers.enable(1); group.add(m);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w * (w > d ? 0.5 : 0.85), 0.5, d * (w > d ? 0.85 : 0.5)), carMat); roof.position.set(x, 1.45, z); roof.castShadow = true; group.add(roof);
    solidBounds.push({ x, z, minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, minY: 0.1, maxY: 1.7 });
    batchBox(x, 0.2, z, w + 0.06, 0.06, d + 0.06, C.cyan, { glow: true });
  });
  car(-7, 14.5, 1.7, 4.2); car(21, 5, 4.2, 1.7); car(-20, -12, 4.2, 1.7);
  for (const sign of [1, -1]) {
    const accent = sign > 0 ? C.cyan : C.orange;
    for (const x of [-17, -10.5, 10.5, 17]) { batchBox(x, 0.55, sign * (SPAWN_Z - 4.2), 3.6, 1.1, 0.8, C.steelL, { solid: true }); batchBox(x, 1.13, sign * (SPAWN_Z - 4.2), 3.7, 0.06, 0.9, accent, { glow: true }); }
    for (const x of [-12, 12]) lamp(x, sign * (HALF - 2.2), accent);
    batchBox(0, 4.6, sign * (HALF - 1.0), 22, 1.4, 0.3, C.glass); batchBox(0, 4.6, sign * (HALF - 1.16), 21.4, 1.0, 0.06, accent, { glow: true });   // spawn sign
  }
  // boundary: dark panel wall with neon strips
  for (const z of [-HALF - 0.6, HALF + 0.6]) { batchBox(0, 1.6, z, ARENA + 3, 3.2, 1.0, C.steelD, { solid: true }); batchBox(0, 3.0, z + (z > 0 ? -0.52 : 0.52), ARENA, 0.12, 0.05, C.violet, { glow: true }); batchBox(0, 1.2, z + (z > 0 ? -0.52 : 0.52), ARENA, 0.08, 0.05, C.cyan, { glow: true }); }
  for (const x of [-HALF - 0.6, HALF + 0.6]) { batchBox(x, 1.6, 0, 1.0, 3.2, ARENA + 1, C.steelD, { solid: true }); batchBox(x + (x > 0 ? -0.52 : 0.52), 3.0, 0, 0.05, 0.12, ARENA, C.magenta, { glow: true }); batchBox(x + (x > 0 ? -0.52 : 0.52), 1.2, 0, 0.05, 0.08, ARENA, C.cyan, { glow: true }); }
  for (const [x, z] of [[-22, 30], [22, -30], [-30, -8], [30, 8], [-6, -30], [6, 30]]) lamp(x, z, rnd() < 0.5 ? C.cyan : C.magenta);

  // ---------------------------------------------------------------- skyline: lit towers around the arena + billboards (decor only)
  const towers = [];
  for (let i = 0; i < 64; i++) {
    const side = i % 4, t = (rnd() - 0.5) * (ARENA + 40), off = HALF + 6 + rnd() * 20;
    const x = side < 2 ? t : (side === 2 ? -off : off), z = side < 2 ? (side === 0 ? -off : off) : t;
    towers.push([x, z, 5 + rnd() * 8, 16 + rnd() * 46, 5 + rnd() * 8]);
  }
  const towerMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), towerMat, towers.length);
  const dummy = new THREE.Object3D();
  towers.forEach(([x, z, w, h, d], i) => { dummy.position.set(x, h / 2, z); dummy.scale.set(w, h, d); dummy.updateMatrix(); towerMesh.setMatrixAt(i, dummy.matrix); });
  group.add(towerMesh);
  const boardTex = (text, color) => canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#080b16'; g.fillRect(0, 0, w, h); g.strokeStyle = color; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = color; g.font = '900 96px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4); });
  [['NEON', '#20e6ff', -1, 0], ['SPLAT', '#ff3fb4', 1, 0], ['CITY', '#b4ff4f', 0, -1], ['TINT3D', '#ff835d', 0, 1]].forEach(([text, color, sx, sz]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), new THREE.MeshBasicMaterial({ map: boardTex(text, color), toneMapped: false }));
    m.position.set(sx * (HALF + 5.5), 16, sz * (HALF + 5.5)); m.lookAt(0, 8, 0); group.add(m);
  });

  flushBatches();

  // ---------------------------------------------------------------- floor artwork (1024 px canvas, z grows downwards)
  const S = 1024 / ARENA;
  const X = (x) => (x + HALF) * S, Z = (z) => (z + HALF) * S;
  function drawBase(ctx) {
    const r = mulberry(77);
    ctx.save();
    ctx.fillStyle = '#0f1320'; ctx.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 6000; i++) { const v = 18 + ((r() * 26) | 0); ctx.fillStyle = `rgba(${v},${v + 4},${v + 14},${0.2 + r() * 0.3})`; ctx.fillRect(r() * 1024, r() * 1024, 1 + r() * 5, 1 + r() * 3); }
    ctx.strokeStyle = 'rgba(60,80,120,.22)'; ctx.lineWidth = 1; for (let g = 0; g <= ARENA; g += 4) { ctx.beginPath(); ctx.moveTo(X(-HALF + g), 0); ctx.lineTo(X(-HALF + g), 1024); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, Z(-HALF + g)); ctx.lineTo(1024, Z(-HALF + g)); ctx.stroke(); }
    const dashed = (x0, z0, x1, z1, color, width) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash([22, 16]); ctx.beginPath(); ctx.moveTo(X(x0), Z(z0)); ctx.lineTo(X(x1), Z(z1)); ctx.stroke(); ctx.setLineDash([]); };
    const line = (x0, z0, x1, z1, color, width, glow) => { ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = glow; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(X(x0), Z(z0)); ctx.lineTo(X(x1), Z(z1)); ctx.stroke(); ctx.restore(); };
    dashed(0, -HALF, 0, HALF, '#20e6ff', 5); dashed(-HALF, 0, HALF, 0, '#ff3fb4', 5);                              // centre lane lines
    for (const o of [-3.4, 3.4]) { line(o, -HALF, o, HALF, 'rgba(142,92,255,.8)', 3, 10); line(-HALF, o, HALF, o, 'rgba(142,92,255,.8)', 3, 10); }
    for (const z of [-17, 17]) { line(-HALF, z, HALF, z, 'rgba(32,230,255,.35)', 2, 6); }
    for (const sign of [1, -1]) {                                                                                  // spawn plazas
      const colr = sign > 0 ? '#20e6ff' : '#ff835d';
      ctx.fillStyle = 'rgba(30,40,64,.9)'; ctx.fillRect(X(-13), Z(sign * SPAWN_Z - 6), 26 * S, 12 * S);
      ctx.save(); ctx.shadowColor = colr; ctx.shadowBlur = 16; ctx.strokeStyle = colr; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(X(0), Z(sign * SPAWN_Z), 3.6 * S, 0, 7); ctx.stroke(); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X(0), Z(sign * SPAWN_Z), 2.2 * S, 0, 7); ctx.stroke(); ctx.strokeRect(X(-13), Z(sign * SPAWN_Z - 6), 26 * S, 12 * S); ctx.restore();
      for (let k = -5; k <= 5; k++) { ctx.fillStyle = 'rgba(230,240,255,.55)'; ctx.fillRect(X(k * 2.2 - 0.5), Z(sign * (SPAWN_Z - 9.5)), 1.0 * S, 2.6 * S); }  // crosswalk
    }
    ctx.save(); ctx.shadowColor = '#8e5cff'; ctx.shadowBlur = 14; ctx.strokeStyle = '#8e5cff'; ctx.lineWidth = 5; ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; const x = X(0) + Math.cos(a) * 15 * S, y = Z(0) + Math.sin(a) * 15 * S; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); ctx.stroke(); ctx.restore();   // hex ring round the stage
    for (const [x, z] of [[24, 14], [-24, -14], [24, -14], [-24, 14], [27, 25], [-27, -25]]) { ctx.save(); ctx.shadowColor = '#ff3fb4'; ctx.shadowBlur = 10; ctx.strokeStyle = 'rgba(255,63,180,.8)'; ctx.lineWidth = 3; ctx.strokeRect(X(x - 6), Z(z - 6), 12 * S, 12 * S); ctx.restore(); }
    for (let i = 0; i < 90; i++) { ctx.fillStyle = `rgba(${r() < 0.5 ? '32,230,255' : '255,63,180'},${0.05 + r() * 0.1})`; ctx.beginPath(); ctx.ellipse(r() * 1024, r() * 1024, 8 + r() * 28, 4 + r() * 12, r() * 3, 0, 7); ctx.fill(); }    // neon puddle glow
    ctx.restore();
  }
  function drawSky(ctx, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#04020d'); g.addColorStop(0.35, '#150a35'); g.addColorStop(0.62, '#3b1458'); g.addColorStop(0.78, '#b2386f'); g.addColorStop(0.9, '#ff8a5c'); g.addColorStop(1, '#2a1030');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const r = mulberry(11);
    for (let i = 0; i < 220; i++) { ctx.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.7})`; const y = r() * H * 0.6; ctx.fillRect(r() * W, y, 1 + r() * 1.5, 1 + r() * 1.5); }
    ctx.fillStyle = 'rgba(160,140,255,.12)'; for (let i = 0; i < 5; i++) { const x = r() * W; ctx.beginPath(); ctx.moveTo(x, H * 0.8); ctx.lineTo(x + 30, H * 0.8); ctx.lineTo(x + 130 + r() * 80, 0); ctx.lineTo(x + 100 + r() * 80, 0); ctx.closePath(); ctx.fill(); }   // searchlights
    ctx.fillStyle = '#0a0716'; ctx.beginPath(); ctx.moveTo(0, H); let x = 0; while (x < W) { const w = 14 + r() * 42, h = 30 + r() * 120; ctx.lineTo(x, H * 0.86 - h * 0.45); ctx.lineTo(x + w, H * 0.86 - h * 0.45); x += w; } ctx.lineTo(W, H); ctx.fill();
    ctx.fillStyle = 'rgba(255,200,120,.8)'; for (let i = 0; i < 260; i++) ctx.fillRect(r() * W, H * 0.7 + r() * H * 0.28, 2, 2);
  }
  const look = {
    background: 0x140b2e, fog: { color: 0x1a0f3a, near: 36, far: 120 },
    sun: { color: 0x9db8ff, intensity: 1.15 }, hemi: { sky: 0x6a56c8, ground: 0x140a28, intensity: 1.0 },
    fill: 0x28d8ff, warm: 0xff3fa8, rim: 0x8e5cff
  };
  return { name: NEON_NAME, group, drawBase, drawSky, look, core };
}
