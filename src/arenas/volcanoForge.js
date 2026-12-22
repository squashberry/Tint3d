// VOLCANO FORGE — fifth multiplayer paint arena (76 x 76 m, same spawn lines as the other arenas).
//
// A basalt foundry at the foot of a volcano: a raised forge platform with a glowing furnace and chimney in the middle,
// four foundry pads with cranes and crucibles, obsidian shards, crate stacks, slag pots and boulders for cover, steel
// gates with anvil benches behind each spawn, lava streams drawn into the floor (decor only, they do not hurt) and a ring
// of glowing volcano cones outside. Point-symmetric ((x,z) -> (-x,-z)). Ink lands on the floor and on every raised
// surface (walkable overlays), exactly like the harbour.

import * as THREE from 'three';

export const VOLCANO_NAME = 'VOLCANO FORGE';
const mulberry = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

const C = { basalt: 0x3a3532, basaltD: 0x211d1b, basaltL: 0x5b524d, steel: 0x59616b, steelD: 0x30363d, obsidian: 0x15121c, lava: 0xff5a1f, amber: 0xffb43a, ember: 0xff7a2f, cyan: 0x20d8e9, orange: 0xff835d, rust: 0x8a4a2c, crate: 0x7a5636 };

export function buildVolcanoForge(api) {
  const { scene, HALF, ARENA, SPAWN_Z, solidBounds, batchBox, flushBatches, addFlatZone, addRampZone, overlayFor, makeApproachWedge, anisotropy = 4 } = api;
  const rnd = mulberry(6060);
  const group = new THREE.Group();
  group.name = 'volcanoForge';
  scene.add(group);

  // ---------------------------------------------------------------- textures + materials
  const canvasTex = (size, draw, repeat) => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (repeat) t.repeat.set(repeat, repeat); return t; };
  const plateTex = canvasTex(256, (g, s) => {
    g.fillStyle = '#2a2523'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 600; i++) { const v = 30 + ((rnd() * 40) | 0); g.fillStyle = `rgba(${v + 8},${v},${v - 4},${0.2 + rnd() * 0.3})`; g.fillRect(rnd() * s, rnd() * s, 2 + rnd() * 9, 2 + rnd() * 9); }
    g.strokeStyle = 'rgba(10,8,8,.8)'; g.lineWidth = 4; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * s / 4, 0); g.lineTo(i * s / 4, s); g.stroke(); g.beginPath(); g.moveTo(0, i * s / 4); g.lineTo(s, i * s / 4); g.stroke(); }
    for (let i = 0; i < 30; i++) { g.strokeStyle = `rgba(255,${90 + rnd() * 70},30,${0.25 + rnd() * 0.4})`; g.lineWidth = 1.5; g.beginPath(); const x = rnd() * s, y = rnd() * s; g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 40, y + (rnd() - 0.5) * 40); g.stroke(); }
  }, 3);
  const stairTex = canvasTex(256, (g, s) => {
    g.fillStyle = '#2d2826'; g.fillRect(0, 0, s, s);
    const steps = 8; for (let i = 0; i < steps; i++) { const y0 = (i / steps) * s; g.fillStyle = i % 2 ? '#332d2a' : '#3a3431'; g.fillRect(0, y0, s, s / steps); g.fillStyle = 'rgba(255,140,50,.85)'; g.fillRect(0, y0 + s / steps - 5, s, 3); }
  });
  const topMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.78, metalness: 0.15 });
  const stairMat = new THREE.MeshStandardMaterial({ map: stairTex, roughness: 0.8, metalness: 0.12 });
  const basaltMat = new THREE.MeshStandardMaterial({ color: C.basalt, roughness: 0.95, flatShading: true });
  const steelMat = new THREE.MeshStandardMaterial({ color: C.steel, roughness: 0.4, metalness: 0.7 });
  const obsidianMat = new THREE.MeshStandardMaterial({ color: C.obsidian, roughness: 0.15, metalness: 0.5, flatShading: true });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x2c2724, roughness: 1, flatShading: true });
  const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff6a22, toneMapped: false });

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
      if (alongX) { batchBox(cx, base + ph / 2, cz + side * (width / 2 + 0.2), run, ph, 0.4, C.steelD, { solid: true }); batchBox(cx, base + ph + 0.02, cz + side * (width / 2 + 0.2), run, 0.06, 0.12, C.lava, { glow: true }); }
      else { batchBox(cx + side * (width / 2 + 0.2), base + ph / 2, cz, 0.4, ph, run, C.steelD, { solid: true }); batchBox(cx + side * (width / 2 + 0.2), base + ph + 0.02, cz, 0.12, 0.06, run, C.lava, { glow: true }); }
    }
    overlayFor(name, minX, maxX, minZ, maxZ);
  }
  function platform(cx, cz, w, d, h, name) {
    batchBox(cx, h / 2, cz, w, h, d, C.basalt, { solid: true });
    batchBox(cx, h - 0.06, cz, w + 0.34, 0.14, d + 0.34, C.steel);
    batchBox(cx, 0.15, cz, w + 0.36, 0.3, d + 0.36, C.basaltD);
    for (const s of [-1, 1]) { batchBox(cx, h * 0.5, cz + s * (d / 2 + 0.04), w * 0.8, 0.12, 0.05, C.lava, { glow: true }); batchBox(cx + s * (w / 2 + 0.04), h * 0.5, cz, 0.05, 0.12, d * 0.8, C.amber, { glow: true }); }
    topPlane(cx, cz, w - 0.3, d - 0.3, h);
    addFlatZone(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, h);
    overlayFor(name, cx - w / 2 + 0.2, cx + w / 2 - 0.2, cz - d / 2 + 0.2, cz + d / 2 - 0.2);
  }
  const slagPot = (x, y, z) => { batchBox(x, y + 0.5, z, 1.2, 1.0, 1.2, C.steelD); batchBox(x, y + 1.02, z, 0.9, 0.06, 0.9, C.lava, { glow: true }); };
  const chain = (x, y, z, len) => batchBox(x, y - len / 2, z, 0.08, len, 0.08, C.steel);

  // ---------------------------------------------------------------- the forge: platform, furnace, chimney, anvils
  const FH = 1.2;
  platform(0, 0, 16, 16, FH, 'Forge platform ink');
  stairs(0, 10.4, 5, 4.8, 0, FH, 'N', 'Forge south stairs ink');
  stairs(0, -10.4, 5, 4.8, 0, FH, 'S', 'Forge north stairs ink');
  stairs(10.4, 0, 5, 4.8, 0, FH, 'W', 'Forge east stairs ink');
  stairs(-10.4, 0, 5, 4.8, 0, FH, 'E', 'Forge west stairs ink');
  batchBox(0, FH + 2, 0, 5, 4, 5, C.steelD, { solid: true });                          // furnace
  batchBox(0, FH + 4.1, 0, 5.4, 0.3, 5.4, C.steel);
  for (const s of [-1, 1]) { batchBox(s * 2.53, FH + 1.3, 0, 0.06, 1.5, 2.4, C.lava, { glow: true }); batchBox(0, FH + 1.3, s * 2.53, 2.4, 1.5, 0.06, C.amber, { glow: true }); }
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 11, 10), steelMat); chimney.position.set(0, FH + 4.3 + 5.5, 0); chimney.castShadow = true; group.add(chimney);
  const glowTop = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.3, 10), lavaMat); glowTop.position.set(0, FH + 4.3 + 11.1, 0); group.add(glowTop);
  for (const [x, z] of [[-4.8, -4.8], [4.8, 4.8], [-4.8, 4.8], [4.8, -4.8]]) {         // anvils
    batchBox(x, FH + 0.35, z, 1.6, 0.7, 1.0, C.steel, { solid: true }); batchBox(x, FH + 0.8, z, 2.0, 0.2, 0.8, C.steelD, { solid: true }); batchBox(x, FH + 0.92, z, 1.6, 0.05, 0.5, C.ember, { glow: true });
  }
  for (const [x, z] of [[-9.8, -9.8], [9.8, 9.8], [-9.8, 9.8], [9.8, -9.8]]) slagPot(x, 0, z);

  // ---------------------------------------------------------------- four foundry pads with cranes (stairs face the centre lane)
  const pad = (cx, cz) => {
    const w = 8, h = 1.5, run = 6, east = cx > 0, inner = east ? -1 : 1;
    platform(cx, cz, w, w, h, `Foundry pad ${cx}/${cz} ink`);
    stairs(east ? cx - w / 2 - run / 2 : cx + w / 2 + run / 2, cz, 3.5, run, 0, h, east ? 'E' : 'W', `Foundry stairs ${cx}/${cz} ink`);
    for (const s of [-1, 1]) { batchBox(cx, h + 0.45, cz + s * 3.7, w - 0.2, 0.9, 0.4, C.steelD, { solid: true }); batchBox(cx, h + 0.92, cz + s * 3.7, w, 0.06, 0.12, C.amber, { glow: true }); }
    batchBox(cx - inner * 3.7, h + 0.45, cz, 0.4, 0.9, w - 0.2, C.steelD, { solid: true }); batchBox(cx - inner * 3.7, h + 0.92, cz, 0.12, 0.06, w, C.amber, { glow: true });
    for (const s of [-1, 1]) batchBox(cx + inner * 3.7, h + 0.45, cz + s * 2.6, 0.4, 0.9, 1.6, C.steelD, { solid: true });
    solidPillar(cx - inner * 1.0, cz, 0.8, 1.1, h, steelMat, 10);                                               // crucible
    batchBox(cx - inner * 1.0, h + 1.12, cz, 1.2, 0.06, 1.2, C.lava, { glow: true });
    batchBox(cx - inner * 3.4, h + 4.5, cz - 3.4, 0.5, 9, 0.5, C.steelD);                                        // crane mast + jib (decor, out of the way)
    batchBox(cx - inner * 0.7, h + 8.8, cz - 3.4, 6.5, 0.4, 0.4, C.steel); chain(cx - inner * 0.7, h + 8.6, cz - 3.4, 3.6); batchBox(cx - inner * 0.7, h + 4.7, cz - 3.4, 0.8, 0.5, 0.8, C.rust);
  };
  for (const [x, z] of [[24, 14], [-24, -14], [24, -14], [-24, 14]]) pad(x, z);

  // ---------------------------------------------------------------- cover: obsidian shards, crate stacks, boulders, slag pots, anvil benches
  const both = (fn) => (x, z, ...rest) => { fn(x, z, ...rest); fn(-x, -z, ...rest); };
  const shard = both((x, z, w, d, h) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), obsidianMat); m.position.set(x, h / 2, z); m.castShadow = true; m.receiveShadow = true; m.layers.enable(1); group.add(m);
    solidBounds.push({ x, z, minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, minY: 0, maxY: h });
    batchBox(x, h + 0.05, z, w + 0.1, 0.1, d + 0.1, C.lava, { glow: true });
  });
  shard(-12, 19, 6, 1.0, 2.6); shard(12, 19, 1.0, 5, 2.6); shard(-28, 3, 1.0, 8, 2.6); shard(-20, -9, 5, 1.0, 2.4); shard(-6, 14, 1.0, 3.2, 1.8);
  const crates = both((x, z) => { batchBox(x, 0.75, z, 2.0, 1.5, 2.0, C.crate, { solid: true }); batchBox(x, 2.1, z, 1.3, 1.2, 1.3, C.rust, { solid: true }); batchBox(x, 0.2, z + 1.02, 1.6, 0.1, 0.04, C.amber, { glow: true }); });
  crates(-16, 10);
  const boulder = both((x, z, r, h) => { solidPillar(x, z, r, h, 0, rockMat, 7); batchBox(x, h + 0.02, z, r * 0.9, 0.06, r * 0.9, C.ember, { glow: true }); });
  for (const [x, z, r, h] of [[-31, -12, 2.0, 1.4], [15, 29, 1.6, 1.2], [8, 13, 1.4, 1.0]]) boulder(x, z, r, h);
  const pot = both((x, z) => { solidPillar(x, z, 0.8, 1.1, 0, steelMat, 10); batchBox(x, 1.13, z, 1.0, 0.06, 1.0, C.lava, { glow: true }); });
  pot(21, 5); pot(-31, 20);
  for (const sign of [1, -1]) {
    const back = sign * (HALF - 1.6), accent = sign > 0 ? C.cyan : C.orange;
    for (const x of [-8, 8]) { solidPillar(x, back, 0.9, 5.2, 0, steelMat, 10); batchBox(x, 4.0, back - sign * 0.95, 1.4, 0.2, 0.06, accent, { glow: true }); slagPot(x + (x > 0 ? -1.6 : 1.6), 0, back - sign * 0.6); }
    batchBox(0, 5.2, back, 18, 0.7, 1.2, C.steelD); batchBox(0, 5.65, back, 18.6, 0.25, 1.5, C.steel); batchBox(0, 4.78, back - sign * 0.62, 14, 0.12, 0.06, accent, { glow: true });
    for (const cx of [-8, 8]) chain(cx * 0.5, 4.85, back, 1.6);
    for (const x of [-17, -10.5, 10.5, 17]) { batchBox(x, 0.5, sign * (SPAWN_Z - 4.2), 3.6, 1.0, 0.9, C.steel, { solid: true }); batchBox(x, 1.02, sign * (SPAWN_Z - 4.2), 3.7, 0.06, 0.4, accent, { glow: true }); }
  }
  for (const z of [-HALF - 0.6, HALF + 0.6]) { batchBox(0, 1.7, z, ARENA + 3, 3.4, 1.0, C.basaltD, { solid: true }); batchBox(0, 3.45, z, ARENA + 3.2, 0.2, 1.2, C.steelD); batchBox(0, 1.2, z + (z > 0 ? -0.52 : 0.52), ARENA, 0.1, 0.05, C.lava, { glow: true }); }
  for (const x of [-HALF - 0.6, HALF + 0.6]) { batchBox(x, 1.7, 0, 1.0, 3.4, ARENA + 1, C.basaltD, { solid: true }); batchBox(x, 3.45, 0, 1.2, 0.2, ARENA + 1, C.steelD); batchBox(x + (x > 0 ? -0.52 : 0.52), 1.2, 0, 0.05, 0.1, ARENA, C.lava, { glow: true }); }

  // ---------------------------------------------------------------- volcano cones with glowing craters, ash rocks (decor only)
  const coneGeo = new THREE.ConeGeometry(1, 1, 8);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0x2a2320, roughness: 1, flatShading: true });
  const cones = [[-78, -62, 34, 70], [-15, -96, 40, 84], [48, -84, 34, 66], [88, -18, 36, 74], [82, 52, 32, 62], [30, 94, 40, 80], [-42, 88, 34, 66], [-90, 24, 36, 72]];
  cones.forEach(([x, z, r, h]) => {
    const m = new THREE.Mesh(coneGeo, coneMat); m.position.set(x, h / 2 - 4, z); m.scale.set(r, h, r); group.add(m);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 10), lavaMat); c.position.set(x, h - 4.2, z); c.scale.set(r * 0.28, 1, r * 0.28); group.add(c);
  });
  const rocks = [];
  for (let i = 0; i < 90; i++) { const side = i % 4, t = (rnd() - 0.5) * (ARENA + 20), off = HALF + 2.5 + rnd() * 12, s = 1 + rnd() * 2.4; const x = side < 2 ? t : (side === 2 ? -off : off), z = side < 2 ? (side === 0 ? -off : off) : t; rocks.push([x, z, s]); }
  const rockMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), rockMat, rocks.length);
  const dummy = new THREE.Object3D();
  rocks.forEach(([x, z, s], i) => { dummy.position.set(x, s * 0.5, z); dummy.scale.set(s, s * 0.8, s); dummy.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); dummy.updateMatrix(); rockMesh.setMatrixAt(i, dummy.matrix); });
  group.add(rockMesh);

  flushBatches();

  // ---------------------------------------------------------------- floor artwork (1024 px canvas, z grows downwards)
  const S = 1024 / ARENA;
  const X = (x) => (x + HALF) * S, Z = (z) => (z + HALF) * S;
  function drawBase(ctx) {
    const r = mulberry(33);
    ctx.save();
    ctx.fillStyle = '#1b1614'; ctx.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 6000; i++) { const v = 24 + ((r() * 34) | 0); ctx.fillStyle = `rgba(${v + 10},${v + 3},${v},${0.18 + r() * 0.3})`; ctx.beginPath(); ctx.ellipse(r() * 1024, r() * 1024, 2 + r() * 10, 1.5 + r() * 5, r() * 3, 0, 7); ctx.fill(); }
    const lava = (pts, w) => { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; for (const [lw, col, blur] of [[w * 1.5, 'rgba(120,28,8,.9)', 18], [w, '#ff5a1f', 22], [w * 0.55, '#ffb43a', 10], [w * 0.22, '#fff0b0', 4]]) { ctx.save(); ctx.shadowColor = '#ff6a22'; ctx.shadowBlur = blur; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); pts.forEach(([x, z], i) => (i ? ctx.lineTo(X(x), Z(z)) : ctx.moveTo(X(x), Z(z)))); ctx.stroke(); ctx.restore(); } };
    lava([[-HALF, -24], [-26, -26], [-12, -22], [4, -27], [22, -23], [HALF, -26]], 30);                // two lava streams crossing the flanks (decor)
    lava([[-HALF, 24], [-22, 26], [-4, 22], [12, 27], [26, 23], [HALF, 26]], 30);
    for (let i = 0; i < 160; i++) { ctx.fillStyle = `rgba(20,14,12,${0.25 + r() * 0.35})`; ctx.beginPath(); ctx.ellipse(r() * 1024, r() * 1024, 4 + r() * 14, 2 + r() * 6, r() * 3, 0, 7); ctx.fill(); }   // crust
    const paving = (cx, cz, w, d, tile, fill) => { ctx.fillStyle = fill; ctx.fillRect(X(cx - w / 2), Z(cz - d / 2), w * S, d * S); ctx.strokeStyle = 'rgba(8,6,6,.75)'; ctx.lineWidth = 2; for (let u = 0; u <= w; u += tile) { ctx.beginPath(); ctx.moveTo(X(cx - w / 2 + u), Z(cz - d / 2)); ctx.lineTo(X(cx - w / 2 + u), Z(cz + d / 2)); ctx.stroke(); } for (let v = 0; v <= d; v += tile) { ctx.beginPath(); ctx.moveTo(X(cx - w / 2), Z(cz - d / 2 + v)); ctx.lineTo(X(cx + w / 2), Z(cz - d / 2 + v)); ctx.stroke(); } };
    paving(0, 0, 5.8, 74, 2, '#383230'); paving(0, 0, 74, 5.8, 2, '#383230');
    ctx.save(); ctx.shadowColor = '#ff5a1f'; ctx.shadowBlur = 14; ctx.strokeStyle = '#ff7a2f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(X(0), Z(0), 14.5 * S, 0, 7); ctx.stroke(); ctx.restore();
    for (const sign of [1, -1]) {                                                         // spawn plazas (steel plates)
      paving(0, sign * SPAWN_Z, 26, 12, 2, '#4b525b'); const colr = sign > 0 ? '#20d8e9' : '#ff835d';
      ctx.save(); ctx.shadowColor = colr; ctx.shadowBlur = 14; ctx.strokeStyle = colr; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(X(0), Z(sign * SPAWN_Z), 3.6 * S, 0, 7); ctx.stroke(); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X(0), Z(sign * SPAWN_Z), 2.2 * S, 0, 7); ctx.stroke(); ctx.restore();
      ctx.strokeStyle = colr; ctx.lineWidth = 3; for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(X(0) + Math.cos(a) * 2.2 * S, Z(sign * SPAWN_Z) + Math.sin(a) * 2.2 * S); ctx.lineTo(X(0) + Math.cos(a) * 3.6 * S, Z(sign * SPAWN_Z) + Math.sin(a) * 3.6 * S); ctx.stroke(); }
    }
    for (const [x, z] of [[24, 14], [-24, -14], [24, -14], [-24, 14]]) paving(x, z, 9.4, 9.4, 2.3, '#3b3532');
    for (let i = 0; i < 700; i++) { ctx.fillStyle = `rgba(255,${100 + r() * 100},30,${0.15 + r() * 0.5})`; ctx.fillRect(r() * 1024, r() * 1024, 1 + r() * 2.5, 1 + r() * 2.5); }   // embers
    ctx.restore();
  }
  function drawSky(ctx, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#120807'); g.addColorStop(0.35, '#3a1410'); g.addColorStop(0.62, '#8a2c14'); g.addColorStop(0.8, '#e0661f'); g.addColorStop(0.92, '#ffb04a'); g.addColorStop(1, '#3a1a10');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const r = mulberry(44);
    for (let i = 0; i < 26; i++) { const x = r() * W, y = H * (0.08 + r() * 0.5), w = 70 + r() * 170; ctx.fillStyle = `rgba(30,18,16,${0.3 + r() * 0.35})`; ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.18, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#1a0d0a'; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * 0.82); for (let x = 0; x <= W; x += 20) { const peak = Math.abs(Math.sin(x * 0.011)) * 90 + Math.abs(Math.sin(x * 0.037 + 1)) * 30; ctx.lineTo(x, H * 0.84 - peak); } ctx.lineTo(W, H); ctx.fill();
    const gl = ctx.createLinearGradient(0, H * 0.66, 0, H * 0.86); gl.addColorStop(0, 'rgba(255,120,40,0)'); gl.addColorStop(1, 'rgba(255,120,40,.55)'); ctx.fillStyle = gl; ctx.fillRect(0, H * 0.66, W, H * 0.2);
    for (let i = 0; i < 160; i++) { ctx.fillStyle = `rgba(255,${120 + r() * 100},40,${0.3 + r() * 0.6})`; ctx.fillRect(r() * W, H * 0.2 + r() * H * 0.6, 2, 2); }
  }
  const look = {
    background: 0x2a1410, fog: { color: 0x3a1c14, near: 34, far: 118 },
    sun: { color: 0xff9a62, intensity: 1.5 }, hemi: { sky: 0xff8a5a, ground: 0x2a0f0a, intensity: 0.95 },
    fill: 0xff6a2a, warm: 0xff3a18, rim: 0xffb04a
  };
  return { name: VOLCANO_NAME, group, drawBase, drawSky, look };
}
