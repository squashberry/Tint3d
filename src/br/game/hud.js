// Battle-royale HUD: vitals, hotbar, ammo, minimap + compass, storm timer, kill feed, prompts, damage arcs,
// freefall / glider / vehicle panels, respawn flight panel (coins / loot / beacon), victory screen, full map.

import { WEAPONS, HEALS, RARITY_COLOR, MAX_HP, MAX_SHIELD, MATCH } from './data.js';
import { renderMinimap } from '../../maps/splatIsland/index.js';

const CSS = `
.br-root{position:fixed;inset:0;z-index:9000;background:#0a131b;overflow:hidden;font-family:"Rajdhani","Bahnschrift","Arial Narrow",system-ui,sans-serif;color:#eaf7fb;user-select:none;--cy:#20d8e9;--co:#ff7652;--am:#ffb42e;--mg:#ff3fa4;--lm:#9cff4f}
.br-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.br-wind{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;mix-blend-mode:screen;opacity:0}
.brh{position:absolute;inset:0;pointer-events:none;text-transform:uppercase;letter-spacing:.08em}
.brh>*{position:absolute}
.brh-top{top:10px;left:50%;transform:translateX(-50%);display:flex;gap:8px;align-items:stretch}
.brh-chip{background:rgba(8,18,26,.72);border:1px solid rgba(32,216,233,.45);padding:5px 12px;min-width:84px;text-align:center;clip-path:polygon(0 0,calc(100% - 8px) 0,100% 8px,100% 100%,8px 100%,0 calc(100% - 8px))}
.brh-chip b{display:block;font-size:22px;line-height:1.05;font-variant-numeric:tabular-nums}.brh-chip span{font-size:10px;opacity:.7}
.brh-chip.storm{border-color:rgba(160,80,255,.8)}.brh-chip.storm.hot{border-color:#ff4a4a;animation:brBlink .8s steps(2,end) infinite}
@keyframes brBlink{50%{opacity:.45}}
.brh-compass{top:62px;left:50%;transform:translateX(-50%);width:340px;height:22px;overflow:hidden;font-size:12px;color:#bfeaf2;text-align:center;-webkit-mask-image:linear-gradient(90deg,transparent,#000 25%,#000 75%,transparent);mask-image:linear-gradient(90deg,transparent,#000 25%,#000 75%,transparent)}
.brh-compass div{position:absolute;top:0;white-space:nowrap}
.brh-mini{top:10px;right:10px;width:196px;height:196px;border:2px solid rgba(32,216,233,.6);border-radius:50%;overflow:hidden;box-shadow:0 0 18px rgba(32,216,233,.25);background:#0b2a38}
.brh-mini canvas{width:100%;height:100%;display:block}
.brh-coins{top:212px;right:12px;background:rgba(8,18,26,.72);border:1px solid rgba(255,180,46,.6);padding:4px 10px;font-weight:700;color:var(--am)}
.brh-feed{top:10px;left:12px;width:min(340px,40vw);font-size:13px;line-height:1.5}
.brh-feed div{background:rgba(8,18,26,.62);padding:2px 8px;margin-bottom:3px;border-left:3px solid var(--co);animation:brIn .3s ease}
.brh-feed div.me{border-left-color:var(--lm)}.brh-feed div.dead{border-left-color:#ff3a3a}
@keyframes brIn{from{opacity:0;transform:translateX(-14px)}}
.brh-vitals{left:14px;bottom:16px;width:min(330px,42vw)}
.brh-bar{height:14px;background:rgba(255,255,255,.1);margin-top:5px;position:relative;clip-path:polygon(0 0,100% 0,calc(100% - 7px) 100%,0 100%)}
.brh-bar i{position:absolute;inset:0 auto 0 0;display:block}
.brh-bar.hp i{background:linear-gradient(90deg,#4dff88,#9cff4f)}.brh-bar.sh i{background:linear-gradient(90deg,#2d8cff,#20d8e9)}
.brh-bar span{position:absolute;right:8px;top:-1px;font-size:11px;font-weight:700;text-shadow:0 1px 2px #000}
.brh-using{margin-top:6px;font-size:12px;color:var(--am);height:16px}
.brh-hot{left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:6px;align-items:flex-end}
.brh-slot{width:62px;height:62px;background:rgba(8,18,26,.7);border:2px solid rgba(255,255,255,.22);position:relative;text-align:center;font-size:11px;padding-top:3px}
.brh-slot.sel{border-color:#fff;background:rgba(32,216,233,.16)}.brh-slot b{display:block;font-size:12px}.brh-slot em{position:absolute;left:4px;top:1px;font-size:10px;opacity:.65;font-style:normal}
.brh-slot small{position:absolute;bottom:2px;left:0;right:0;font-size:12px;font-weight:700}
.brh-heals{display:flex;gap:4px;margin-right:12px}.brh-heal{width:38px;height:38px;background:rgba(8,18,26,.7);border:1px solid rgba(255,255,255,.22);font-size:10px;text-align:center;padding-top:2px;position:relative}.brh-heal b{display:block;font-size:15px}.brh-heal i{position:absolute;left:2px;top:0;font-size:9px;opacity:.6;font-style:normal}
.brh-ammo{right:16px;bottom:16px;text-align:right}.brh-ammo b{font-size:44px;line-height:1;font-variant-numeric:tabular-nums}.brh-ammo span{font-size:18px;opacity:.7}.brh-ammo div{font-size:13px}
.brh-cross{left:50%;top:50%;width:28px;height:28px;transform:translate(-50%,-50%)}
.brh-cross:before,.brh-cross:after{content:"";position:absolute;background:#fff;opacity:.9}.brh-cross:before{left:13px;top:0;width:2px;height:28px;-webkit-mask-image:linear-gradient(#000 35%,transparent 35%,transparent 65%,#000 65%);mask-image:linear-gradient(#000 35%,transparent 35%,transparent 65%,#000 65%)}.brh-cross:after{top:13px;left:0;height:2px;width:28px;-webkit-mask-image:linear-gradient(90deg,#000 35%,transparent 35%,transparent 65%,#000 65%);mask-image:linear-gradient(90deg,#000 35%,transparent 35%,transparent 65%,#000 65%)}
.brh-cross.hit{filter:drop-shadow(0 0 6px #ff3a3a)}.brh-cross.hit:before,.brh-cross.hit:after{background:#ff3a3a;transform:scale(1.4)}
.brh-prompt{left:50%;top:60%;transform:translateX(-50%);background:rgba(8,18,26,.78);border:1px solid var(--cy);padding:6px 16px;font-size:16px;opacity:0;transition:opacity .15s}
.brh-dmg{inset:0}.brh-dmg div{position:absolute;left:50%;top:50%;width:200px;height:200px;margin:-100px 0 0 -100px;transform-origin:50% 50%;opacity:0}
.brh-dmg div:before{content:"";position:absolute;left:30px;right:30px;top:-110px;height:34px;background:radial-gradient(ellipse at 50% 100%,rgba(255,40,40,.85),transparent 70%)}
.brh-toast{left:50%;bottom:92px;transform:translateX(-50%);text-align:center;font-size:14px}.brh-toast div{margin-top:3px;background:rgba(8,18,26,.7);padding:2px 12px;animation:brIn .25s ease}
.brh-fall,.brh-veh,.brh-bus{left:50%;top:18%;transform:translateX(-50%);text-align:center;display:none}
.brh-fall b,.brh-bus b{font-size:26px;display:block;letter-spacing:.2em}.brh-fall span,.brh-bus span{font-size:14px;color:var(--am)}
.brh-veh{top:auto;bottom:100px;left:auto;right:16px;transform:none;text-align:right;display:none}.brh-veh b{font-size:34px}
.brh-vig{inset:0;background:radial-gradient(ellipse at center,transparent 50%,rgba(150,60,255,.0) 100%);transition:background .4s}
.brh-vig.storm{background:radial-gradient(ellipse at center,transparent 35%,rgba(150,60,255,.55) 100%)}.brh-vig.low{box-shadow:inset 0 0 120px rgba(255,0,0,.45)}
.brh-modal{inset:0;background:rgba(3,8,12,.72);display:none;place-content:center;text-align:center;pointer-events:auto}
.brh-modal.show{display:grid}.brh-card{background:rgba(10,22,32,.95);border:1px solid var(--cy);padding:22px 34px;min-width:min(520px,90vw);clip-path:polygon(0 0,calc(100% - 16px) 0,100% 16px,100% 100%,16px 100%,0 calc(100% - 16px))}
.brh-card h1{margin:0;font-size:38px;letter-spacing:.2em}.brh-card h2{margin:4px 0 10px;font-size:16px;color:var(--co);letter-spacing:.3em;font-weight:500}
.brh-card p{margin:6px 0;font-size:15px;text-transform:none;letter-spacing:.04em}
.brh-btn{pointer-events:auto;cursor:pointer;display:inline-block;margin:8px 6px 0;padding:9px 20px;background:rgba(32,216,233,.14);border:1px solid var(--cy);color:#fff;font:inherit;font-size:16px;letter-spacing:.14em;text-transform:uppercase}
.brh-btn:hover{background:rgba(32,216,233,.32)}.brh-btn.dis{opacity:.35;pointer-events:none}.brh-btn.coral{border-color:var(--co);background:rgba(255,118,82,.14)}
.brh-map{inset:6vh 6vw;background:rgba(6,16,24,.94);border:2px solid var(--cy);display:none;pointer-events:auto}.brh-map.show{display:block}.brh-map canvas{width:100%;height:100%;object-fit:contain;display:block}
.brh-start{inset:0;display:grid;place-content:center;text-align:center;background:rgba(3,8,12,.6);pointer-events:auto;cursor:pointer}.brh-start b{font-size:46px;letter-spacing:.3em}.brh-start span{color:var(--co);letter-spacing:.3em}
.brt{position:absolute;inset:0;pointer-events:none;z-index:5}.brt>*{pointer-events:auto}
.brt-stick{position:absolute;left:22px;bottom:92px;width:130px;height:130px;border-radius:50%;background:rgba(255,255,255,.1);border:2px solid rgba(255,255,255,.3)}.brt-stick i{position:absolute;left:35px;top:35px;width:60px;height:60px;border-radius:50%;background:rgba(32,216,233,.5)}
.brt-look{position:absolute;right:0;top:25%;width:48%;height:55%}
.brt button{position:absolute;width:62px;height:62px;border-radius:50%;background:rgba(8,18,26,.6);border:2px solid rgba(255,255,255,.45);color:#fff;font:700 12px inherit;font-family:inherit}
.brt button[data-b=fire]{right:28px;bottom:120px;width:84px;height:84px;border-color:var(--co)}.brt button[data-b=jump]{right:128px;bottom:92px}.brt button[data-b=reload]{right:128px;bottom:170px;width:52px;height:52px}.brt button[data-b=interact]{right:28px;bottom:222px}.brt button[data-b=sprint]{left:160px;bottom:200px;width:52px;height:52px}.brt button[data-b=heal]{right:96px;bottom:244px;width:52px;height:52px}.brt button[data-b=map]{right:12px;top:215px;width:46px;height:46px}
@media (max-width:760px){.brh-compass{display:none}.brh-hot{transform:translateX(-50%) scale(.8);bottom:6px}.brh-vitals{bottom:96px}.brh-ammo b{font-size:30px}.brh-mini{width:130px;height:130px}.brh-coins{top:146px}}
`;
const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const HEAL_KEYS = ['bandage', 'medkit', 'miniShield', 'bigShield', 'slurp'];
const HEAL_ABBR = { bandage: 'BAND', medkit: 'POD', miniShield: 'MINI', bigShield: 'BIG', slurp: 'SLURP' };

export class BRHud {
  constructor({ container, sim, island, onPlayAgain, onExit }) {
    this.sim = sim; this.island = island; this.onPlayAgain = onPlayAgain; this.onExit = onExit;
    if (!document.getElementById('br-css')) { const st = document.createElement('style'); st.id = 'br-css'; st.textContent = CSS; document.head.appendChild(st); }
    const el = document.createElement('div'); el.className = 'brh';
    el.innerHTML = `
      <div class="brh-vig"></div>
      <div class="brh-top"><div class="brh-chip"><b data-k="alive">100</b><span>ALIVE</span></div><div class="brh-chip"><b data-k="elims">0</b><span>ELIMS</span></div><div class="brh-chip storm"><b data-k="storm">--</b><span data-k="stormLbl">STORM</span></div></div>
      <div class="brh-compass"><div></div></div>
      <div class="brh-mini"><canvas width="260" height="260"></canvas></div>
      <div class="brh-coins">◈ <span data-k="coins">0</span></div>
      <div class="brh-feed"></div>
      <div class="brh-vitals"><div class="brh-bar sh"><i></i><span data-k="sh"></span></div><div class="brh-bar hp"><i></i><span data-k="hp"></span></div><div class="brh-using" data-k="using"></div></div>
      <div class="brh-hot"><div class="brh-heals"></div><div class="brh-slots"></div></div>
      <div class="brh-ammo"><div data-k="wname"></div><b data-k="mag">--</b> <span data-k="res"></span></div>
      <div class="brh-cross"></div>
      <div class="brh-prompt"></div>
      <div class="brh-dmg"></div>
      <div class="brh-toast"></div>
      <div class="brh-bus"><b>BATTLE BUS</b><span>SPACE — JUMP · everyone else jumps on their own</span></div>
      <div class="brh-fall"><b data-k="fallT">FREEFALL</b><span data-k="fallS"></span></div>
      <div class="brh-veh"><b data-k="vspeed">0</b> KM/H<br><span data-k="vname"></span><div class="brh-bar hp"><i data-k="vhp"></i></div><div class="brh-bar sh"><i data-k="ven"></i></div></div>
      <div class="brh-modal" data-k="respawn"></div>
      <div class="brh-modal" data-k="end"></div>
      <div class="brh-map"><canvas width="1024" height="1024"></canvas></div>
      <div class="brh-start"><b>BATTLE ROYALE</b><span>CLICK TO DROP IN</span></div>`;
    container.appendChild(el);
    this.el = el;
    this.q = (k) => el.querySelector(`[data-k="${k}"]`);
    this.slots = el.querySelector('.brh-slots'); this.heals = el.querySelector('.brh-heals');
    this.slotEls = Array.from({ length: 5 }, (_, i) => { const d = document.createElement('div'); d.className = 'brh-slot'; d.innerHTML = `<em>${i + 1}</em><b></b><small></small>`; this.slots.appendChild(d); return d; });
    this.healEls = HEAL_KEYS.map((k, i) => { const d = document.createElement('div'); d.className = 'brh-heal'; d.innerHTML = `<i>${'ZXCVB'[i]}</i><b>0</b>${HEAL_ABBR[k]}`; this.heals.appendChild(d); return d; });
    this.miniCanvas = el.querySelector('.brh-mini canvas'); this.mctx = this.miniCanvas.getContext('2d');
    this.mapCanvas = el.querySelector('.brh-map canvas'); this.mapCtx = this.mapCanvas.getContext('2d');
    this.base = renderMinimap(island.terrain, { localRoads: island.localRoads, landmarks: island.landmarks, houses: island.houses }, 1024);
    this.cross = el.querySelector('.brh-cross'); this.prompt = el.querySelector('.brh-prompt'); this.feed = el.querySelector('.brh-feed'); this.toast = el.querySelector('.brh-toast'); this.dmg = el.querySelector('.brh-dmg'); this.vig = el.querySelector('.brh-vig');
    this.compass = el.querySelector('.brh-compass div');
    this.startEl = el.querySelector('.brh-start'); this.mapEl = el.querySelector('.brh-map');
    this.t = 0; this._pAcc = 1; this.hitT = 0; this.respawnShown = false; this.endShown = false; this.last = {};
    const dirs = [['N', 0], ['E', 90], ['S', 180], ['W', 270]]; this.compass.innerHTML = [...Array(36)].map((_, i) => { const d = i * 10; const m = dirs.find((x) => x[1] === d); return `<span style="position:absolute;left:${d * 3}px;${m ? 'color:#fff;font-weight:700' : 'opacity:.6'}">${m ? m[0] : d}</span>`; }).join('');
    this.compass.style.width = '1080px';
  }
  onStart(fn) { this.startEl.addEventListener('click', () => { this.startEl.style.display = 'none'; fn(); }); }
  toggleMap() { this.mapEl.classList.toggle('show'); }
  get mapOpen() { return this.mapEl.classList.contains('show'); }

  onEvent(e) {
    const sim = this.sim, name = (id) => (id === 0 ? 'YOU' : sim.actors[id]?.name || 'someone');
    if (e.type === 'kill') {
      const d = document.createElement('div'); d.className = e.killer === 0 ? 'me' : e.victim === 0 ? 'dead' : '';
      d.textContent = e.killer != null && e.killer >= 0 ? `${name(e.killer)} ▸ ${name(e.victim)}${e.weapon ? ' · ' + WEAPONS[e.weapon]?.name : ''}` : `${name(e.victim)} ${e.cause === 'storm' ? 'was caught in the storm' : e.cause === 'zombie' ? 'was eaten' : e.cause === 'plant' ? 'was devoured' : e.cause === 'drowned' ? 'drowned' : 'was eliminated'}`;
      this.feed.appendChild(d); setTimeout(() => d.remove(), 7000); while (this.feed.children.length > 6) this.feed.firstChild.remove();
    } else if (e.type === 'pickup' && e.a === 0) {
      const d = document.createElement('div'); d.textContent = '+ ' + e.what; if (e.rarity != null) d.style.color = RARITY_COLOR[e.rarity]; this.toast.appendChild(d); setTimeout(() => d.remove(), 2600); while (this.toast.children.length > 4) this.toast.firstChild.remove();
    } else if (e.type === 'damage' && e.to === 0 && e.fx !== undefined) this._dmgArc(e.fx, e.fz);
    else if ((e.type === 'damage' && e.from === 0) || (e.type === 'zombieHit' && e.from === 0) || (e.type === 'plantHit')) { if (e.from === 0 || e.type === 'plantHit') { this.hitT = 0.18; } }
    else if (e.type === 'respawnQueued' && e.a === 0) this.respawnShown = false;
  }
  _dmgArc(fx, fz) {
    const p = this.sim.player; const ang = Math.atan2(fx - p.pos.x, fz - p.pos.z); const rel = ang - (-this.lookYaw + 0);
    const d = document.createElement('div'); d.style.transform = `rotate(${(Math.PI - (ang + this.lookYaw)) * 180 / Math.PI}deg)`; d.style.opacity = '1'; d.style.transition = 'opacity 1.4s'; this.dmg.appendChild(d); void rel;
    requestAnimationFrame(() => { d.style.opacity = '0'; }); setTimeout(() => d.remove(), 1500);
  }

  update(dt, view, info, lookYaw, extra) {
    this.t += dt; this.lookYaw = lookYaw;
    const sim = this.sim, p = sim.player, L = this.last;
    const set = (k, v) => { if (L[k] !== v) { L[k] = v; const e = this.q(k); if (e) e.textContent = v; } };
    set('alive', String(sim.aliveCount)); set('elims', String(p.kills)); set('coins', String(Math.floor(p.coins)));
    const st = sim.storm;
    if (sim.phase === 'live' || sim.phase === 'ended') { const left = st.shrinking ? st.shrink - st.t : st.hold - st.t; set('storm', fmt(left)); set('stormLbl', st.shrinking ? 'STORM CLOSING' : 'STORM HOLDS'); this.q('storm').parentElement.classList.toggle('hot', st.shrinking); } else { set('storm', '--'); set('stormLbl', 'BUS'); }
    const hp = Math.max(0, p.hp), sh = Math.max(0, p.shield);
    this.el.querySelector('.brh-bar.hp i').style.width = `${(hp / MAX_HP) * 100}%`; this.el.querySelector('.brh-bar.sh i').style.width = `${(sh / MAX_SHIELD) * 100}%`;
    set('hp', `${Math.ceil(hp)} / ${MAX_HP}`); set('sh', sh > 0 ? `${Math.ceil(sh)}` : '');
    set('using', p.using ? `${HEALS[p.using.type].name.toUpperCase()}  ${Math.round((1 - p.using.t / p.using.dur) * 100)}%` : '');
    this.vig.classList.toggle('storm', p.alive && sim.inStorm(p.pos)); this.vig.classList.toggle('low', p.alive && hp < 35);
    // hotbar
    p.slots.forEach((w, i) => { const e = this.slotEls[i]; e.classList.toggle('sel', i === p.cur); const b = e.querySelector('b'), s = e.querySelector('small'); const name = w ? WEAPONS[w.type].name.split(' ')[0] : ''; if (b.textContent !== name) b.textContent = name; e.style.borderColor = w ? RARITY_COLOR[w.rarity] : ''; const m = w ? String(w.mag) : ''; if (s.textContent !== m) s.textContent = m; });
    HEAL_KEYS.forEach((k, i) => { const b = this.healEls[i].querySelector('b'); const v = String(p.heals[k]); if (b.textContent !== v) b.textContent = v; this.healEls[i].style.opacity = p.heals[k] ? 1 : 0.35; });
    const w = p.slots[p.cur];
    if (w) { const d = WEAPONS[w.type]; set('wname', `${d.name} · ${['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY'][w.rarity]}`); set('mag', p.reloadT > 0 ? 'RLD' : String(w.mag)); set('res', ` / ${p.ammo[d.ammo]}`); } else { set('wname', 'UNARMED'); set('mag', '--'); set('res', ''); }
    this.hitT = Math.max(0, this.hitT - dt); this.cross.classList.toggle('hit', this.hitT > 0);
    this.cross.style.display = p.alive && (p.state === 'ground') ? '' : 'none';
    // panels
    const bus = p.alive && (p.state === 'bus' || p.state === 'flight');
    this.el.querySelector('.brh-bus').style.display = bus ? 'block' : 'none';
    const fall = p.alive && (p.state === 'freefall' || p.state === 'glide');
    const fe = this.el.querySelector('.brh-fall'); fe.style.display = fall ? 'block' : 'none';
    if (fall) { const agl = p.pos.y - Math.max(0, this.island.heightAt(p.pos.x, p.pos.z)); set('fallT', p.state === 'glide' ? 'UMBRELLA GLIDER' : 'FREEFALL'); set('fallS', `${Math.round(agl)} M  ·  ${Math.round(Math.hypot(p.vel.x, p.vel.y, p.vel.z) * 3.6)} KM/H  ·  ${p.state === 'freefall' ? 'SPACE OPENS THE GLIDER' : 'W/A/S/D STEER'}`); }
    const ve = this.el.querySelector('.brh-veh'); const v = p.alive && p.state === 'vehicle' ? p.vehicle : null; ve.style.display = v ? 'block' : 'none';
    if (v) { set('vspeed', String(Math.round(Math.abs(v.speed) * 3.6))); set('vname', `${v.type === 'bike' ? 'FLUX HOVERBIKE' : 'AEGIS HOVER-BUGGY'}  ·  F EXIT  ·  SHIFT BOOST`); this.q('vhp').style.width = `${clampPct(v.hp / (v.type === 'bike' ? 260 : 520))}%`; this.q('ven').style.width = `${clampPct(v.energy / 100)}%`; }
    // compass
    const heading = ((-lookYaw * 180 / Math.PI) % 360 + 360) % 360; this.compass.style.left = `${170 - heading * 3}px`; this.compass.style.transform = '';
    // prompt
    this._pAcc += dt; if (this._pAcc > 0.1) { this._pAcc = 0; const t = p.alive && p.state === 'ground' ? this._prompt(p) : p.alive && p.state === 'vehicle' ? 'F — exit vehicle' : ''; this.prompt.style.opacity = t ? 1 : 0; if (t && this.prompt.textContent !== t) this.prompt.textContent = t; }
    this._minimap(p, lookYaw, st);
    if (this.mapOpen) this._fullMap(p, st);
    // modals
    if (sim.phase === 'ended' || p.out) this._end(p); else if (!p.alive && sim.phase !== 'lobby') this._respawn(p); else if (this.respawnShown) { this.q('respawn').classList.remove('show'); this.respawnShown = false; }
  }
  _prompt(p) {
    const sim = this.sim; let best = null, bd = 99;
    for (const v of sim.vehicles) if (v.alive && (!v.driver || v.passengers.length < 3)) { const d = Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z); if (d < 4.5 && d < bd) { bd = d; best = `F — drive ${v.type === 'bike' ? 'Flux Hoverbike' : 'Aegis Hover-Buggy'}`; } }
    for (const pt of sim.lootPts) if (!pt.taken && Math.abs(pt.y - p.pos.y) < 3) { const d = Math.hypot(pt.x - p.pos.x, pt.z - p.pos.z); if (d < 3.2 && d <= bd) { bd = d; best = pt.type === 'chest' ? 'F — open chest' : 'F — search'; } }
    sim._near(sim.itemCells, p.pos.x, p.pos.z, 3.2, 24, (it) => { if (it.kind === 'weapon') { const d = Math.hypot(it.x - p.pos.x, it.z - p.pos.z); if (d < bd) { bd = d; best = `F — take ${WEAPONS[it.type].name} (${['common', 'uncommon', 'rare', 'epic', 'legendary'][it.rarity]})`; } } });
    return best || '';
  }
  _minimap(p, yaw, st) {
    const c = this.mctx, S = 260, W = 700, sc = S / W; c.clearRect(0, 0, S, S);
    const px = ((p.pos.x + 1600) / 3200) * 1024, pz = ((p.pos.z + 1600) / 3200) * 1024, win = (W / 3200) * 1024;
    c.save(); c.translate(S / 2, S / 2); c.rotate(yaw); c.translate(-S / 2, -S / 2);
    c.drawImage(this.base, px - win / 2, pz - win / 2, win, win, 0, 0, S, S);
    const wm = (x, z) => [(x - p.pos.x) * sc + S / 2, (z - p.pos.z) * sc + S / 2];
    c.lineWidth = 2; c.strokeStyle = 'rgba(180,90,255,.95)'; c.beginPath(); const [sx, sz] = wm(st.center.x, st.center.z); c.arc(sx, sz, st.radius * sc, 0, 7); c.stroke();
    if (st.next) { c.strokeStyle = 'rgba(255,255,255,.95)'; const [nx, nz] = wm(st.next.x, st.next.z); c.beginPath(); c.arc(nx, nz, st.next.r * sc, 0, 7); c.stroke(); }
    c.fillStyle = '#ffb42e'; for (const v of this.sim.vehicles) if (v.alive && Math.abs(v.pos.x - p.pos.x) < W / 2 && Math.abs(v.pos.z - p.pos.z) < W / 2) { const [x, z] = wm(v.pos.x, v.pos.z); c.fillRect(x - 2, z - 2, 4, 4); }
    c.fillStyle = '#ff3a3a'; for (const z of this.sim.zombies) if (z.alive && z.state === 'chase' && Math.abs(z.pos.x - p.pos.x) < W / 2 && Math.abs(z.pos.z - p.pos.z) < W / 2) { const [x, y] = wm(z.pos.x, z.pos.z); c.fillRect(x - 2, y - 2, 3, 3); }
    c.restore();
    c.save(); c.translate(S / 2, S / 2); c.fillStyle = '#ff3b6b'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -9); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath(); c.fill(); c.stroke(); c.restore();
  }
  _fullMap(p, st) {
    const c = this.mapCtx; c.clearRect(0, 0, 1024, 1024); c.drawImage(this.base, 0, 0);
    const m = (x, z) => [((x + 1600) / 3200) * 1024, ((z + 1600) / 3200) * 1024];
    c.lineWidth = 4; c.strokeStyle = 'rgba(180,90,255,.95)'; const [sx, sz] = m(st.center.x, st.center.z); c.beginPath(); c.arc(sx, sz, (st.radius / 3200) * 1024, 0, 7); c.stroke();
    if (st.next) { c.strokeStyle = '#fff'; const [nx, nz] = m(st.next.x, st.next.z); c.beginPath(); c.arc(nx, nz, (st.next.r / 3200) * 1024, 0, 7); c.stroke(); }
    c.fillStyle = '#ffb42e'; for (const v of this.sim.vehicles) if (v.alive) { const [x, z] = m(v.pos.x, v.pos.z); c.fillRect(x - 3, z - 3, 6, 6); }
    c.fillStyle = '#ff3b6b'; const [x, z] = m(p.pos.x, p.pos.z); c.beginPath(); c.arc(x, z, 9, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke();
  }
  _respawn(p) {
    const sim = this.sim, o = sim.respawnOptions(p), el = this.q('respawn'); this.respawnShown = true; el.classList.add('show');
    const key = `${p.awaiting}|${o.available}|${Math.floor(o.nextIn)}|${o.cost}|${p.coins}|${o.lootValue}|${o.hasBeacon}|${p.out}`;
    if (this._rk === key) return; this._rk = key;
    const killer = p.killer != null && p.killer >= 0 ? sim.actors[p.killer]?.name : null;
    if (p.awaiting) { el.innerHTML = `<div class="brh-card"><h1>QUEUED</h1><h2>RESPAWN FLIGHT #${(p.awaitPass ?? 0) + 1}</h2><p>You will board the respawn transport and jump back in with a starter kit.</p><p><b>Boarding in ${fmt(o.nextIn)}</b></p></div>`; return; }
    if (!o.available) { el.innerHTML = `<div class="brh-card"><h1>ELIMINATED</h1><h2>NO MORE RESPAWN FLIGHTS</h2><p>${killer ? 'Eliminated by ' + killer + '.' : ''} Final placement <b>#${p.placement}</b>.</p><button class="brh-btn" data-a="exit">EXIT</button></div>`; this._wire(el); return; }
    el.innerHTML = `<div class="brh-card"><h1>ELIMINATED</h1><h2>${killer ? 'BY ' + killer.toUpperCase() : 'YOU FELL'}</h2><p>Respawn flight in <b>${fmt(o.nextIn)}</b>. Cost now: <b style="color:#ffb42e">◈ ${o.cost}</b> (it rises every minute; no flights after #${MATCH.passTimes.length}).</p>
      <p>Coins ◈ ${Math.floor(o.coins)} · Loot nearby worth ◈ ${o.lootValue}${o.hasBeacon ? ' · Respawn Beacon found' : ''}</p>
      <button class="brh-btn ${o.canPay ? '' : 'dis'}" data-a="coins">PAY ◈ ${o.cost}</button>
      <button class="brh-btn coral ${o.canForfeit ? '' : 'dis'}" data-a="loot">FORFEIT LOOT (free)</button>
      <button class="brh-btn ${o.hasBeacon ? '' : 'dis'}" data-a="beacon">USE BEACON (free)</button>
      <p style="opacity:.7;font-size:12px">Enter = best option · Spectating your eliminator</p></div>`;
    this._wire(el);
  }
  _wire(el) { el.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => { const a = b.dataset.a; if (a === 'exit') this.onExit?.(); else this.sim.requestRespawn(this.sim.player, a); this._rk = null; })); }
  _end(p) {
    const sim = this.sim, el = this.q('end'); if (this.endShown) return; this.endShown = true; el.classList.add('show');
    const won = sim.winner === p;
    el.innerHTML = `<div class="brh-card"><h1 style="color:${won ? '#ffd23a' : '#fff'}">${won ? 'VICTORY ROYALE' : 'ELIMINATED'}</h1><h2>PLACEMENT #${p.placement || sim.aliveCount}</h2><p>Eliminations <b>${p.kills}</b> · Damage <b>${Math.round(p.damageDealt)}</b> · Respawns <b>${p.respawns}</b> · Survived <b>${fmt(sim.matchT)}</b></p><button class="brh-btn" data-a="again">PLAY AGAIN</button><button class="brh-btn coral" data-a="exit">EXIT</button></div>`;
    el.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => (b.dataset.a === 'again' ? this.onPlayAgain?.() : this.onExit?.())));
  }
  dispose() { this.el.remove(); }
}
const clampPct = (v) => Math.max(0, Math.min(100, v * 100));
