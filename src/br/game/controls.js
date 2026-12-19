// Input for battle royale: keyboard + mouse (pointer lock) and a touch layout (stick, look pad, action buttons).
// Output state `s` is consumed by index.js every frame and copied into sim.player.cmd.

export class BRControls {
  constructor(canvas, container, isTouch) {
    this.canvas = canvas;
    this.isTouch = isTouch;
    this.s = { yaw: 0, pitch: -0.2, mx: 0, mz: 0, fire: false, jump: false, sprint: false, reload: false, interact: false, slot: null, slotDelta: 0, use: null, map: false, aim: false, dive: false, boost: false, pickup: false };
    this.keys = new Set();
    this.once = { interact: false, reload: false, slot: null, slotDelta: 0, use: null, map: false, respawn: false, slide: false, dash: false };
    this.sens = 0.0022;
    this.locked = false;
    this.container = container;
    this._bind();
    if (isTouch) this._touch(container);
    // phones/tablets/laptops that did not report touch up front: build the joystick on the first touch
    else window.addEventListener('touchstart', () => { if (!this.touchRoot) { this.isTouch = true; this._touch(container); } }, { once: true, passive: true });
  }
  _bind() {
    const k = this.keys;
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      k.add(e.code);
      if (e.code === 'KeyF') this.once.interact = true;
      if (e.code === 'KeyQ') this.once.dash = true;
      if (e.code === 'KeyC') this.once.slide = true;
      if (e.code === 'KeyR') this.once.reload = true;
      if (e.code === 'KeyM' || e.code === 'Tab') { this.once.map = true; e.preventDefault(); }
      const m = /^Digit([1-5])$/.exec(e.code);
      if (m) this.once.slot = +m[1] - 1;
      const heals = { KeyZ: 'bandage', KeyX: 'medkit', KeyV: 'miniShield', KeyB: 'bigShield', KeyN: 'slurp' };
      if (heals[e.code]) this.once.use = heals[e.code];
      if (e.code === 'Enter') this.once.respawn = true;
      if (e.code === 'Space') e.preventDefault();
    });
    window.addEventListener('keyup', (e) => k.delete(e.code));
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === this.canvas; });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.s.yaw -= e.movementX * this.sens;
      this.s.pitch = Math.max(-1.45, Math.min(1.45, this.s.pitch - e.movementY * this.sens));
    });
    this.canvas.addEventListener('mousedown', (e) => { if (!this.locked) { this.canvas.requestPointerLock?.(); return; } if (e.button === 0) this.s.fire = true; if (e.button === 2) this.s.aim = true; });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.s.fire = false; if (e.button === 2) this.s.aim = false; });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('wheel', (e) => { if (this.locked) this.once.slotDelta += e.deltaY > 0 ? 1 : -1; }, { passive: true });
  }
  _touch(container) {
    const root = document.createElement('div');
    root.className = 'brt';
    if (!document.getElementById('brt-fix')) { const st = document.createElement('style'); st.id = 'brt-fix'; st.textContent = '.br-root,.brt{touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}.brt-look{position:absolute!important;inset:0!important;width:auto!important;height:auto!important;right:auto!important;top:0!important}'+'.brt button[data-b=slide]{right:14.8em;bottom:6em;width:4.2em;height:4.2em}.brt button[data-b=dash]{right:14.4em;bottom:11em;width:4em;height:4em}.brt-stick,.brt button{z-index:2}'; document.head.appendChild(st); }
    root.innerHTML = '<div class="brt-look"></div><div class="brt-stick"><i></i></div>' +
      ['FIRE:fire', 'JUMP:jump', 'RELOAD:reload', 'USE:interact', 'RUN:sprint', 'SLIDE:slide', 'DASH:dash', 'HEAL:heal', 'MAP:map'].map((b) => `<button data-b="${b.split(':')[1]}">${b.split(':')[0]}</button>`).join('');
    container.appendChild(root);
    const stick = root.querySelector('.brt-stick'), knob = stick.querySelector('i'), look = root.querySelector('.brt-look');
    let sid = null, lid = null, sc = null, lp = null;
    stick.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; sid = t.identifier; this.stickActive = true; const r = stick.getBoundingClientRect(); sc = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; e.preventDefault(); }, { passive: false });
    window.addEventListener('touchmove', (e) => {
      if (sid !== null || lid !== null) e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === sid && sc) { let dx = (t.clientX - sc.x) / 55, dy = (t.clientY - sc.y) / 55; const n = Math.hypot(dx, dy); if (n > 1) { dx /= n; dy /= n; } this.s.mx = dx; this.s.mz = -dy; this.edge = n > 0.93; knob.style.transform = `translate(${dx * 40}px,${dy * 40}px)`; }
        if (t.identifier === lid && lp) { this.s.yaw -= (t.clientX - lp.x) * 0.0055; this.s.pitch = Math.max(-1.45, Math.min(1.45, this.s.pitch - (t.clientY - lp.y) * 0.0055)); lp = { x: t.clientX, y: t.clientY }; }
      }
    }, { passive: false });
    const end = (e) => { for (const t of e.changedTouches) { if (t.identifier === sid) { sid = null; this.stickActive = false; this.s.mx = 0; this.s.mz = 0; this.edge = false; knob.style.transform = ''; } if (t.identifier === lid) { lid = null; lp = null; } } };
    window.addEventListener('touchend', end); window.addEventListener('touchcancel', end);
    look.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; lid = t.identifier; lp = { x: t.clientX, y: t.clientY }; e.preventDefault(); }, { passive: false });
    let healIdx = 0; const healOrder = ['bandage', 'medkit', 'miniShield', 'bigShield', 'slurp'];
    root.querySelectorAll('button').forEach((b) => {
      const id = b.dataset.b;
      const down = (e) => { e.preventDefault(); if (id === 'fire') this.s.fire = true; else if (id === 'jump') this.jumpBtn = true; else if (id === 'sprint') { this.lock = !this.lock; b.style.background = this.lock ? 'rgba(255,255,255,.35)' : ''; } else if (id === 'slide') this.once.slide = true; else if (id === 'dash') this.once.dash = true; else if (id === 'interact') this.once.interact = true; else if (id === 'reload') this.once.reload = true; else if (id === 'map') this.once.map = true; else if (id === 'heal') { this.once.use = healOrder[healIdx++ % 5]; } };
      const up = () => { if (id === 'fire') this.s.fire = false; if (id === 'jump') this.jumpBtn = false; };
      b.addEventListener('touchstart', down, { passive: false }); b.addEventListener('touchend', up); b.addEventListener('touchcancel', up);
    });
    this.touchRoot = root;
  }
  // snapshot for this frame; one-shot flags are returned and cleared
  poll() {
    const k = this.keys, s = this.s;
    // keyboard and touch can both be active (hybrid devices): keys win while pressed, otherwise the stick drives
    const kx = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0), kz = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
    if (kx || kz) { s.mx = kx; s.mz = kz; } else if (!this.stickActive) { s.mx = 0; s.mz = 0; }
    s.sprint = k.has('ShiftLeft') || k.has('ShiftRight') || !!(this.lock || this.edge);
    s.jump = k.has('Space') || !!this.jumpBtn;
    s.dive = k.has('ShiftLeft') || s.mz > 0.5;
    s.boost = k.has('ShiftLeft');
    const o = { ...this.once };
    this.once = { interact: false, reload: false, slot: null, slotDelta: 0, use: null, map: false, respawn: false, slide: false, dash: false };
    return { ...s, ...o };
  }
  dispose() { this.touchRoot?.remove(); }
}
