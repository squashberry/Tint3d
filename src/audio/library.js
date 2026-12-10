// Sample-based audio for Tint3d. All samples are CC0 (Kenney) and live in public/assets/audio.
// A "bank" entry is a list of layers; each layer picks a random variation and a random pitch, so repeated
// sounds never sound identical. Everything runs through one compressed master bus, with stereo position
// and distance attenuation for world sounds, and a voice limit so weak CPUs are never swamped.
const BASE = ((import.meta.env && import.meta.env.BASE_URL) || '/') + 'assets/audio/';
const S = (folder, names) => names.map((n) => folder + '/' + n);
const R = (prefix, a, b, pad = 3) => Array.from({ length: b - a + 1 }, (_, i) => prefix + String(a + i).padStart(pad, '0'));
const L = (files, gain, rate = [1, 1], delay = 0) => ({ files, gain, rate, delay });

export const BANK = {
  'shot.pulse': [L(S('sci', R('laserSmall_', 0, 3)), 0.42, [0.95, 1.12])],
  'shot.cannon': [L(S('sci', R('laserLarge_', 0, 1)), 0.6, [0.55, 0.68]), L(S('sci', ['lowFrequency_explosion_000']), 0.28, [1.15, 1.3])],
  'shot.rifle': [L(S('sci', R('laserRetro_', 0, 2)), 0.5, [0.95, 1.1])],
  'shot.blaster': [L(S('sci', R('explosionCrunch_', 0, 1)), 0.42, [1.25, 1.5]), L(S('sci', ['thrusterFire_000']), 0.25, [1.4, 1.6])],
  'empty': [L(S('rpg', ['metalClick']), 0.3, [0.9, 1.1])],
  'splat': [L(S('sci', R('slime_', 0, 1)), 0.5, [0.9, 1.3]), L(S('impact', R('impactSoft_medium_', 0, 2)), 0.32)],
  'splat.big': [L(S('sci', R('slime_', 0, 1)), 0.8, [0.65, 0.85]), L(S('impact', R('impactSoft_heavy_', 0, 2)), 0.6)],
  'hit': [L(S('ui', ['tick_001', 'tick_002', 'tick_004']), 0.5, [1.1, 1.25])],
  'hurt': [L(S('impact', R('impactPunch_medium_', 0, 2)), 0.75), L(S('impact', ['impactSoft_heavy_000']), 0.35, [0.7, 0.8])],
  'eliminate': [L(S('sci', R('explosionCrunch_', 2, 3)), 0.6, [1.1, 1.3]), L(S('impact', R('impactGlass_light_', 0, 2)), 0.65, [0.95, 1.15], 0.04), L(S('sci', ['slime_001']), 0.4, [1.2, 1.4])],
  'step': [L(S('impact', R('footstep_concrete_', 0, 4)), 0.32, [0.9, 1.15])],
  'step.ink': [L(S('sci', ['slime_000']), 0.28, [1.8, 2.4]), L(S('impact', R('footstep_concrete_', 0, 4)), 0.14, [1, 1.2])],
  'jump': [L(S('rpg', R('cloth', 1, 4, 1)), 0.4, [1, 1.2])],
  'land': [L(S('impact', ['footstep_concrete_001', 'footstep_concrete_003']), 0.6, [0.7, 0.85]), L(S('impact', ['impactSoft_heavy_001']), 0.35, [0.9, 1.1])],
  'slide': [L(S('sci', ['thrusterFire_001']), 0.26, [0.8, 0.95]), L(S('rpg', ['cloth1']), 0.3, [0.8, 0.9])],
  'dash': [L(S('sci', ['thrusterFire_002']), 0.4, [1.1, 1.3]), L(S('digital', ['phaserUp1', 'phaserUp2']), 0.28)],
  'dive.in': [L(S('sci', ['slime_000']), 0.7, [0.8, 1]), L(S('digital', ['phaserDown1']), 0.28)],
  'dive.out': [L(S('sci', ['slime_001']), 0.7, [1, 1.2]), L(S('digital', ['phaserUp2']), 0.28)],
  'heart': [L(S('impact', ['impactSoft_heavy_002']), 0.7, [0.55, 0.6])],
  'throw': [L(S('rpg', ['drawKnife1', 'drawKnife2', 'drawKnife3']), 0.5, [0.9, 1.1])],
  'explode.grenade': [L(S('sci', ['lowFrequency_explosion_000']), 0.9), L(S('sci', ['explosionCrunch_001']), 0.5, [0.8, 0.95])],
  'explode.sticky': [L(S('sci', ['slime_000']), 0.9, [0.55, 0.75]), L(S('sci', ['lowFrequency_explosion_001']), 0.6)],
  'ice': [L(S('impact', ['impactGlass_heavy_000', 'impactGlass_heavy_001']), 0.7), L(S('digital', ['zapTwoTone']), 0.35)],
  'shatter': [L(S('impact', R('impactGlass_medium_', 0, 2)), 0.7, [1, 1.3])],
  'freeze': [L(S('sci', ['forceField_000', 'forceField_001']), 0.5)],
  'smoke': [L(S('sci', ['thrusterFire_003']), 0.35, [0.6, 0.75])],
  'gulp': [L(S('sci', ['slime_001']), 0.4, [1.5, 1.8])],
  'pickup': [L(S('digital', ['powerUp1', 'powerUp3']), 0.5)],
  'weaponpick': [L(S('rpg', ['metalLatch']), 0.6), L(S('digital', ['powerUp5']), 0.3, [1, 1], 0.08)],
  'click': [L(S('ui', R('click_', 1, 5)), 0.5, [0.95, 1.05])],
  'respawn': [L(S('digital', ['powerUp5']), 0.5)],
  'win': [L(S('jingle', ['jingles_STEEL04']), 0.8)],
  'lose': [L(S('jingle', ['jingles_SAX13']), 0.8)],
  'intro.lights': [L(S('sci', ['computerNoise_000', 'computerNoise_001']), 0.7), L(S('sci', ['lowFrequency_explosion_001']), 0.4, [0.9, 1])],
  'intro.whoosh': [L(S('sci', ['thrusterFire_000']), 0.5, [1.1, 1.3])],
  'intro.sting.a': [L(S('jingle', ['jingles_STEEL00']), 0.7)],
  'intro.sting.b': [L(S('jingle', ['jingles_STEEL03']), 0.7)],
  'intro.ready': [L(S('ui', ['confirmation_001']), 0.6)],
  'intro.collision': [L(S('sci', ['explosionCrunch_000']), 0.7, [0.85, 1]), L(S('sci', ['slime_000']), 0.8, [0.7, 0.85]), L(S('impact', ['impactSoft_heavy_000']), 0.6)],
  'intro.tick': [L(S('ui', R('select_', 1, 3)), 0.6)],
  'intro.go': [L(S('jingle', ['jingles_HIT07']), 0.8), L(S('digital', ['powerUp9']), 0.4)],
  'splash.activate': [L(S('digital', ['pepSound1']), 0.45), L(S('rpg', ['metalClick']), 0.4, [1, 1], 0.05)],
  'splash.fuse': [L(S('sci', ['computerNoise_002']), 0.4)],
  'splash.throw': [L(S('rpg', ['drawKnife3']), 0.6, [0.9, 1])],
  'splash.flight': [L(S('sci', ['thrusterFire_001']), 0.45, [1.4, 1.6])],
  'splash.impact': [L(S('sci', ['slime_000']), 0.9, [0.7, 0.85]), L(S('sci', ['explosionCrunch_000']), 0.7, [0.9, 1]), L(S('impact', ['impactSoft_heavy_000']), 0.6)],
  'splash.wobble': [L(S('digital', ['pepSound3']), 0.4)],
  'splash.drip': [L(S('ui', R('drop_', 1, 3)), 0.45, [0.9, 1.3])],
  'splash.glitch': [L(S('ui', R('glitch_', 1, 4)), 0.3)],
  'splash.logo': [L(S('jingle', ['jingles_STEEL03']), 0.7), L(S('digital', ['powerUp9']), 0.35)],
  'splash.bounce': [L(S('ui', ['drop_003']), 0.5, [0.8, 1])]
};

class Library {
  constructor() {
    this.ctx = null;
    this.bus = null;
    this.buffers = new Map();
    this.warming = false;
    this.active = 0;
    this.isOn = () => { try { return localStorage.getItem('tint3d.sound') === '1'; } catch { return false; } };
    this.isCheap = () => false;
  }

  configure({ isOn, isCheap }) {
    if (isOn) this.isOn = isOn;
    if (isCheap) this.isCheap = isCheap;
  }

  /** The one shared AudioContext. Returns it only when sound is on and the browser allows playback. */
  context() {
    if (!this.isOn()) return null;
    try {
      this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.ctx.state !== 'running') return null;
      if (!this.bus) {
        const compressor = this.ctx.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.ratio.value = 5;
        const master = this.ctx.createGain();
        master.gain.value = 0.95;
        master.connect(compressor);
        compressor.connect(this.ctx.destination);
        this.bus = master;
      }
      return this.ctx;
    } catch { return null; }
  }

  /** Fetch + decode every sample (about 2 MB) in the background; safe to call repeatedly. */
  warm() {
    if (this.warming || !this.isOn()) return;
    try { this.ctx ||= new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    this.warming = true;
    const keys = [...new Set(Object.values(BANK).flat().flatMap((layer) => layer.files))];
    let index = 0;
    const next = async () => {
      while (index < keys.length) {
        const key = keys[index++];
        try {
          const response = await fetch(BASE + key + '.ogg');
          const data = await response.arrayBuffer();
          const buffer = await new Promise((resolve, reject) => this.ctx.decodeAudioData(data, resolve, reject));
          this.buffers.set(key, buffer);
        } catch { /* a missing sample is skipped silently */ }
      }
    };
    for (let i = 0; i < 5; i++) next();
  }

  destination(c, sp) {
    if (!sp) return this.bus;
    if (sp.gain <= 0.02) return null;
    const g = c.createGain();
    g.gain.value = sp.gain;
    if (c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = sp.pan;
      g.connect(p);
      p.connect(this.bus);
    } else g.connect(this.bus);
    return g;
  }

  /** Play a bank entry. opts: { sp (spatial send), gain, rate, delay } */
  play(name, opts = {}) {
    const layers = BANK[name];
    if (!layers) return false;
    const c = this.context();
    if (!c) { this.warm(); return false; }
    if (!this.warming) this.warm();
    if (this.active > (this.isCheap() ? 8 : 20)) return false;
    const dest = this.destination(c, opts.sp || null);
    if (!dest) return false;
    let played = false;
    for (const layer of layers) {
      const key = layer.files[Math.floor(Math.random() * layer.files.length)];
      const buffer = this.buffers.get(key);
      if (!buffer) continue;
      const source = c.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = (layer.rate[0] + Math.random() * (layer.rate[1] - layer.rate[0])) * (opts.rate || 1);
      const gain = c.createGain();
      gain.gain.value = layer.gain * (opts.gain ?? 1);
      source.connect(gain).connect(dest);
      source.start(c.currentTime + (opts.delay || 0) + layer.delay);
      this.active++;
      source.onended = () => { this.active--; };
      played = true;
    }
    return played;
  }
}

export const library = new Library();
