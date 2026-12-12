# Splat Island — towns, interiors, culling and sky

## What changed

- **522 houses with full interiors** (was ~45 solid boxes). Every house has real door/window openings, floors, ceilings, stairs between floors, rooms with furniture (sofas, beds, kitchens, bathrooms, shop shelves, desks, crates…), ceiling lamps and loot points. 11 house kinds: cottage, house, villa, farmhouse, lodge, adobe, cabin, shop, apartment, tower, warehouse.
- **6 main towns**: Paintbrush Plaza (downtown with towers and apartments), Dune Bazaar (desert), Slush Hollow (snow ring village), Mossy Hollow (forest cabin town), Breakwater Docks (harbour district) and the new Maple Court (suburb).
- **12 hamlets** (clusters of 5–10 houses on a lane, dirt track to the nearest road) and **46 single houses hidden in the bush** (small pad, ring of bushes/trees around them).
- **Sky and clouds**: gradient dome with sun glow and cirrus, plus ~130–380 drifting cumulus puffs (one draw call, animated in the vertex shader). Cloud count follows the graphics tier.
- **Uses the game's graphics setting**: the island follows `QualityManager` tiers (`low … max`, plus AUTO). `map.html` now runs on the game's own `QualityManager`; the `G` key cycles it exactly like the in-game GFX button.

## Culling and streaming (`src/maps/splatIsland/streaming.js`)

| Technique | How it is done |
| --- | --- |
| Frustum culling | every cell mesh carries a bounding sphere; three.js culls them per camera |
| Distance culling | small props (rocks, bushes, cacti) vanish beyond 55–350 m by tier; landmarks beyond 0.85–4.2 km; house cells released beyond the LOD2 range |
| LOD — houses | L0 full interior (walkable) → L1 exterior shell with window/door quads → L2 box + roof (≈24 triangles) |
| LOD — trees/props | full model → low-poly model (≈20 triangles) → culled |
| LOD — terrain | 3 index-buffer LODs per chunk (stride 1/2/4) with skirts so there are no cracks |
| Occlusion culling | software terrain-horizon test: a ray is marched over the heightfield from the camera to each cell; cells behind hills are hidden (with hysteresis). Inside a house, everything beyond ~40 % of the normal range is dropped (room/interior culling) |
| Streaming / world partition | house geometry is generated on demand per 64 m cell, time-sliced to 1.5–4 ms/frame by tier; only houses near the player get interiors; colliders are generated near players only; far prop instance buffers are freed after 10 s out of range |
| Pooling | `ObjectPool` for house cell meshes and loot pickups (≤48 shown near the player, no allocation while moving); exported for bullets/tracers/effects |
| Governor | a frame-time governor shrinks every range down to 55 % when frames exceed 26 ms and recovers when healthy (on top of QualityManager's own auto tier) |
| Other | static meshes have `matrixAutoUpdate=false`; vertex colours and merged geometry (no textures); fog hides pop-in; L2 geometry for every cell is prebuilt once (a few ms) so the world is never empty |

Debug: press **C** in `map.html` to freeze culling at the current camera, then fly away and watch what the game would draw. The HUD shows draw calls, triangles, cell LOD counts, occluded cells, loot pickups and the range scale.

## Using it in the game

```js
const island = createSplatIsland({ quality: quality.tier });   // quality = the game's QualityManager
scene.add(island.group);
// every frame, after quality.update(...)
island.setTier(quality.tier);        // follow the graphics setting (tiers: low, medium, high, veryhigh, max)
island.applyView(camera, scene);     // far plane + fog suited to a BR map (QualityManager pulls the arena far plane in to ~130–190 m)
island.update(elapsed, camera);      // streaming, culling, LOD, clouds
island.queryColliders(x, z, r);      // walls, floors, stairs, trees, landmarks (box colliders use the same rot convention as before)
island.loot, island.takeLoot(id);    // 1.9 k loot points; pickups are pooled near the camera
```

`houses` (specs), `hamlets`, `stats.towns` (houses per town) are exposed for gameplay and UI.

## Collider format

`{ kind: 'box', x, z, hx, hz, rot, y0, y1 }` — world point to local: `lx = dx*cos(rot) - dz*sin(rot)`, `lz = dx*sin(rot) + dz*cos(rot)` with `dx = px - x`. Walls have real doorway gaps; floors are boxes (stair openings are left open), stair steps are 0.22 m boxes, so a standard step-up controller works (see `walkStep` in `preview.js`).

## Verified / not verified

- `npm run build` passes (also the first run after the island changes).
- A Node simulation walked and flew a camera through the island (plaza street, rooftop, inside a tower, forest town, meadow, snow valley behind hills, 285 m flight, map edge) with every tier: no exceptions; terrain-occlusion hid up to 58 house cells in the snow valley; inside-house detection, collider streaming and loot pooling all worked.
- Measured with a frustum estimate at the **high** tier: roughly 0.9 M triangles / 350 draw calls at street level in the dense plaza before the later 64 m cell change (which cuts the full-interior area to only houses near the player). Real GPU timings were not measured.
- **Not seen with eyes**: I could not render/inspect frames (sandbox resets prevented the headless-GL run on the final commit). Expect tuning of interiors (furniture placement, room proportions), cloud look and town layouts when you open `/map.html`.
