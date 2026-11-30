# Real-map performance work (Nov 9, 2026)

Chris reports lag in the game. The immediate focus is frame-time spikes while playing and flying around `?realmap`. We have not measured FPS, GPU time or memory on Chris's machine, so the causes below are code-level candidates rather than a ranked profiler result.

## Changes started in this pass

- [x] Terrain tile normals now reuse the padded height grid. This removes four extra world-height lookups per terrain vertex; a high-detail tile has about 15,100 vertices including its skirts.
- [x] Real scenery placement is split into batches of 160 candidate cells per frame. The old instances stay visible until a complete new field is ready, avoiding a single large placement pass whenever the player moves 65 m.
- [x] An opt-in `?perf` readout shows FPS, median/95th/worst frame time, draw calls, triangles, geometry count, texture count, and the slowest terrain, road and scenery jobs each second. Use `/?realmap&perf` on the local game.
- [x] A small FPS counter is visible during normal gameplay without a URL flag. It can be turned off in Settings > HUD; `?perf` still opens the detailed readout.
- [x] Auto render scale uses device pixel ratio 1 on the real map. A player-selected scale still takes priority.
- [x] The real-map sun uses a 1024-pixel shadow map, and the shadow pass stops at night.
- [x] Terrain and road streaming limit visible geometry to the day/night fog distance. Distant terrain is hidden at night and remains cached until the usual drop radius.
- [x] Junction surfaces are split into 800 m spatial chunks, letting the renderer cull junctions outside the camera view.
- [ ] Confirm these changes in game: no new terrain cracks, no delayed or missing scenery, and smoother motion while flying.

## Measure before further quality tradeoffs

- [ ] Record FPS, median/95th/99th frame time, long main-thread tasks, GPU time if available, draw calls, triangles, JS heap and texture memory in the garage, open desert, dense roadside area and mountain area.
- [ ] Repeat while driving and while flying at normal and Shift speed, including a fresh load and a return trip across terrain-streaming boundaries.
- [ ] Compare the same route before/after each optimization. Keep a screenshot or coordinates for the worst hitch.

## Next likely bottlenecks to profile

- [ ] Terrain streaming: synchronous high-detail tile creation, up to eight coarse tiles in one frame, terrain material cost, and the per-frame scan over nearby tiles. Budget tile creation by time or move preprocessing off the main thread if the profiler confirms spikes.
- [ ] Road streaming: the ribbon updater scans every road piece about five times per second and builds pavement plus two shoulder meshes near the camera. Add spatial indexing or tile buckets if this appears in CPU profiles; avoid rebuilding unchanged pieces.
- [ ] Scenery: measure height/surface/road lookups, instance-buffer uploads, the number of visible trees/rocks, and `frustumCulled = false` on all scenery instances. Keep deterministic placement and avoid popping.
- [ ] GPU: inspect the 2048² sun shadow, shadow casters, draw calls, device pixel ratio, transparent road/shoulder layers, terrain texture array and per-pixel ground-detail shader. Add a measured quality preset rather than cutting all detail globally.
- [ ] Loading and memory: check model and texture ownership/disposal, streamed tile and road geometry lifetime, save/UI update work, and long GC pauses.

## Acceptance

- [ ] The real map should maintain stable frame pacing in the tested routes, with no visible hitch when a terrain tile, road piece or scenery field appears.
- [ ] Record the machine, browser, resolution and quality settings with the before/after numbers. Set a concrete FPS target after the baseline is measured.
- [ ] Keep road seams, terrain relief, shoulder visibility and scenery density acceptable after each optimization.

## Draw distance cap (Nov 21): everything but the ground vanishes past 650 m
- `worlds/drawDistance.js`: `DETAIL_RADIUS = 650` and `useNearSites` (only sites near you exist; re-checked every 0.4 s after you move 25 m).
- Utility poles + wires, roadside reflectors, curve-warning signs and place signs were drawn for the WHOLE map every frame (instanced with frustum culling off, or one group per sign with shadows). They now draw only within the radius. Roads (was 1300 m) and sites (was 900 m) also use it; scenery (520 m), flora (330 m) and buildings (500 m) were already inside it.
- Terrain stays out to the fog (up to 4.3 km by day) so the mountains remain visible; the fog now starts nearer (300 m by day) so the cutoff reads as haze. Change `DETAIL_RADIUS` to trade distance for frame rate.
- Not measured on Chris's machine yet: compare `?perf` draw calls before and after.

## Hitch fix (Nov 21): profiled a drive at 80 mph on ?realmap
CPU profile of 20 s driving (headless, so absolute times are inflated; the ranking is what matters): ~8.4 s building terrain tiles (`tileGeometry`/`put`, each calling the road-aware surface/height lookups in highways.js), ~5 s regrowing the grass field (`grassAt` for ~1,800 cells every 6 m), physics under 1 s.
- Terrain tiles are now built by a generator in ~4 ms slices per frame (`tileGen` in County.jsx; a fine tile was hundreds of ms in one frame). The fixed test world still builds tiles in one go.
- The grass field caches each 3.5 m cell and its ground height, so moving only computes the new strip at the edge (5.0 s -> 0.7 s in the same profile).
- The FPS counter (game/PerfHud.jsx) now shows avg, 1% low, worst frame, hitches/s, jitter, physics cost and the last hitch, to confirm on real hardware.
- Still heavy: the per-vertex surface lookup in tiles (`put`), and `pavedSurfaceAt`/`nearAll` in highways.js. Next step if hitches remain: cache the road lookup per tile or lower the fine-tile resolution (HI = 120).

## Ground lookups (Nov 29): same ground, half the work
Measured by flying the same 8.4 km route at 32 m/s, 3 m up (Highway 9, I-8, the desert east), with a CPU profile (headless Chromium on Chris's machine; ranking matters more than absolute times). Before: the terrain tiles were 59 s of the 262 s run, almost all of it the per-vertex `surface()` / `height()` lookups.
- `county.js masks()`: the ragged-edge warp is the same for every place at a point, so it is worked out once (was 7 times, 14 heightmap reads); places whose plain distance already clears their outer edge are 0 without it (exact bound from the blurred heightmap's lowest value).
- `county.js baseSurface()`: roads, water and the farm / site override decide first; the slope (three full height lookups) only after.
- `highways.js near() / nearAll()`: segment geometry in flat arrays and a squared-distance reject before the exact distance.
- `county.js nearRiver` (the race-road smoothing's water check, added in D4): a 250 m grid instead of every river segment per call.
- Results are bit-for-bit the same: 60,000 sampled heights and surfaces, all 425 roads' points and the 7 race courses match the previous build.

| | Before | After |
|---|---|---|
| `height()` | 4.4 us | 2.1 us |
| `surface()` | 23 us | 11.9 us |
| Map build on load (county.js) | 7.6 s | 4.4 s |
| Terrain tiles in the 8.4 km run | 59.5 s | 28.5 s |
| Average frame | 17.9 ms (56 fps) | 15.8 ms (63 fps) |
| 95% / 99% frame | 34.8 / 48.7 ms | 27.8 / 34.8 ms |
| Frames over 50 ms | 108 | 14 |
| Worst frame | 13.4 s | 0.29 s |

The median frame (13.9 ms) did not move: it is set by the GPU / display, so these changes show up as fewer and smaller hitches.
Tried and dropped: skipping unchanged scene matrices (a three.js patch). It cut matrix multiplies 63% but frame times did not change; the cost is walking ~5,800 objects, not the maths. Not worth a global patch.
Next candidates, by the same profile: the grass clumps (`CoverField`, 1.6 m cells, about 5 ms every 4 m you move), scene object count (~5,500, a few hundred move), the minimap redraw (~1%), and shader compiles on first sight (one 13 s stall at the start of the "before" run).
