// Battle-royale rules, weapons, items, enemies and vehicles. Pure data — no THREE.

export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
export const RARITY_COLOR = ['#b7bec7', '#3ddc84', '#4aa8ff', '#b45cff', '#ffb42e'];
export const RARITY_MULT = [1, 1.1, 1.22, 1.36, 1.55];
export const RARITY_W = [52, 26, 13, 7, 2];

export const MAX_HP = 150; // longer life than the 100 hp multiplayer arena
export const MAX_SHIELD = 100;

export const WEAPONS = {
  pistol: { name: 'Splat Pistol', ammo: 'light', dmg: 16, rate: 0.33, mag: 12, reload: 1.4, range: 80, spread: 0.01, pellets: 1, auto: false, head: 1.8, ideal: 22, value: 30, w: 18 },
  smg: { name: 'Stream SMG', ammo: 'light', dmg: 9, rate: 0.09, mag: 30, reload: 1.9, range: 62, spread: 0.032, pellets: 1, auto: true, head: 1.6, ideal: 16, value: 55, w: 20 },
  rifle: { name: 'Pulse Rifle', ammo: 'heavy', dmg: 19, rate: 0.14, mag: 30, reload: 2.2, range: 135, spread: 0.018, pellets: 1, auto: true, head: 1.8, ideal: 38, value: 80, w: 24 },
  shotgun: { name: 'Scatter Cannon', ammo: 'shells', dmg: 7.5, rate: 0.85, mag: 6, reload: 2.7, range: 34, spread: 0.085, pellets: 10, auto: false, head: 1.5, ideal: 8, value: 70, w: 16 },
  sniper: { name: 'Rail Lance', ammo: 'heavy', dmg: 72, rate: 1.4, mag: 5, reload: 3.0, range: 340, spread: 0.0015, pellets: 1, auto: false, head: 2.2, ideal: 110, value: 110, w: 8 },
  launcher: { name: 'Blast Tube', ammo: 'rockets', dmg: 85, splash: 6.5, rate: 1.5, mag: 1, reload: 3.2, range: 220, spread: 0.004, pellets: 1, auto: false, head: 1, ideal: 45, projSpeed: 58, value: 120, w: 4 }
};
export const AMMO = {
  light: { name: 'Light Cells', stack: 60, max: 300 },
  heavy: { name: 'Heavy Cells', stack: 30, max: 150 },
  shells: { name: 'Shells', stack: 10, max: 48 },
  rockets: { name: 'Rockets', stack: 2, max: 12 }
};
export const HEALS = {
  bandage: { name: 'Ink Bandage', hp: 15, cap: 75, time: 3.0, value: 10, max: 15 },
  medkit: { name: 'Med Pod', hp: 150, cap: 150, time: 6.0, value: 45, max: 3 },
  miniShield: { name: 'Mini Shield', shield: 25, cap: 50, time: 2.4, value: 25, max: 6 },
  bigShield: { name: 'Big Shield', shield: 50, cap: 100, time: 4.2, value: 55, max: 3 },
  slurp: { name: 'Slurp Jelly', hp: 40, shield: 40, cap: 100, time: 5.0, value: 80, max: 3 }
};

export const ZOMBIES = {
  walker: { name: 'Walker', hp: 70, speed: 3.1, dmg: 12, rate: 0.9, aggro: 26, coins: [4, 12] },
  runner: { name: 'Runner', hp: 45, speed: 6.0, dmg: 9, rate: 0.6, aggro: 34, coins: [6, 16] },
  brute: { name: 'Brute', hp: 260, speed: 3.6, dmg: 30, rate: 1.4, aggro: 30, coins: [20, 45] }
};
export const PLANTS = {
  snapper: { name: 'Snapper Plant', hp: 130, melee: 4.6, dmg: 28, rate: 1.1, range: 4.6 },
  spitter: { name: 'Spitter Plant', hp: 95, melee: 0, dmg: 13, rate: 1.5, range: 26, projSpeed: 22 }
};
// infestation zones: [poi id, radius, walkers, runners, brutes, snappers, spitters]
export const ZONES = [
  ['gloom', 105, 8, 4, 1, 0, 0],
  ['works', 100, 7, 4, 2, 0, 0],
  ['mill', 85, 6, 3, 1, 0, 0],
  ['farm', 120, 3, 1, 0, 9, 5],
  ['mossy', 150, 0, 0, 0, 5, 3],
  ['lighthouse', 60, 3, 1, 0, 2, 2]
];

export const VEHICLES = {
  bike: { name: 'Flux Hoverbike', seats: 1, hp: 260, max: 42, accel: 28, turn: 2.4, boost: 1.55, radius: 1.3 },
  buggy: { name: 'Aegis Hover-Buggy', seats: 4, hp: 520, max: 33, accel: 21, turn: 1.7, boost: 1.4, radius: 2.2 }
};

export const MATCH = {
  bots: 99,
  passTimes: [200, 440, 700], // seconds after the first jump: the three respawn flights. After the last one nobody can respawn.
  respawnBase: 60,
  respawnMax: 800,
  stormHold: [150, 110, 95, 80, 65, 50, 40],
  startCoins: 90,
  vehicles: 38,
  killCoins: 60
};
export const respawnCost = (t) => Math.round(MATCH.respawnBase + Math.pow(Math.min(1, Math.max(0, t / MATCH.passTimes[MATCH.passTimes.length - 1])), 1.3) * (MATCH.respawnMax - MATCH.respawnBase));
