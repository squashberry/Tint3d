# Battle Royale mode

Click **BATTLE ROYALE** in the main menu (the button already fires `tint3d:play` with mode `battle-royale`; `main.js` now lazy-loads `src/br/game/`). You and 99 bots ride the battle bus over Splat Island, jump, glide, loot, fight, and try to be the last one standing. A dev entry also exists at `/br.html`.

## What is in the game

| Area | Implemented |
| --- | --- |
| Match | 100 combatants (you + 99 bots), battle bus, jump any time, freefall (dive/spread), umbrella glider (auto-opens low, SPACE to open earlier), storm in 7 shrinking circles, last one alive wins |
| Life | 150 HP + 100 shield (the arena uses 100 HP); time-to-kill is deliberately longer than multiplayer |
| Loot | 1.9 k loot points: chests and floor loot in houses/landmarks, 5 rarities, 6 weapons (pistol, SMG, pulse rifle, scatter cannon, rail lance, blast tube), ammo types, headshots, damage falloff |
| Recharge | Ink Bandage, Med Pod, Mini/Big Shield, Slurp Jelly (use with Z X C V B; hold-to-heal progress bar; damage interrupts) |
| Death | everything you carried drops where you fell; killer gets coins |
| Respawn | three **respawn flights** (default at 3:20, 7:20, 11:40 into the match). Cost grows with time (◈60 → ◈800 at the last flight). Pay coins **or** forfeit loot worth at least the cost **or** use a Respawn Beacon (rare loot) for free. After the last flight nobody can respawn |
| Zombies | walkers, runners, brutes in infested zones (Gloomwood, Magma Works, Timber Mill, lighthouse) |
| Plant zombies | snappers (melee) and spitters (acid) in Farmer's Fields, Mossy Hollow, lighthouse |
| Bots vs zombies | they fight when healthy and armed, or run (sprint 8.3 m/s beats walkers/brutes, and runners at 6 m/s) when weak, low on ammo or against a brute; plants are avoided unless the bot has a long-range weapon |
| Vehicles | Flux Hoverbike (fast, 1 seat) and Aegis Hover-Buggy (4 seats), boost, ramming damage, crash damage, explosions; bots use them to reach the storm circle |
| Bot AI | land at weighted POIs (crowd-aware), walk into houses to open chests, pick the best weapon for the range, strafe, flee when outnumbered or weak, heal when safe, rotate with the storm, hunt late in the match, use vehicles |
| Performance | 100 bots simulated in ~0.3 ms/tick (far bots use cheap movement, only nearby ones use wall collisions); only ~16 operator rigs are alive (nearest actors), farther ones are instanced markers |
| Graphics | uses the game's own `QualityManager` (same saved tier as multiplayer, AUTO included); island culling/LOD follow the tier |
| Breeze | during freefall: fov kick, 3D wind streaks around you, screen speed lines, camera shake and a procedural wind sound whose pitch/volume follow your speed (also a lighter version on fast vehicles) |
| HUD | health/shield bars, 5-slot hotbar with rarity colours, heal counters, ammo, minimap (rotating, storm + next circle, vehicles, chasing zombies), compass, full map (M), alive/elims/storm timer, coins, kill feed, pickup toasts, interact prompts, damage direction arcs, hit marker, freefall/glider/vehicle panels, respawn panel, victory/defeat screen, touch controls |

## Controls

WASD move · mouse look · LMB fire · RMB aim · Space jump / open glider / leave the bus · Shift sprint or dive · R reload · F or E interact (open chest, take weapon, enter/exit vehicle) · 1–5 weapon · Z X C V B heal items · M or Tab map · Enter best respawn option. Touch: virtual stick, look pad, FIRE/JUMP/RELOAD/USE/RUN/HEAL/MAP buttons.

## Files (`src/br/game/`)

`data.js` rules/weapons/items/enemies · `sim.js` match logic (headless-testable) · `botai.js` bot brain · `view.js` rendering, characters, effects, camera, audio · `hud.js` HUD · `controls.js` input · `index.js` entry (`startBattleRoyale()` / `stopBattleRoyale()`) · `dev.js` + `/br.html` dev entry.

## Verified / not verified

- `npm run build` passes on this branch (rebuilt on top of the current `main` because `main` gained `src/menu`).
- A headless simulation ran several complete 100-actor matches (up to ~19 min): no exceptions or NaNs, storm closes through all circles, zombies and plants attack, bots enter vehicles (46–64 times per match), respawn flights are used (up to 14 respawns), a winner is produced.
- **Not verified**: the rendered game. I could not look at frames or play it; a headless-browser smoke test of the final branch did not complete (the sandbox was shut down). Expect to tune: character facing (`window.BR_FACE`, default π), animation parameters, first-person/third-person camera feel, HUD layout on phones, weapon sounds.
- **Not included**: building/editing, INKFORGE pre-match lobby (the carrier sequence is still available at `/deploy.html`; the match starts directly on the battle bus), squads/online multiplayer (all 99 others are bots), weapon models per rarity.
