// Battle-royale HUD — modern shooter layout: compass + objective (top centre), minimap + stat chips (top right),
// kill feed (top left), vitals + quick heals (bottom left), hotbar (bottom centre), ammo (bottom right),
// dynamic crosshair with hit markers and floating damage numbers, directional damage arcs, interaction prompts,
// freefall altimeter, vehicle gauge, respawn-flight screen with a rising-price chart, victory screen, full map.

import { WEAPONS, HEALS, RARITY_COLOR, MAX_HP, MAX_SHIELD, MATCH, respawnCost } from './data.js';
import { renderMinimap } from '../../maps/splatIsland/index.js';

const RNAME = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
const HEAL_KEYS = ['bandage', 'medkit', 'miniShield', 'bigShield', 'slurp'];
const HEAL_KEY_CAP = ['Z', 'X', 'V', 'B', 'N'];
const HEAL_COL = { bandage: '#ff6b6b', medkit: '#ff4d6d', miniShield: '#59b4ff', bigShield: '#2d8cff', slurp: '#ff7be5' };

const ICON = {
  pistol: '<svg viewBox="0 0 64 28"><path d="M6 6h38v7H32l-3 11H19l2-11H6z"/></svg>',
  smg: '<svg viewBox="0 0 64 28"><path d="M3 8h38v6H31l-2 12h-8l1-12H13l-2 8H4z"/><path d="M41 10h20v3H41z"/></svg>',
  rifle: '<svg viewBox="0 0 64 28"><path d="M2 11h13l4-3h19v4h22v4H38l-3 3H25l-2 7h-7l2-7H2z"/></svg>',
  shotgun: '<svg viewBox="0 0 64 28"><path d="M2 11h45v4H31l-3 3H15l-2 7H7l2-7H2z"/><path d="M47 10h15v4H47z"/></svg>',
  sniper: '<svg viewBox="0 0 64 28"><path d="M2 14h51v3H35l-3 4H21l-3 6h-6l3-6H2z"/><path d="M17 7h15v3H17z"/><path d="M53 14h9v2h-9z"/></svg>',
  launcher: '<svg viewBox="0 0 64 28"><path d="M3 8h42v11H35l-3 7h-9l3-7H3z"/><path d="M45 5h13v16H45z"/></svg>'
};
const HEAL_ICON = {
  bandage: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="18" rx="2"/><rect x="3" y="9" width="18" height="6" rx="2"/></svg>',
  medkit: '<svg viewBox="0 0 24 24"><path d="M4 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zm5-3h6v3H9zm2 7v2H9v2h2v2h2v-2h2v-2h-2v-2z"/></svg>',
  miniShield: '<svg viewBox="0 0 24 24"><path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/></svg>',
  bigShield: '<svg viewBox="0 0 24 24"><path d="M12 2l9 3.5V11c0 6-4 9.5-9 11-5-1.5-9-5-9-11V5.5z"/></svg>',
  slurp: '<svg viewBox="0 0 24 24"><path d="M12 2c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/></svg>'
};

const CSS = `
.br-root{position:fixed;inset:0;z-index:9000;background:#0a0f16;overflow:hidden;font-family:Inter,"SF Pro Display","Segoe UI",Roboto,system-ui,sans-serif;color:#fff;user-select:none;-webkit-user-select:none}
.br-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.br-wind{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;mix-blend-mode:screen;opacity:0}
.brh{position:absolute;inset:0;pointer-events:none;font-size:clamp(11px,calc(1.15vmin + 6px),19px);line-height:1.25;text-shadow:0 .08em .3em rgba(0,0,0,.65);--cy:#29e0ff;--gr:#7dff8a;--bl:#4aa8ff;--or:#ff9f43;--pu:#b36bff;--rd:#ff4d5e;--gd:#ffcf3a}
.brh *{box-sizing:border-box}
.brh>*{position:absolute}
.brh .g{background:rgba(10,14,22,.55);border:1px solid rgba(255,255,255,.1);border-radius:.6em;text-shadow:none}
.brh .num{font-weight:800;font-style:italic;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.brh kbd{display:inline-grid;place-content:center;min-width:1.7em;height:1.7em;padding:0 .35em;border-radius:.4em;background:#f3f6fa;color:#0a0f16;font:800 .85em/1 inherit;font-style:normal;text-shadow:none;box-shadow:0 .12em 0 rgba(0,0,0,.45)}
/* top centre */
.h-compass{top:.9em;left:50%;transform:translateX(-50%);width:26em;height:2.1em;overflow:hidden;border-radius:.5em;background:linear-gradient(90deg,transparent,rgba(10,14,22,.5) 18%,rgba(10,14,22,.5) 82%,transparent)}
.h-compass .strip{position:absolute;top:0;left:50%;height:100%;will-change:transform}
.h-compass .strip span{position:absolute;top:.15em;transform:translateX(-50%);font-size:.8em;color:rgba(255,255,255,.7);font-weight:600}
.h-compass .strip span.card{color:#fff;font-weight:800;font-size:1em;top:.05em}
.h-compass .strip i{position:absolute;bottom:.15em;width:1px;height:.35em;background:rgba(255,255,255,.4)}
.h-compass .strip i.m{height:.55em;background:rgba(255,255,255,.7)}
.h-compass .zone{position:absolute;bottom:.1em;top:auto;color:var(--pu);font-size:1em;transform:translateX(-50%)}
.h-compass:after{content:"";position:absolute;left:50%;top:0;transform:translateX(-50%);border:.4em solid transparent;border-top-color:#fff;border-bottom:0}
.h-head{top:3.1em;left:50%;transform:translateX(-50%);font-size:.85em;color:rgba(255,255,255,.75);font-weight:700}
.h-obj{top:4.4em;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:.7em;padding:.35em 1em .35em .7em;border-radius:2em}
.h-obj .dot{width:1.5em;height:1.5em;border-radius:50%;background:rgba(255,255,255,.14);display:grid;place-content:center}
.h-obj .dot:before{content:"";width:.7em;height:.7em;border-radius:50%;background:#fff}
.h-obj.close .dot{background:rgba(179,107,255,.35);animation:hpulse 1s ease-in-out infinite}.h-obj.close .dot:before{background:var(--pu)}.h-obj.close{border-color:rgba(179,107,255,.7)}
@keyframes hpulse{50%{transform:scale(1.25)}}
.h-obj small{display:block;font-size:.72em;opacity:.65;font-weight:600;letter-spacing:.06em;text-transform:uppercase}.h-obj b{font-size:1.25em}
/* top right: minimap + chips */
.h-mini{top:.9em;right:.9em;width:13.5em;height:13.5em;border-radius:.8em;overflow:hidden;border:2px solid rgba(255,255,255,.22);box-shadow:0 .3em 1.2em rgba(0,0,0,.4);background:#0b2a38}
.h-mini canvas{width:100%;height:100%;display:block}
.h-chips{top:15.1em;right:.9em;width:13.5em;display:grid;grid-template-columns:1fr 1fr 1fr;gap:.35em}
.h-chip{padding:.3em .2em;text-align:center}.h-chip b{display:block;font-size:1.45em;line-height:1.05}.h-chip small{font-size:.65em;opacity:.6;letter-spacing:.08em;text-transform:uppercase;font-weight:700}
.h-zone{top:19.2em;right:.9em;width:13.5em;padding:.4em .7em;display:flex;align-items:center;gap:.6em;font-size:.85em}.h-zone svg{width:1.4em;height:1.4em;fill:var(--pu);transition:transform .1s linear}.h-zone b{margin-left:auto}
/* top left: feed */
.h-feed{top:.9em;left:.9em;width:min(26em,42vw)}
.h-feed div{display:flex;align-items:center;gap:.5em;padding:.28em .7em;margin-bottom:.3em;border-radius:.5em;background:rgba(10,14,22,.55);border-left:.28em solid var(--or);font-size:.92em;animation:hin .25s ease;white-space:nowrap;overflow:hidden}
.h-feed div.me{border-left-color:var(--gr)}.h-feed div.dead{border-left-color:var(--rd)}.h-feed i{font-style:normal;opacity:.55;font-size:.85em}.h-feed svg{width:2em;height:.9em;fill:currentColor;opacity:.85}
@keyframes hin{from{opacity:0;transform:translateX(-1em)}}
/* bottom left: vitals */
.h-vit{left:.9em;bottom:.9em;width:min(23em,44vw)}
.h-using{display:none;margin-bottom:.5em;padding:.4em .7em;font-size:.85em;align-items:center;gap:.6em}.h-using.on{display:flex}.h-using svg{width:1.4em;height:1.4em;fill:currentColor}.h-using .t{flex:1;height:.4em;background:rgba(255,255,255,.15);border-radius:1em;overflow:hidden}.h-using .t i{display:block;height:100%;background:var(--cy)}
.h-bar{display:flex;align-items:center;gap:.5em;margin-top:.35em}
.h-bar .ic{width:1.5em;height:1.5em;fill:#fff;opacity:.9;flex:none}
.h-bar .tr{flex:1;height:.95em;border-radius:.3em;background:rgba(10,14,22,.62);border:1px solid rgba(255,255,255,.14);position:relative;overflow:hidden}
.h-bar .tr b{position:absolute;inset:0 auto 0 0;width:0;transition:width .12s linear}
.h-bar .tr:after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0,transparent calc(10% - 1px),rgba(0,0,0,.5) calc(10% - 1px),rgba(0,0,0,.5) 10%)}
.h-bar.hp .tr b{background:linear-gradient(90deg,#3fd96b,var(--gr))}.h-bar.sh .tr b{background:linear-gradient(90deg,#2d8cff,var(--cy))}.h-bar.sh .tr{height:.62em}
.h-bar .v{width:2.6em;text-align:right;font-size:1.35em}.h-bar.sh .v{font-size:1em;opacity:.85}
.h-bar.hp.low .tr b{background:linear-gradient(90deg,#ff3b4e,#ff7a59)}.h-bar.hp.low{animation:hpulse2 .8s steps(2,end) infinite}
@keyframes hpulse2{50%{opacity:.6}}
.h-quick{display:flex;gap:.35em;margin-top:.55em}
.h-q{position:relative;width:2.7em;height:2.7em;border-radius:.5em;background:rgba(10,14,22,.55);border:1px solid rgba(255,255,255,.12);display:grid;place-content:center;text-shadow:none}
.h-q svg{width:1.5em;height:1.5em}.h-q b{position:absolute;right:.25em;bottom:.1em;font-size:.8em}.h-q kbd{position:absolute;left:-.25em;top:-.45em;min-width:1.35em;height:1.35em;font-size:.7em}
.h-q.off{opacity:.3}
/* bottom centre: hotbar */
.h-hot{left:50%;bottom:.9em;transform:translateX(-50%);display:flex;gap:.45em;align-items:flex-end}
.h-slot{position:relative;width:5.3em;height:4.3em;border-radius:.6em;background:rgba(10,14,22,.58);border:1px solid rgba(255,255,255,.13);display:grid;place-content:center;transition:transform .12s,background .12s;text-shadow:none}
.h-slot svg{width:3.6em;height:1.6em;fill:rgba(255,255,255,.88)}
.h-slot kbd{position:absolute;left:.3em;top:.25em;min-width:1.45em;height:1.45em;font-size:.72em;background:rgba(255,255,255,.2);color:#fff;box-shadow:none}
.h-slot .mg{position:absolute;right:.4em;bottom:.2em;font-size:.95em}
.h-slot .rb{position:absolute;left:.4em;right:.4em;bottom:0;height:.25em;border-radius:.2em 0 0 .2em;background:transparent}
.h-slot.sel{transform:translateY(-.5em) scale(1.08);background:rgba(255,255,255,.2);border-color:rgba(255,255,255,.85)}
.h-slot.empty{border-style:dashed;opacity:.5}
/* bottom right: ammo / vehicle */
.h-ammo{right:.9em;bottom:.9em;text-align:right;padding:.2em .2em}
.h-ammo .wn{font-size:.95em;font-weight:700}.h-ammo .rn{font-size:.72em;font-weight:800;letter-spacing:.1em;text-transform:uppercase}
.h-ammo .mag{font-size:3.6em;line-height:.95}.h-ammo .res{font-size:1.5em;opacity:.7;margin-left:.15em}.h-ammo .md{font-size:.7em;opacity:.65;letter-spacing:.12em;font-weight:700}
.h-veh{right:.9em;bottom:.9em;width:14em;padding:.7em .9em;display:none}.h-veh .sp{font-size:3.2em;line-height:1}.h-veh .un{font-size:.9em;opacity:.7;margin-left:.2em}.h-veh .nm{font-size:.8em;opacity:.7;margin:.2em 0 .5em}
.h-veh .tr{height:.5em;border-radius:1em;background:rgba(255,255,255,.14);overflow:hidden;margin-top:.35em}.h-veh .tr i{display:block;height:100%}
/* crosshair + feedback */
.h-cross{left:50%;top:50%;width:0;height:0}
.h-cross i{position:absolute;background:#fff;box-shadow:0 0 .25em rgba(0,0,0,.8)}
.h-cross .t,.h-cross .b{width:2px;height:.65em;left:-1px}.h-cross .l,.h-cross .r{height:2px;width:.65em;top:-1px}
.h-cross .dot{width:3px;height:3px;left:-1.5px;top:-1.5px;border-radius:50%}
.h-hit{left:50%;top:50%;width:2.4em;height:2.4em;margin:-1.2em 0 0 -1.2em;opacity:0}
.h-hit:before,.h-hit:after{content:"";position:absolute;left:50%;top:50%;width:2px;height:100%;background:#fff;transform:translate(-50%,-50%) rotate(45deg)}.h-hit:after{transform:translate(-50%,-50%) rotate(-45deg)}
.h-hit.on{opacity:1}.h-hit.hs:before,.h-hit.hs:after{background:var(--gd)}.h-hit.kill:before,.h-hit.kill:after{background:var(--rd);width:3px}
.h-reload{left:50%;top:50%;width:3.6em;height:3.6em;margin:-1.8em 0 0 -1.8em;display:none}.h-reload svg{width:100%;height:100%;transform:rotate(-90deg)}
.h-dn{left:50%;top:50%;width:0;height:0}.h-dn div{position:absolute;left:0;top:0;font-size:1.35em;animation:dn 1s ease-out forwards;white-space:nowrap}
@keyframes dn{from{opacity:1;transform:translate(1.5em,-1em)}to{opacity:0;transform:translate(2.6em,-3.4em)}}
.h-arcs{left:50%;top:50%;width:0;height:0}.h-arcs .dm{position:absolute;left:0;top:0;width:0;height:0;transition:opacity 1.3s ease-out}
.h-arcs .dm i{position:absolute;left:-4em;top:-9.5em;width:8em;height:.6em;border-radius:1em;background:radial-gradient(ellipse at 50% 100%,rgba(255,60,60,.95),rgba(255,60,60,0) 70%)}
.h-prompt{left:50%;bottom:7.6em;transform:translateX(-50%);display:flex;gap:.6em;align-items:center;padding:.4em 1em .4em .5em;border-radius:2em;opacity:0;transition:opacity .12s;font-weight:600}
.h-pick{left:.9em;bottom:11.5em;width:min(19em,40vw)}.h-pick div{display:flex;align-items:center;gap:.5em;padding:.25em .7em;margin-top:.25em;border-radius:.4em;background:rgba(10,14,22,.55);border-left:.28em solid #fff;font-size:.9em;animation:hin .25s ease}
.h-elim{left:50%;top:62%;transform:translateX(-50%);text-align:center;opacity:0;pointer-events:none}.h-elim.on{animation:helim 2.4s ease forwards}.h-elim b{display:block;font-size:1.9em}.h-elim small{font-size:.9em;color:var(--gd);font-weight:700}
@keyframes helim{0%{opacity:0;transform:translateX(-50%) scale(1.3)}12%{opacity:1;transform:translateX(-50%) scale(1)}78%{opacity:1}100%{opacity:0}}
/* panels */
.h-bus{top:9.4em;left:50%;transform:translateX(-50%);display:none;text-align:center;padding:.6em 1.6em}.h-bus b{display:block;font-size:1.6em}.h-bus span{font-size:.9em;opacity:.8}
.h-alt{right:.9em;top:50%;transform:translateY(-35%);display:none;width:5.6em;text-align:center}
.h-alt .ld{position:relative;height:15em;width:.3em;margin:.5em auto;background:rgba(255,255,255,.2);border-radius:1em}.h-alt .ld i{position:absolute;left:50%;width:1.6em;height:.7em;margin:-.35em 0 0 -.8em;background:var(--cy);border-radius:.2em;clip-path:polygon(0 0,70% 0,100% 50%,70% 100%,0 100%)}
.h-alt .a{font-size:1.9em;line-height:1}.h-alt small{display:block;opacity:.7;font-size:.8em}
.h-tip{left:50%;bottom:9em;transform:translateX(-50%);display:none;padding:.45em 1.2em;border-radius:2em;font-weight:700}
.h-vig{inset:0;transition:box-shadow .3s,background .3s}.h-vig.storm{background:radial-gradient(ellipse at center,transparent 38%,rgba(150,70,255,.5) 100%)}.h-vig.low{box-shadow:inset 0 0 8em rgba(255,40,50,.45)}
/* modals */
.h-modal{inset:0;display:none;place-content:center;background:radial-gradient(ellipse at center,rgba(6,10,16,.62),rgba(2,4,8,.9));backdrop-filter:blur(5px);pointer-events:auto;text-shadow:none}.h-modal.show{display:grid}
.rs{display:grid;grid-template-columns:minmax(14em,22em) minmax(18em,28em);gap:2.2em;align-items:center;max-width:94vw}
.rs h1{margin:0;font-size:3.6em;line-height:.95;font-weight:900;font-style:italic;letter-spacing:-.02em}.rs h1 em{color:var(--rd);font-style:inherit}
.rs .killer{margin-top:1em;padding:.8em 1em}.rs .killer small{opacity:.6;font-size:.75em;letter-spacing:.1em;text-transform:uppercase}.rs .killer b{display:block;font-size:1.5em}
.rs h2{margin:0 0 .6em;font-size:1.1em;letter-spacing:.14em;text-transform:uppercase;opacity:.75}
.rs .ring{display:flex;align-items:center;gap:1em;margin-bottom:1em}.rs .ring svg{width:5.4em;height:5.4em;transform:rotate(-90deg)}.rs .ring b{font-size:2.4em}.rs .ring small{display:block;opacity:.65;font-size:.8em}
.rs .opt{display:flex;align-items:center;gap:.8em;width:100%;padding:.7em 1em;margin-bottom:.5em;text-align:left;color:#fff;font:inherit;cursor:pointer;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.07);border-radius:.6em;pointer-events:auto}
.rs .opt:hover{background:rgba(255,255,255,.16)}.rs .opt.dis{opacity:.35;pointer-events:none}.rs .opt .ic{width:2.2em;height:2.2em;display:grid;place-content:center;border-radius:.5em;background:rgba(255,255,255,.12);font-weight:900}.rs .opt b{display:block;font-size:1.05em}.rs .opt small{opacity:.65;font-size:.8em}.rs .opt .pr{margin-left:auto;font-weight:800;font-size:1.15em}
.rs canvas{width:100%;height:5.5em;margin-top:.4em;border-radius:.5em;background:rgba(255,255,255,.05)}.rs .hint{font-size:.75em;opacity:.55;margin-top:.5em}
.end{text-align:center;max-width:90vw}.end h1{margin:0;font-size:4.6em;line-height:1;font-weight:900;font-style:italic}.end .pl{font-size:2.4em;font-weight:800;opacity:.9;margin-top:.1em}
.end .st{display:flex;gap:.6em;justify-content:center;margin:1.2em 0;flex-wrap:wrap}.end .st div{padding:.7em 1.2em;min-width:7em}.end .st b{display:block;font-size:1.9em}.end .st small{opacity:.6;font-size:.7em;letter-spacing:.1em;text-transform:uppercase}
.btn{pointer-events:auto;cursor:pointer;display:inline-block;margin:.3em;padding:.7em 1.6em;border-radius:.6em;border:0;font:800 1em inherit;font-family:inherit;color:#0a0f16;background:#fff;letter-spacing:.02em}.btn.alt{background:rgba(255,255,255,.14);color:#fff;border:1px solid rgba(255,255,255,.3)}.btn:hover{filter:brightness(1.12)}
.h-map{inset:5vh 5vw;display:none;pointer-events:auto;border-radius:1em;background:rgba(6,12,18,.92);border:1px solid rgba(255,255,255,.18);overflow:hidden}.h-map.show{display:block}.h-map canvas{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain}
.h-map .lg{position:absolute;left:1em;bottom:1em;padding:.6em 1em;font-size:.85em;display:flex;gap:1.2em}.h-map .lg i{display:inline-block;width:.8em;height:.8em;border-radius:50%;margin-right:.4em;vertical-align:middle}
.h-start{inset:0;display:grid;place-content:center;text-align:center;background:radial-gradient(ellipse at center,rgba(6,10,16,.5),rgba(2,4,8,.88));pointer-events:auto;cursor:pointer;text-shadow:none}
.h-start h1{margin:0;font-size:4.4em;font-weight:900;font-style:italic;letter-spacing:-.02em}.h-start p{margin:.2em 0 1.2em;color:var(--cy);font-weight:700;letter-spacing:.2em;text-transform:uppercase;font-size:.95em}
.h-start .keys{display:grid;grid-template-columns:repeat(2,auto);gap:.35em 1.6em;justify-content:center;font-size:.9em;text-align:left;margin:0 auto 1.4em;opacity:.9}.h-start .keys span{display:flex;gap:.5em;align-items:center}
.h-start .go{display:inline-block;padding:.7em 2.4em;background:#fff;color:#0a0f16;border-radius:.6em;font-weight:900;font-size:1.2em}
/* touch */
.brt{position:absolute;inset:0;pointer-events:none;z-index:5}.brt>*{pointer-events:auto}
.brt-stick{position:absolute;left:1.6em;bottom:6.4em;width:9em;height:9em;border-radius:50%;background:rgba(255,255,255,.07);border:2px solid rgba(255,255,255,.25)}.brt-stick i{position:absolute;left:2.6em;top:2.6em;width:3.8em;height:3.8em;border-radius:50%;background:rgba(255,255,255,.35)}
.brt-look{position:absolute;right:0;top:20%;width:46%;height:55%}
.brt button{position:absolute;border-radius:50%;background:rgba(10,14,22,.5);border:2px solid rgba(255,255,255,.4);color:#fff;font:800 .72em inherit;font-family:inherit;width:4.8em;height:4.8em;letter-spacing:.04em}
.brt button[data-b=fire]{right:1.6em;bottom:7.4em;width:6.4em;height:6.4em;border-color:rgba(255,120,100,.9);background:rgba(255,100,80,.25)}.brt button[data-b=jump]{right:8.6em;bottom:6em}.brt button[data-b=reload]{right:8.4em;bottom:11.4em;width:3.8em;height:3.8em}.brt button[data-b=interact]{right:1.8em;bottom:14.6em}.brt button[data-b=sprint]{left:11.5em;bottom:11.6em;width:3.8em;height:3.8em}.brt button[data-b=heal]{right:6.4em;bottom:16em;width:3.8em;height:3.8em}.brt button[data-b=map]{right:1em;top:15em;width:3.4em;height:3.4em}
@media (max-width:860px),(pointer:coarse){.h-compass{width:17em}.h-feed div:nth-child(n+4){display:none}.h-hot{transform:translateX(-50%) scale(.82);transform-origin:bottom center}.h-vit{bottom:.7em}.h-mini{width:10.5em;height:10.5em}.h-chips{top:12.2em;width:10.5em}.h-zone{top:16.2em;width:10.5em}.h-prompt{bottom:12em}.h-pick{display:none}.h-ammo .mag{font-size:2.6em}.h-quick{display:none}.rs{grid-template-columns:1fr}.rs h1{font-size:2.4em}}
`;

const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const pct = (v) => `${Math.max(0, Math.min(100, v * 100))}%`;
const wicon = (t) => ICON[t] || ICON.pistol;

export class BRHud {
  constructor({ container, sim, island, onPlayAgain, onExit }) {
    this.sim = sim; this.island = island; this.onPlayAgain = onPlayAgain; this.onExit = onExit;
    if (!document.getElementById('br-css')) { const st = document.createElement('style'); st.id = 'br-css'; st.textContent = CSS; document.head.appendChild(st); }
    const el = document.createElement('div'); el.className = 'brh';
    el.innerHTML = `
      <div class="h-vig"></div>
      <div class="h-compass"><div class="strip"></div></div><div class="h-head num">0°</div>
      <div class="h-obj g"><div class="dot"></div><div><small data-k="objL">STORM</small><b class="num" data-k="objV">--</b></div></div>
      <div class="h-mini"><canvas width="300" height="300"></canvas></div>
      <div class="h-chips"><div class="h-chip g"><b class="num" data-k="alive">100</b><small>Alive</small></div><div class="h-chip g"><b class="num" data-k="elims">0</b><small>Elims</small></div><div class="h-chip g"><b class="num" data-k="coins" style="color:var(--gd)">0</b><small>Coins</small></div></div>
      <div class="h-zone g"><svg viewBox="0 0 24 24"><path d="M12 2l7 18-7-4-7 4z"/></svg><span>Safe zone</span><b class="num" data-k="zdist">--</b></div>
      <div class="h-feed"></div>
      <div class="h-pick"></div>
      <div class="h-vit">
        <div class="h-using g"><span data-k="useIcon"></span><span data-k="useName"></span><div class="t"><i></i></div></div>
        <div class="h-bar sh"><svg class="ic" viewBox="0 0 24 24"><path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/></svg><div class="tr"><b></b></div><span class="v num" data-k="sh">0</span></div>
        <div class="h-bar hp"><svg class="ic" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="18" rx="2"/><rect x="3" y="9" width="18" height="6" rx="2"/></svg><div class="tr"><b></b></div><span class="v num" data-k="hp">150</span></div>
        <div class="h-quick"></div>
      </div>
      <div class="h-hot"></div>
      <div class="h-ammo"><div class="rn" data-k="wr"></div><div class="wn" data-k="wn"></div><div><span class="mag num" data-k="mag">--</span><span class="res num" data-k="res"></span></div><div class="md" data-k="md"></div></div>
      <div class="h-veh g"><div><span class="sp num" data-k="vsp">0</span><span class="un">KM/H</span></div><div class="nm" data-k="vnm"></div><div class="tr"><i data-k="vhp" style="background:var(--gr)"></i></div><div class="tr"><i data-k="ven" style="background:var(--cy)"></i></div></div>
      <div class="h-cross"><i class="t"></i><i class="b"></i><i class="l"></i><i class="r"></i><i class="dot"></i></div>
      <div class="h-hit"></div>
      <div class="h-reload"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="none" stroke="rgba(255,255,255,.2)" stroke-width="3"/><circle data-k="rl" cx="20" cy="20" r="17" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="106.8" stroke-dashoffset="106.8" stroke-linecap="round"/></svg></div>
      <div class="h-dn"></div><div class="h-arcs"></div>
      <div class="h-prompt g"><kbd>F</kbd><span data-k="ptxt"></span></div>
      <div class="h-elim"><small data-k="elS"></small><b data-k="elN"></b></div>
      <div class="h-bus g"><b>BATTLE BUS</b><span data-k="busT"></span></div>
      <div class="h-alt g"><small>ALT</small><div class="a num" data-k="alt">0</div><small>M</small><div class="ld"><i></i></div><div class="num" data-k="spd">0</div><small>KM/H</small></div>
      <div class="h-tip g" data-k="tip"></div>
      <div class="h-modal" data-k="respawn"></div>
      <div class="h-modal" data-k="end"></div>
      <div class="h-map"><canvas width="1024" height="1024"></canvas><div class="lg g"><span><i style="background:#ff3b6b"></i>You</span><span><i style="background:#b36bff"></i>Storm</span><span><i style="background:#fff"></i>Next safe zone</span><span><i style="background:#ffb42e"></i>Vehicles</span><span><i style="background:#ff4d5e"></i>Infested zones</span></div></div>
      <div class="h-start"><div><h1>BATTLE ROYALE</h1><p>100 players · Splat Island</p>
        <div class="keys"><span><kbd>WASD</kbd> move</span><span><kbd>Shift</kbd> sprint</span><span><kbd>C</kbd> slide</span><span><kbd>Q</kbd> dash</span><span><kbd>Mouse</kbd> aim · fire</span><span><kbd>Space</kbd> jump / glider</span><span><kbd>F</kbd> interact</span><span><kbd>1-5</kbd> weapons</span><span><kbd>Z X V B N</kbd> heal</span><span><kbd>M</kbd> map</span></div>
        <span class="go">DROP IN</span></div></div>`;
    container.appendChild(el);
    this.el = el;
    const $ = (s) => el.querySelector(s);
    this.$ = $; this.k = (k) => el.querySelector(`[data-k="${k}"]`);
    this.R = { vig: $('.h-vig'), strip: $('.h-compass .strip'), head: $('.h-head'), obj: $('.h-obj'), mini: $('.h-mini canvas'), feed: $('.h-feed'), pick: $('.h-pick'), using: $('.h-using'), shBar: $('.h-bar.sh .tr b'), hpBar: $('.h-bar.hp .tr b'), hpRow: $('.h-bar.hp'), quick: $('.h-quick'), hot: $('.h-hot'), veh: $('.h-veh'), ammo: $('.h-ammo'), cross: $('.h-cross'), hit: $('.h-hit'), reload: $('.h-reload'), dn: $('.h-dn'), arcs: $('.h-arcs'), prompt: $('.h-prompt'), elim: $('.h-elim'), bus: $('.h-bus'), alt: $('.h-alt'), altMark: $('.h-alt .ld i'), tip: this.k('tip'), start: $('.h-start'), map: $('.h-map'), zone: $('.h-zone svg') };
    this.mctx = this.R.mini.getContext('2d'); this.mapCtx = $('.h-map canvas').getContext('2d');
    const common = { localRoads: island.localRoads, landmarks: island.landmarks, houses: island.houses };
    this.baseClean = renderMinimap(island.terrain, { ...common, labels: false }, 1024);
    this.baseFull = renderMinimap(island.terrain, { ...common, labels: true }, 1024);
    // compass strip (0.3em per degree)
    let s = '';
    for (let d = 0; d < 720; d += 5) { const deg = d % 360, major = deg % 15 === 0; const card = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[deg]; s += `<i class="${major ? 'm' : ''}" style="left:${d * 0.3}em"></i>`; if (card) s += `<span class="card" style="left:${d * 0.3}em">${card}</span>`; else if (deg % 30 === 0) s += `<span style="left:${d * 0.3}em">${deg}</span>`; }
    s += '<span class="zone" data-k="zmark" style="display:none">◆</span>';
    this.R.strip.innerHTML = s; this.zmark = this.k('zmark');
    this.slotEls = Array.from({ length: 5 }, (_, i) => { const d = document.createElement('div'); d.className = 'h-slot empty'; d.innerHTML = `<kbd>${i + 1}</kbd><span class="ico"></span><b class="mg num"></b><div class="rb"></div>`; this.R.hot.appendChild(d); return d; });
    this.quickEls = HEAL_KEYS.map((k, i) => { const d = document.createElement('div'); d.className = 'h-q off'; d.innerHTML = `<kbd>${HEAL_KEY_CAP[i]}</kbd><span style="color:${HEAL_COL[k]}">${HEAL_ICON[k].replace('<svg', '<svg fill="currentColor"')}</span><b class="num">0</b>`; this.R.quick.appendChild(d); return d; });
    this.t = 0; this.hitT = 0; this.hitKind = ''; this.kick = 0; this._pAcc = 1; this.last = {}; this.lookYaw = 0; this.rsKey = ''; this.endShown = false; this.lastKiller = null; this.rsTotal = 0;
  }

  onStart(fn) { this.R.start.addEventListener('click', () => { this.R.start.style.display = 'none'; fn(); }); }
  toggleMap() { this.R.map.classList.toggle('show'); }
  get mapOpen() { return this.R.map.classList.contains('show'); }
  set(k, v) { const e = this.k(k); if (e && this.last[k] !== v) { this.last[k] = v; e.textContent = v; } }

  // ------------------------------------------------------------------ events
  onEvent(e) {
    const sim = this.sim, name = (id) => (id === 0 ? 'You' : sim.actors[id]?.name || 'Someone');
    if (e.type === 'kill') {
      const d = document.createElement('div'); d.className = e.killer === 0 ? 'me' : e.victim === 0 ? 'dead' : '';
      if (e.killer != null && e.killer >= 0) d.innerHTML = `<b style="color:${e.killer === 0 ? 'var(--gr)' : '#fff'}">${name(e.killer)}</b>${e.weapon ? wicon(e.weapon) : '<i>▸</i>'}<b style="color:${e.victim === 0 ? 'var(--rd)' : '#fff'}">${name(e.victim)}</b>`;
      else d.innerHTML = `<b>${name(e.victim)}</b><i>${{ storm: 'was caught in the storm', zombie: 'was eaten by a zombie', plant: 'was devoured by a plant', drowned: 'drowned', crash: 'crashed' }[e.cause] || 'was eliminated'}</i>`;
      this.R.feed.appendChild(d); setTimeout(() => d.remove(), 7000); while (this.R.feed.children.length > 5) this.R.feed.firstChild.remove();
      if (e.victim === 0) this.lastKiller = { id: e.killer, weapon: e.weapon, cause: e.cause };
      if (e.killer === 0) { this.k('elN').textContent = name(e.victim).toUpperCase(); this.k('elS').textContent = `ELIMINATED  +${MATCH.killCoins} ◈`; this.R.elim.classList.remove('on'); void this.R.elim.offsetWidth; this.R.elim.classList.add('on'); this.hitKind = 'kill'; this.hitT = 0.35; }
    } else if (e.type === 'pickup' && e.a === 0) {
      const d = document.createElement('div'); d.style.borderLeftColor = e.rarity != null ? RARITY_COLOR[e.rarity] : e.kind === 'coin' ? 'var(--gd)' : '#fff'; d.textContent = e.what; this.R.pick.appendChild(d); setTimeout(() => d.remove(), 3000); while (this.R.pick.children.length > 4) this.R.pick.firstChild.remove();
    } else if (e.type === 'damage' && e.to === 0 && e.fx !== undefined) this._arc(e.fx, e.fz);
    else if (e.type === 'damage' && e.from === 0) { this.hitKind = e.head ? 'hs' : ''; this.hitT = 0.14; this._num(e.amount, e.head); }
    else if (e.type === 'zombieHit' && e.from === 0) { this.hitKind = ''; this.hitT = 0.14; this._num(e.amount, false); }
    else if (e.type === 'shot' && e.a === 0) this.kick = 1;
  }
  _num(a, head) { const d = document.createElement('div'); d.textContent = Math.round(a); d.style.color = head ? 'var(--gd)' : '#fff'; d.style.fontWeight = '800'; d.style.fontStyle = 'italic'; d.style.fontSize = head ? '1.7em' : '1.3em'; d.style.marginLeft = `${(Math.random() - 0.5) * 2}em`; this.R.dn.appendChild(d); setTimeout(() => d.remove(), 1000); while (this.R.dn.children.length > 8) this.R.dn.firstChild.remove(); }
  _arc(fx, fz) {
    const p = this.sim.player, bearing = (Math.atan2(fx - p.pos.x, -(fz - p.pos.z)) * 180) / Math.PI, heading = (((-this.lookYaw * 180) / Math.PI) % 360 + 360) % 360;
    const w = document.createElement('div'); w.className = 'dm'; w.style.transform = `rotate(${bearing - heading}deg)`; w.innerHTML = '<i></i>'; this.R.arcs.appendChild(w);
    requestAnimationFrame(() => { w.style.opacity = '0'; }); setTimeout(() => w.remove(), 1400);
  }

  // ------------------------------------------------------------------ per frame
  update(dt, view, info, lookYaw) {
    this.t += dt; this.lookYaw = lookYaw;
    const sim = this.sim, p = sim.player, st = sim.storm, R = this.R;
    const heading = (((-lookYaw * 180) / Math.PI) % 360 + 360) % 360;
    // compass
    R.strip.style.transform = `translateX(${-(heading + 360) * 0.3}em)`;
    this.set('head', ''); R.head.textContent = `${Math.round(heading)}°`;
    const dx = st.center.x - p.pos.x, dz = st.center.z - p.pos.z, zb = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360, zd = Math.hypot(dx, dz);
    this.zmark.style.display = sim.phase === 'live' ? '' : 'none'; this.zmark.style.left = `${(zb + (Math.abs(zb - heading) > 180 ? (zb < heading ? 360 : 0) : 0) + 360) * 0.3}em`;
    // objective
    const live = sim.phase === 'live' || sim.phase === 'ended';
    if (live) { const left = st.shrinking ? st.shrink - st.t : st.hold - st.t; this.set('objL', st.shrinking ? 'STORM CLOSING' : 'STORM FORMS IN'); this.set('objV', fmt(left)); R.obj.classList.toggle('close', st.shrinking); } else { this.set('objL', 'BATTLE BUS'); this.set('objV', 'JUMP'); R.obj.classList.remove('close'); }
    this.set('alive', String(sim.aliveCount)); this.set('elims', String(p.kills)); this.set('coins', String(Math.floor(p.coins)));
    const toEdge = Math.round(Math.max(0, zd - st.radius)); this.set('zdist', sim.inStorm(p.pos) ? `${Math.round(zd - st.radius)} m` : `${Math.round(st.radius - zd)} m in`);
    R.zone.style.transform = `rotate(${zb - heading}deg)`; void toEdge;
    // vitals
    const hp = Math.max(0, p.hp), sh = Math.max(0, p.shield);
    R.hpBar.style.width = pct(hp / MAX_HP); R.shBar.style.width = pct(sh / MAX_SHIELD); this.set('hp', String(Math.ceil(hp))); this.set('sh', String(Math.ceil(sh)));
    R.hpRow.classList.toggle('low', p.alive && hp < 40);
    R.vig.classList.toggle('storm', p.alive && live && sim.inStorm(p.pos)); R.vig.classList.toggle('low', p.alive && hp < 40);
    if (p.using) { R.using.classList.add('on'); const h = HEAL_ICON[p.using.type]; this.k('useIcon').innerHTML = h; this.set('useName', HEALS[p.using.type].name); R.using.querySelector('.t i').style.width = pct(1 - p.using.t / p.using.dur); } else R.using.classList.remove('on');
    HEAL_KEYS.forEach((k, i) => { const q = this.quickEls[i]; q.classList.toggle('off', !p.heals[k]); const b = q.querySelector('b'); const v = String(p.heals[k]); if (b.textContent !== v) b.textContent = v; });
    // hotbar
    p.slots.forEach((w, i) => {
      const s = this.slotEls[i]; const key = w ? `${w.type}${w.rarity}` : ''; if (s._k !== key) { s._k = key; s.classList.toggle('empty', !w); s.querySelector('.ico').innerHTML = w ? wicon(w.type) : ''; const rb = s.querySelector('.rb'); rb.style.background = w ? RARITY_COLOR[w.rarity] : 'transparent'; s.style.boxShadow = w ? `0 0 .9em ${RARITY_COLOR[w.rarity]}55` : ''; }
      s.classList.toggle('sel', i === p.cur); const mg = s.querySelector('.mg'); const m = w ? String(w.mag) : ''; if (mg.textContent !== m) mg.textContent = m;
    });
    // ammo / vehicle
    const veh = p.alive && p.state === 'vehicle' ? p.vehicle : null;
    R.veh.style.display = veh ? 'block' : 'none'; R.ammo.style.display = veh ? 'none' : '';
    const w = p.slots[p.cur];
    if (veh) { this.set('vsp', String(Math.round(Math.abs(veh.speed) * 3.6))); this.set('vnm', `${veh.type === 'bike' ? 'FLUX HOVERBIKE' : 'AEGIS HOVER-BUGGY'}  ·  F EXIT  ·  SHIFT BOOST`); this.k('vhp').style.width = pct(veh.hp / (veh.type === 'bike' ? 260 : 520)); this.k('ven').style.width = pct(veh.energy / 100); }
    else if (w) { const d = WEAPONS[w.type]; this.set('wr', RNAME[w.rarity]); R.ammo.querySelector('.rn').style.color = RARITY_COLOR[w.rarity]; this.set('wn', d.name); this.set('mag', p.reloadT > 0 ? '···' : String(w.mag)); this.set('res', `/ ${p.ammo[d.ammo]}`); this.set('md', d.auto ? 'AUTO' : d.pellets > 1 ? 'PUMP' : 'SEMI'); } else { this.set('wr', ''); this.set('wn', 'UNARMED'); this.set('mag', '--'); this.set('res', ''); this.set('md', ''); }
    // crosshair
    this.kick = Math.max(0, this.kick - dt * 5); const spd = Math.hypot(p.vel.x, p.vel.z), gap = 0.55 + Math.min(1.6, spd * 0.12) + this.kick * 0.9 + (p.state === 'ground' && !p.grounded ? 0.8 : 0);
    const ch = R.cross; ch.style.display = p.alive && p.state === 'ground' ? '' : 'none'; ch.querySelector('.t').style.top = `${-gap - 0.65}em`; ch.querySelector('.b').style.top = `${gap}em`; ch.querySelector('.l').style.left = `${-gap - 0.65}em`; ch.querySelector('.r').style.left = `${gap}em`;
    this.hitT = Math.max(0, this.hitT - dt); R.hit.className = `h-hit${this.hitT > 0 ? ' on' : ''}${this.hitKind ? ' ' + this.hitKind : ''}`;
    if (p.reloadT > 0 && w) { R.reload.style.display = 'block'; const tot = WEAPONS[w.type].reload; this.k('rl').setAttribute('stroke-dashoffset', String(106.8 * (p.reloadT / tot))); } else R.reload.style.display = 'none';
    // panels
    const bus = p.alive && (p.state === 'bus' || p.state === 'flight');
    R.bus.style.display = bus ? 'block' : 'none';
    if (bus) { let n = 0; for (const a of sim.actors) if (a.state === 'bus' || a.state === 'flight') n++; this.set('busT', `SPACE to jump · ${n} still on board`); }
    const fall = p.alive && (p.state === 'freefall' || p.state === 'glide');
    R.alt.style.display = fall ? 'block' : 'none';
    if (fall) { const agl = Math.max(0, p.pos.y - Math.max(0, this.island.heightAt(p.pos.x, p.pos.z))); this.set('alt', String(Math.round(agl))); this.set('spd', String(Math.round(Math.hypot(p.vel.x, p.vel.y, p.vel.z) * 3.6))); R.altMark.style.top = pct(1 - Math.min(1, agl / 420)); }
    const tip = fall ? (p.state === 'freefall' ? 'SPACE — open umbrella glider  ·  W dive  ·  S slow' : 'Gliding — W A S D to steer') : veh ? '' : !p.alive && sim.phase !== 'ended' ? '' : '';
    R.tip.style.display = tip ? 'block' : 'none'; this.set('tip', tip);
    // prompt
    this._pAcc += dt; if (this._pAcc > 0.1) { this._pAcc = 0; const t = p.alive && p.state === 'ground' ? this._prompt(p) : ''; R.prompt.style.opacity = t ? 1 : 0; this.set('ptxt', t); }
    this._minimap(p, st);
    if (this.mapOpen) this._fullMap(p, st);
    if (sim.phase === 'ended' || p.out) this._end(p); else if (!p.alive && sim.phase !== 'lobby') this._respawn(p); else if (this.rsKey) { this.k('respawn').classList.remove('show'); this.rsKey = ''; }
  }
  _prompt(p) {
    const sim = this.sim; let best = null, bd = 99;
    for (const v of sim.vehicles) if (v.alive && (!v.driver || v.passengers.length < 3)) { const d = Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z); if (d < 4.5 && d < bd) { bd = d; best = `Drive ${v.type === 'bike' ? 'Flux Hoverbike' : 'Aegis Hover-Buggy'}`; } }
    for (const pt of sim.lootPts) if (!pt.taken && Math.abs(pt.y - p.pos.y) < 3) { const d = Math.hypot(pt.x - p.pos.x, pt.z - p.pos.z); if (d < 3.2 && d <= bd) { bd = d; best = pt.type === 'chest' ? 'Open chest' : 'Search'; } }
    sim._near(sim.itemCells, p.pos.x, p.pos.z, 3.2, 24, (it) => { if (it.kind === 'weapon') { const d = Math.hypot(it.x - p.pos.x, it.z - p.pos.z); if (d < bd) { bd = d; best = `Take ${WEAPONS[it.type].name} · ${RNAME[it.rarity]}`; } } });
    return best || '';
  }
  _minimap(p, st) {
    const c = this.mctx, S = 300, W = 640, sc = S / W; c.clearRect(0, 0, S, S);
    const win = (W / 3200) * 1024, px = ((p.pos.x + 1600) / 3200) * 1024, pz = ((p.pos.z + 1600) / 3200) * 1024;
    c.drawImage(this.baseClean, px - win / 2, pz - win / 2, win, win, 0, 0, S, S);
    const wm = (x, z) => [(x - p.pos.x) * sc + S / 2, (z - p.pos.z) * sc + S / 2];
    c.save(); c.beginPath(); c.rect(0, 0, S, S); c.clip();
    // storm outside the circle
    c.fillStyle = 'rgba(150,70,255,.28)'; c.beginPath(); c.rect(0, 0, S, S); const [sx, sz] = wm(st.center.x, st.center.z); c.arc(sx, sz, st.radius * sc, 0, Math.PI * 2, true); c.fill('evenodd');
    c.lineWidth = 3; c.strokeStyle = 'rgba(179,107,255,1)'; c.beginPath(); c.arc(sx, sz, st.radius * sc, 0, 7); c.stroke();
    if (st.next) { c.strokeStyle = '#fff'; c.lineWidth = 2; const [nx, nz] = wm(st.next.x, st.next.z); c.beginPath(); c.arc(nx, nz, st.next.r * sc, 0, 7); c.stroke(); }
    c.fillStyle = '#ffb42e'; for (const v of this.sim.vehicles) if (v.alive && Math.abs(v.pos.x - p.pos.x) < W / 2 && Math.abs(v.pos.z - p.pos.z) < W / 2) { const [x, z] = wm(v.pos.x, v.pos.z); c.fillRect(x - 2.5, z - 2.5, 5, 5); }
    c.fillStyle = '#ff4d5e'; for (const z of this.sim.zombies) if (z.alive && z.state === 'chase' && Math.abs(z.pos.x - p.pos.x) < W / 2 && Math.abs(z.pos.z - p.pos.z) < W / 2) { const [x, y] = wm(z.pos.x, z.pos.z); c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
    c.restore();
    // view cone + player arrow
    c.save(); c.translate(S / 2, S / 2); c.rotate(-this.lookYaw);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 70); g.addColorStop(0, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 70, -Math.PI / 2 - 0.6, -Math.PI / 2 + 0.6); c.closePath(); c.fill();
    c.fillStyle = '#ff3b6b'; c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, -11); c.lineTo(8, 9); c.lineTo(0, 4); c.lineTo(-8, 9); c.closePath(); c.fill(); c.stroke(); c.restore();
  }
  _fullMap(p, st) {
    const c = this.mapCtx; c.clearRect(0, 0, 1024, 1024); c.drawImage(this.baseFull, 0, 0);
    const m = (x, z) => [((x + 1600) / 3200) * 1024, ((z + 1600) / 3200) * 1024];
    c.fillStyle = 'rgba(150,70,255,.28)'; c.beginPath(); c.rect(0, 0, 1024, 1024); const [sx, sz] = m(st.center.x, st.center.z); c.arc(sx, sz, (st.radius / 3200) * 1024, 0, Math.PI * 2, true); c.fill('evenodd');
    c.lineWidth = 4; c.strokeStyle = '#b36bff'; c.beginPath(); c.arc(sx, sz, (st.radius / 3200) * 1024, 0, 7); c.stroke();
    if (st.next) { c.strokeStyle = '#fff'; const [nx, nz] = m(st.next.x, st.next.z); c.beginPath(); c.arc(nx, nz, (st.next.r / 3200) * 1024, 0, 7); c.stroke(); }
    const b = this.sim.bus && !this.sim.bus.over ? this.sim.bus : this.sim.pass;
    if (b) { c.strokeStyle = 'rgba(255,255,255,.7)'; c.setLineDash([10, 8]); c.lineWidth = 3; c.beginPath(); const a0 = m(b.pos.x - b.dir.x * 3000, b.pos.z - b.dir.z * 3000), a1 = m(b.pos.x + b.dir.x * 3000, b.pos.z + b.dir.z * 3000); c.moveTo(a0[0], a0[1]); c.lineTo(a1[0], a1[1]); c.stroke(); c.setLineDash([]); const [bx, bz] = m(b.pos.x, b.pos.z); c.fillStyle = '#fff'; c.beginPath(); c.arc(bx, bz, 7, 0, 7); c.fill(); }
    c.fillStyle = '#ffb42e'; for (const v of this.sim.vehicles) if (v.alive) { const [x, z] = m(v.pos.x, v.pos.z); c.fillRect(x - 3, z - 3, 6, 6); }
    c.fillStyle = '#ff3b6b'; const [x, z] = m(p.pos.x, p.pos.z); c.beginPath(); c.arc(x, z, 9, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke();
  }

  // ------------------------------------------------------------------ respawn + end screens
  _respawn(p) {
    const sim = this.sim, o = sim.respawnOptions(p), el = this.k('respawn'); el.classList.add('show');
    const killerName = p.killer != null && p.killer >= 0 ? sim.actors[p.killer]?.name : null;
    const kw = this.lastKiller?.weapon;
    const key = `${p.awaiting}|${o.available}|${o.cost}|${Math.floor(p.coins)}|${o.lootValue}|${o.hasBeacon}|${p.out}|${Math.floor(o.nextIn / 5)}`;
    if (!this.rsTotal || o.nextIn > this.rsTotal) this.rsTotal = Math.max(1, o.nextIn);
    if (this.rsKey !== key) {
      this.rsKey = key;
      const left = `<div><h1>YOU WERE<br><em>ELIMINATED</em></h1><div class="killer g"><small>${killerName ? 'Eliminated by' : 'Cause'}</small><b>${killerName || ({ storm: 'The storm', zombie: 'A zombie', plant: 'A plant zombie', drowned: 'Drowning', crash: 'A crash' }[p.deathCause] || 'The island')}</b>${kw ? `<span style="opacity:.7">${WEAPONS[kw]?.name || ''}</span>` : ''}</div><p style="opacity:.65;margin-top:1em">Placement #${p.placement || sim.aliveCount + 1} so far</p></div>`;
      let right;
      if (p.awaiting) right = `<div class="g" style="padding:1.2em 1.4em"><h2>Respawn queued</h2><div class="ring"><b class="num" data-k="rsT">${fmt(o.nextIn)}</b><div>until boarding<small>Flight #${(p.awaitPass ?? 0) + 1}</small></div></div><p style="opacity:.7;margin:0">You will rejoin from the respawn transport with a starter kit.</p></div>`;
      else if (!o.available) right = `<div class="g" style="padding:1.2em 1.4em"><h2>No more respawn flights</h2><p style="opacity:.75">The last flight has left. Final placement <b>#${p.placement}</b>.</p><button class="btn" data-a="exit">Exit</button></div>`;
      else right = `<div class="g" style="padding:1.2em 1.4em"><h2>Respawn flight</h2><div class="ring"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="4"/><circle data-k="rsR" cx="22" cy="22" r="19" fill="none" stroke="#29e0ff" stroke-width="4" stroke-linecap="round" stroke-dasharray="119.4" stroke-dashoffset="0"/></svg><div><b class="num" data-k="rsT">${fmt(o.nextIn)}</b><small>until flight #${o.passIndex + 1} departs</small></div></div>
        <button class="opt ${o.canPay ? '' : 'dis'}" data-a="coins"><span class="ic" style="color:var(--gd)">◈</span><span><b>Pay coins</b><small>You have ◈ ${Math.floor(o.coins)}</small></span><span class="pr" style="color:var(--gd)">◈ ${o.cost}</span></button>
        <button class="opt ${o.canForfeit ? '' : 'dis'}" data-a="loot"><span class="ic">⎘</span><span><b>Forfeit loot</b><small>Your dropped loot is worth ◈ ${o.lootValue}</small></span><span class="pr">FREE</span></button>
        <button class="opt ${o.hasBeacon ? '' : 'dis'}" data-a="beacon"><span class="ic" style="color:var(--pu)">◆</span><span><b>Respawn Beacon</b><small>${o.hasBeacon ? 'Found next to you' : 'None nearby'}</small></span><span class="pr">FREE</span></button>
        <canvas width="480" height="90" data-k="rsC"></canvas><div class="hint">The price climbs until the last flight (${MATCH.passTimes.length} flights total) — after that, nobody can respawn. Enter = best option.</div></div>`;
      el.innerHTML = `<div class="rs">${left}${right}</div>`;
      el.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => { const a = b.dataset.a; if (a === 'exit') this.onExit?.(); else this.sim.requestRespawn(this.sim.player, a); this.rsKey = ''; }));
    }
    const t = el.querySelector('[data-k="rsT"]'); if (t) t.textContent = fmt(o.nextIn);
    const r = el.querySelector('[data-k="rsR"]'); if (r) r.setAttribute('stroke-dashoffset', String(119.4 * (1 - Math.max(0, Math.min(1, o.nextIn / this.rsTotal)))));
    const cv = el.querySelector('[data-k="rsC"]'); if (cv && this.t % 0.5 < 0.05) this._chart(cv);
  }
  _chart(cv) {
    const c = cv.getContext('2d'), W = cv.width, H = cv.height, T = MATCH.passTimes[MATCH.passTimes.length - 1]; c.clearRect(0, 0, W, H);
    const X = (t) => 12 + (t / T) * (W - 24), Y = (v) => H - 14 - ((v - MATCH.respawnBase) / (MATCH.respawnMax - MATCH.respawnBase)) * (H - 28);
    c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(12, 14 + i * ((H - 28) / 3)); c.lineTo(W - 12, 14 + i * ((H - 28) / 3)); c.stroke(); }
    c.strokeStyle = '#ffcf3a'; c.lineWidth = 2.5; c.beginPath(); for (let t = 0; t <= T; t += 10) { const x = X(t), y = Y(respawnCost(t)); if (t === 0) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke();
    c.fillStyle = '#29e0ff'; c.font = '11px system-ui'; MATCH.passTimes.forEach((pt, i) => { c.beginPath(); c.arc(X(pt), Y(respawnCost(pt)), 4, 0, 7); c.fill(); c.fillText(`#${i + 1}`, X(pt) - 6, Y(respawnCost(pt)) - 8); });
    const nx = X(Math.min(T, this.sim.matchT)); c.strokeStyle = '#fff'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(nx, 6); c.lineTo(nx, H - 8); c.stroke(); c.setLineDash([]); c.fillStyle = '#fff'; c.fillText('now', Math.min(W - 30, nx + 4), 14);
  }
  _end(p) {
    const sim = this.sim, el = this.k('end'); if (this.endShown) return; this.endShown = true; el.classList.add('show'); this.k('respawn').classList.remove('show');
    const won = sim.winner === p;
    el.innerHTML = `<div class="end"><h1 style="color:${won ? '#ffcf3a' : '#fff'}">${won ? 'VICTORY ROYALE' : 'GAME OVER'}</h1><div class="pl num">#${p.placement || sim.aliveCount} <span style="opacity:.5;font-size:.6em">of 100</span></div>
      <div class="st"><div class="g"><b class="num">${p.kills}</b><small>Eliminations</small></div><div class="g"><b class="num">${Math.round(p.damageDealt)}</b><small>Damage</small></div><div class="g"><b class="num">${fmt(sim.matchT)}</b><small>Time</small></div><div class="g"><b class="num">${p.respawns}</b><small>Respawns</small></div><div class="g"><b class="num" style="color:var(--gd)">${Math.floor(p.coins)}</b><small>Coins</small></div></div>
      <button class="btn" data-a="again">Play again</button><button class="btn alt" data-a="exit">Exit</button></div>`;
    el.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => (b.dataset.a === 'again' ? this.onPlayAgain?.() : this.onExit?.())));
  }
  dispose() { this.el.remove(); }
}
