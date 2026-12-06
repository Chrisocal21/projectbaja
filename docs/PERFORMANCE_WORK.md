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

## Streaming focus (Dec 5): audit against the open-world reference, and S1
Chris (Dec 5): hold off on world plan G, focus on streaming / draw distance / frame rate. Reference: [research/OPEN_WORLD_STREAMING.md](./research/OPEN_WORLD_STREAMING.md).

**How to measure (Claude):** a second dev server on a detached worktree of HEAD (port 3017), so ChatGPT's edits don't reload the page;
`scratchpad/pw/baseline.mjs` visits a warm-up spot, then the garage, El Centro, the farm valley, open desert, the west hill climb and the
paddock, waits 20 s for the ground, then records 5 s of frames, draw calls, triangles, the time spent in `gl.render` and a 4 s CPU
profile. Headless Chromium with the GPU on Chris's machine, 1280x720, 11 am. Compare runs with each other, not with Chris's own numbers.

**What Baja already does, rule by rule:**

| Rule | Baja today |
|---|---|
| 1. Sectors in a ring, never blocking | Yes. 300 m terrain tiles in a ring out to the fog (4.5 km by day), built in 4 ms slices (11 ms when the ground near you is missing), dropped past 5.6 km. Roads: a ribbon per piece, rebuilt near you. Scenery fields re-placed in batches as you move. |
| 2. Detail levels + a merged far level | Terrain: fine tiles (120 segments) within 430 m, coarse (24 / 12) beyond, plus `TerrainBackdrop`, a 4.8 km stand-in sheet under everything (the "SLOD"). Roads: coarse past 380 m. Objects: mostly one level only. |
| 3. Swap distance by size | **Was missing** (one 650 m `DETAIL_RADIUS` for signs, poles and sites, and nothing at all for Walt's, Dusty's or El Centro). **S1 adds it for everything** (below). |
| 4. Look further ahead at speed | **Was missing** (the ring was centred on you). **S3 adds it** for terrain tiles (below). |
| 5. Parent stays until children load | Yes for terrain (coarse tile stays until the fine one is built; backdrop under all), and for scenery (old instances stay until the new field is ready). |
| 6. Population ring | Not needed yet (no traffic or pedestrians; birds and the train are tiny). |
| 7. Budgets | Readouts only (`?perf`, FPS counter). No budget the game enforces. |
| 8. Hide the edge | Yes: fog in the sky's colour, 300 m to 4.3 km by day, 40 m to 600 m at night. |
| 9. Floating origin | Not needed: the map is about 26 km from the middle at most; three.js draws relative to the camera in double precision and physics runs in double precision. Revisit if the map grows past about 50 km. |

**Baseline (before S1):** El Centro 16.7 fps, 400 draws; farm valley 23.5 fps, 1,618 draws; open desert 42.8 fps, 297 draws; west hill
climb 33.8 fps, 457 draws; paddock 24.1 fps, 1,937 draws, 3.7M triangles. Where the draws went at the paddock (per frame, shadow pass
included): your own car about 200 (the Classic GLB has ~200 parts), **Walt's garage interior about 330 from 2.4 km away**, Dusty's and
the cars there about 90 from 2.6 km. Biggest meshes: the old classic-map `Scrub` (4,200 bushes over the 6 km square, one set, 336k
triangles every frame wherever you were), road furniture (3,729 posts) and rest areas / gas stations (6,157 boxes), each one set over
the whole map. CPU: the road lookup (`highways.js nearAll`, `pavedSurfaceAt`) is 10-30% of the frame near roads, even standing still.

**S1, size-based culling (done Dec 5):** `worlds/sizeCull.js` adds one test to three.js's own culling: anything smaller than 1 pixel
(radius) on screen is not drawn and casts no shadow (a 10 cm lens goes at about 60 m, a 1 m crate at about 620 m, an 8 m barn past the
fog). Glowing things (lamps, signals, lit windows) and anything marked `userData.keepFar` are exempt. It works on the camera each draw
uses, so moving things are judged where they are. `worlds/ChunkedInstances.jsx` splits a map-wide instanced set into 600 m squares,
each judged by one copy at its nearest edge; Scrub, the road furniture and the rest areas / gas stations now use it. Real map only.

| | before | after S1 |
|---|---|---|
| El Centro | 16.7 fps, 400 draws, 1.82M tris | 28.4 fps, 451 draws, 1.51M tris |
| Farm valley | 23.5 fps, 1,618 draws, 2.99M tris | 28.4 fps, 955 draws, 2.47M tris |
| Open desert | 42.8 fps, 297 draws, 2.10M tris | 38.8 fps, 289 draws, 1.70M tris |
| West hill climb | 33.8 fps, 457 draws, 2.49M tris | 35.0 fps, 445 draws, 2.08M tris |
| Paddock | 24.1 fps, 1,937 draws, 3.73M tris | 33.8 fps, 921 draws, 3.10M tris |

`gl.render` time at the paddock 27 -> 17 ms, farm valley 24 -> 18 ms. Screenshots before and after at every spot look the same.
(El Centro's frame is set by the CPU road lookup, so its number moves more from run to run; open desert was within run-to-run noise.)

**S2, the road lookups (done Dec 5):** a second, fine grid (25 m cells) of paved segments only for the short questions (paved here?
in the lanes? a higher road?), and blocks of 8 segments with a box round each for the wide ones (`near`, `nearAll`, reach 130 m). The
rail crossing search (F2) tested every road segment against every track segment: 2.5 s on the first ground lookup; now a grid. Node
bench (`scratchpad/bench/ground2.mjs`, 80,000 points; fingerprint of every height, surface, paved and lanes answer and the rail
crossings identical before and after): `height` 8.0 -> 7.2 us, `surface` 44 -> 24 us, paved lookups 35 -> 3.9 us, first ground lookup
2.6 s -> 0.17 s. In the game (after S1): El Centro 28 -> 32 fps, open desert 39 -> 46, west hill climb 35 -> 40, farm valley 28 -> 31,
paddock 34 (same), garage 40 -> 42; **the worst frame on first arriving went from 20.6 s to 56 ms.**

**S3, look ahead at speed (done Dec 5):** the terrain streamer keeps a smoothed velocity (a teleport resets it) and builds tiles outward
from where you will be in 5 s (at most 500 m ahead); fine tiles are built when near you or that point; a queued fine tile you have
already passed is dropped. Standing still it is as before. Flying the Nov 29 route (8.4 km, 3 m up) at 45 m/s (100 mph): coarse
ground under you 10.7% -> 0% of frames; 200 m ahead 26.7% -> 7.9%; frame times the same (43 / 42 fps, median 20.9 ms both).

**S4a, the wheels' road lookup (done Dec 5):** `nearAll` (every road within 130 m of a point, each at its nearest point) ran `Math.hypot`
on every segment that came nearer as it walked a road; now it compares squared distances and runs hypot only on each road's few
candidates at the end, picking the first lowest in the same order, so the answers are identical (fingerprints of 80,000 points and of
four-wheel drives through town and desert unchanged). Node bench (`scratchpad/bench/drive.mjs`, old and new alternated): a wheel's
height in town 12.9 -> 7.2 us, its surface 52 -> 33 us (the surface takes three graded heights for the slope). A memo of the last point
was tried and measured no better, so it was left out. In the game (same run conditions, old then new): El Centro 30.1 -> 43.6 fps,
farm valley 26.4 -> 35.6, garage 37.6 -> 43.1, west hill climb 36.8 -> 41.8, paddock 30.3 -> 33.5, open desert 44.0 -> 47.4; `nearAll`
in El Centro 16% -> 5.5% of the CPU.

**S4, the draw budget (done Dec 5):** each big system's root group carries `userData.budget` (County.jsx: ground, roads, roadside,
plants, farms, town, rail, racing, home, wildlife; DriveWorld.jsx: cars, items, sky). With `?perf` the counter counts one frame a second
by system (`game/drawBudget.js` wraps `gl.renderBufferDirect` for that frame and reads what each draw adds to three's counters),
main pass and shadow pass apart, and marks anything over its budget. The "Draw" line now shows the whole frame (it used to show only
the frame's last render, often a 2-draw extra pass). Budgets (PROPOSAL) are the worst of six spots plus about 20%. What it shows:

| spot | biggest systems (draws + shadow draws, triangles) |
|---|---|
| garage | home 59 + 668 shadow; cars 220 + 212 shadow; plants 1.2M tris |
| El Centro | cars 220 + 212 shadow; town 602k tris; plants 415k tris |
| farm valley | **home 343 draws from 750 m away**; cars 220; plants 901k tris |
| open desert | cars 220; plants 995k tris |
| west hill climb | cars 221; plants 102 draws, 1.28M tris |
| paddock | cars 221; **home 185 draws from 2.5 km away**; racing 127; plants 1.32M tris |

**Next (PROPOSAL, in order):**
- Glowing things by day (done Dec 5): the size cull kept anything with an emissive colour however small, day or night; now only once
  it gets dark (`setGlowFar`, set by the sky). Paddock 842 -> 790 draws by day, farm valley home 343 -> 319.
- Home draws from far off (319 at the farm valley, 153 at the paddock): Walt's garage and yard are dozens of separate box meshes,
  each still a few pixels at 750 m, so the size rule rightly keeps them. The fix is the reference's parent/child swap (HLOD): past
  ~300 m, one merged stand-in for the whole place. PROPOSAL; touches the garage scene (`worlds/Home.jsx`), check with ChatGPT's Part 3.
- Shadows out of view (done Dec 5): the lamps cast no shadows; it was the sun's shadow map, redrawn every frame with every caster
  within 18-36 m: 940 shadow draws a frame in the garage, twice the picture itself. Now the sun's shadow pass skips a caster when its
  shadow can't be in view (`shadowSeen` in `worlds/sizeCull.js`: the stretch of sunlight from the caster down to 40 m below you is
  wholly outside one side of the view). Garage 940 -> 281 shadow draws in the car, 933 -> 85 on foot; screenshots with it on and off
  differ only in moving things (windmill, train, FPS text). FPS, alternating on / off: garage on foot 41 -> 51, in the car 31 -> 35;
  town and paddock the same. `window.__shadowTrim.on = false` switches it off for checking.
- Plants (measured Dec 5, not worth doing yet): per frame they are ~830k triangles at the hill climb and ~730k at the paddock (the
  HUD's 1.3M likely caught two renders in one count); each Flora tree is a full 10.5k-triangle model at any distance, and the grass
  fields are drawn round you, behind too. But hiding the whole plants group, alternating, gave hill climb 37 -> 42.6 fps and paddock
  30 -> ~32, and hiding trees, grass or rocks alone was within the noise (about 3 fps). Not the limit; park impostors until it is.
- Where the frame goes now (CPU profile, inclusive, paddock after the terrain has settled): three's render ~49% (for ~870 draws),
  the browser's own work ~22%, terrain tile building ~12% while it streams (4 ms a frame, 11 when ground near you is missing; it
  finishes about 55 s after a teleport, paddock 31 -> 33 fps once done), the car's physics ~7%, minimap ~4%. Ruled out, alternating
  on / off: freezing the matrices of the ~6,700 objects that never move (within the noise) and half resolution (+1-2 fps, so not
  the GPU's pixels). So the lever left is the number of draws, and the biggest share is your own car.
- Shadow specks (done Dec 5): the sun's shadow pass skips casters under 2 shadow-map texels in radius (`SHADOW_MIN_TEXELS`; 14 cm
  in the garage): the car's bolts and small brackets. Garage in the car 281 -> 213 shadow draws; screenshots on / off differ only in
  the train and the FPS text; FPS change within the noise. Elsewhere the sun casts no shadows, so nothing changes.
  `window.__shadowTrim.small = false` brings them back.
- Your own car (done Dec 5): 220 draws + 144 in the sun's shadow, every frame, a quarter of the frame's, because every part is its
  own mesh with its own copy of its material (so each panel can be painted, chipped and worn on its own). `game/carBake.js`: while
  you are in the car, the parts that don't move and look the same (colour, finish, wear, same car's wear pattern) are merged into one
  mesh per look, drawn with one of their own materials; the parts stay where they are on a layer nothing draws (31). A change to a
  part (a chip, paint, a part off or on, a lid opened) puts them back within 0.25 s and they merge again once still for 0.5 s;
  moving parts (wheels, suspension, steering wheel) are found by watching and left out; see-through ones (windows) are left as they
  are. Getting out puts them back at once (picking on foot needs the real parts). Built a few ms a frame (worst 3.6 ms, ~7 ms in
  all for 146 parts into 24 meshes) and kept, so getting back in reuses it; the check is ~0.9 ms four times a second.
  Results: the car 220 + 144 shadow -> 102 + 78 draws; whole frame garage ~730 -> ~570, paddock ~1,100 -> 917, desert 643 -> 459.
  FPS parked, alternating off / on four times: garage 40.1 -> 45.0, paddock 35.8 -> 39.0, desert 58.0 -> 61.4; driving noisier
  (terrain streaming) but never lower (garage 31 -> 36, paddock 32 -> 41, desert 42 -> 43). Screenshots off / on (chase and cab by
  day, night, the garage road): no pixel of the car differs; the only differences are grass and terrain shimmer, as many as between
  two shots with it off. `window.__carBake.on = false` switches it off for checking.
- The suspension (done Dec 5): 43 meshes but only four kinds (dark tube, chrome rod, spring, eye), moving every frame, so the merge
  above can't take them. `suspension.js` now draws each kind as copies of one mesh (instancing; the eye rings shared one shape for
  it); the named pieces stay in place, hidden, as where the copies go (and what a click on the suspension finds). Car 102 + 78 ->
  73 + 57 draws (whole frame paddock 917 -> 867, desert 459 -> ~400); with the body hidden 56 + 47 -> 17 + 16. Screenshots before /
  after (body hidden, side and front three-quarter) the same. FPS parked within the noise (garage 41.6 -> 42, paddock 38.7 -> 38,
  desert 54.0 -> 54.5): at this count the draws on the car are no longer the limit.
- Left on the car: the five windows draw twice each (see-through, two-sided); small.
- Getting in and out of the car (profiled Dec 5, nothing to fix): the "0.5-1 s each time, 2.5 s the first time" first noted here
  came from the test setting `game.onFoot` directly (no walker placed beside the car) on the dev server. With the real E key on the
  built game at the garage: the first get-out of a session has one ~100 ms frame (React putting the on-foot pieces up the first
  time), later ones a single ~55 ms frame, getting in one ~75 ms frame or none; the garage has ~55 ms frames without either.
- On foot, the walker's per-frame look for stations and pumps to offer (`game/Walker.jsx`, the `area(...)` loop over TARGETS and
  `stationsNear`) is ~4% of the CPU (dev server, 3 s profile at the garage). PROPOSAL: re-check it only after moving ~1 m.
- The surface slope's three graded heights (measured Dec 5, parked): the wheels already look their ground up only every 0.4 m, so in
  the car's physics the whole surface lookup is ~1% of the CPU. The slope's three heights cost more in terrain tile building (~5% of
  the CPU while tiles stream: every vertex's colour asks for the surface), but that is held to 4 ms a frame anyway; making it cheaper
  only finishes the ground sooner.
- Obstacles (done Dec 5): the car's push-out loop (rocks, fences, props, parked cars) copied and checked all ~10,000 circles round
  Walt's place twice a frame, wherever you were. Now a grid over the list (`game/obstacleGrid.js`) gives the few near the car, in the
  list's order, so the pushes are the same. Driving with a weave, three runs each: the car's physics 15.5-16.3% -> 9.6-10.6% of the CPU
  in the open desert (25-33 -> 33-39 fps) and ~14% -> 9.5% on the road by the garage.
- Shader builds (done Dec 5; was "coming home from far away"): three builds a material's shader the first time something is drawn
  with it, on that frame, and on Windows (D3D11) a standard material with the yard's 17 lamps takes ~0.5 s. Profiled: the coming-home
  stall was 92% `getProgramInfoLog` (waiting on shader builds for the parked truck, plants and home pieces first seen from the road).
  Worse, any change to the set of lights or to which cast shadows rebuilds every shader: at nightfall the sun's `castShadow` went off
  and the game froze 5-21 s (the old code's own counter: "worst 21554 ms"); the frame-rate governor turning shadows off on a slow
  machine did the same (a 23 s freeze measured). Now:
  - `game/shaderWarmup.js` hands three every material not yet built, the way it will be drawn, within a second of it entering the
    scene, ~6 ms a frame (load: 2,378 objects in 32 frames, 203 ms in all, worst frame 21 ms; after that only what streams in:
    the desert's roadside, 64 objects in 2 frames). The browser builds them on other threads before they are seen.
  - The sun keeps `castShadow`; at night or with shadows off its shadow goes to strength 0 and its pass is skipped
    (`worlds/DayNightSky.jsx`). Same picture (day and night compared), no rebuild. The extension's lamps stay mounted, dark without
    power (`GarageExtension.jsx`), as the wing's and the headlights already did.
  Results: 93 shader programs from load through desert, home, night and dawn (none built later); teleporting home 15.7, 25.8,
  28.6, 14.9, **0.1** fps by second -> 12.9, 24.7, 28.2, 33.9, 38.6; nightfall 1 frame in 6 s -> 23, 34, 34; driving unchanged
  (desert 34-39 fps, physics ~10%). Left: the trailer's lamp still appears when its upgrade is bought (one hitch, once); three's
  see-through two-sided materials are re-keyed twice a frame (`forceSinglePass` would stop it, small).
- The HUD's text is rebuilt (innerHTML) every frame its numbers change: ~1.8% of the CPU while driving.
- Where the frame goes after the car work (profiled Dec 5, built game, in the car at 11 am): the page's main thread is busy 98-99%
  of the time at the garage, paddock and desert, the GPU process's main thread 46-80%, so the frame is waiting on JavaScript, not
  the graphics card. Inside three's render (63-73% of the CPU): the draws themselves 25-35%; **walking the scene tree three times**
  (`updateMatrixWorld` 12-17%, three's view check `projectObject` 12-15%, the sun's shadow pass's walk ~11%); the game's own view
  checks ~6-7%. The scene holds ~7,150 objects at the garage, and **3,480 of them sit inside hidden branches** (items 1,440 of
  1,466, plants 1,078, racing 397, home 264): the view check and the shadow pass stop at a hidden object, but `updateMatrixWorld`
  walks all of them every frame. Ruled out: the office photo's own render (0.1-0.2 ms a frame, 13 objects).
- Hidden branches (done Dec 5, Chris: "do what needs to be done"): `worlds/skipHidden.js` makes the per-frame matrix walk (the one
  the renderer starts with `scene.updateMatrixWorld()` before each draw, for the county scene only) stop at a hidden object, and
  bring that branch fully up to date the frame it is shown again, before anything is drawn. Explicit calls (`updateMatrixWorld(true)`,
  `updateWorldMatrix`, `getWorldPosition`) work as before. Checked first: the merge code (MergedStatic, GlbKit, Flora, Desert,
  RealScenery, County, ElCentro, BuildModel, the El Cajon) updates before it reads; PickGroup only collects visible meshes; the cargo
  raycasts never reach a hidden mesh; the size cull only judges objects being drawn. Built game, alternating four times each: the walk
  3.9 -> 2.1 ms a frame; fps garage 45.3 -> 47.3, paddock 39.7 -> 42.1, desert 55.4 -> 57.4 (an earlier run 52.0 -> 57.4).
  Screenshots on / off: garage and paddock differ only in the FPS text, the desert only in swaying grass; every draw count the same.
  `window.__skipHidden.on = false` walks hidden branches again.
- Walt's place from far off (done Dec 5; the HLOD proposal above): `worlds/farStandIn.js`, run for Walt's from `County.jsx`. Past 200 m
  (back within 200, merged again past 225; both PROPOSAL) the ~750 meshes within 120 m of the garage are drawn as ~80 merged meshes:
  parts that look the same apart from colour, roughness and metalness go together, those three carried on the vertices (one plain
  material per group, a two-line shader change); worn parts only with exact twins. Parts too small for the size cull to draw from
  200 m are just hidden; the rest go in size bands (to 700 m, 1,800 m, any), each merged mesh drawn out to where its biggest part would
  be, the way `sizeCull.js` judges them. The real meshes stay on layer 31 (the car trick); lights, groups and `visible` are untouched
  (taking lights out rebuilds every shader). Moving parts (seen between two looks a second apart) and glowing ones stay as they are; a
  few parts are re-checked each frame and any change puts the real ones back; new things are taken in at the next look round (20 s).
  The merged meshes wait on the hidden layer until their shaders are built (shaderWarmup), so the swap has no hitch (crossing the line
  in and out: the same long tasks with it on or off, all from the teleport). Built game, alternating: Walt's draws from the farm valley
  373 -> 188 and 34-37 -> 38-42 fps (two runs); paddock draws 171 -> 130, fps within the noise to +1.4; El Centro (Walt's out of view)
  the same. Picture at 290 m on / off: Walt's place the same (differences only in far terrain still streaming).
  `window.__farStandIn.on = false` switches it off. Upper bound for comparison (Walt's meshes simply not drawn): +6 at the farm valley,
  +4 at the paddock.
- The other places in the home group (done Dec 5): Al's lot (70 m round), the gas station (50), the shop (45), the warehouse (50), the
  barn (50) and the Proving Grounds HQ (60) take the same stand-in from 200 m (`FAR_PLACES` in `County.jsx`; radii PROPOSAL). A stand-in
  never takes a part another one (or your car) has on layer 31. Built game, alternating, all of them: home-group draws from the farm
  valley 373 -> 157 and 35.3 -> 40.2 fps; from the paddock 171 -> 96 and 39.8 -> 42.8; El Centro and the open desert the same (nothing
  of these in view). Pictures at ~260 m on / off: Al's lot, the gas station and the warehouse the same.
- Where the frame goes after the stand-ins (profiled Dec 5, built game): the main thread still 96-99% busy; three's draws are now the
  biggest part (27-37%, plus 10-12% setting each draw's uniforms); the matrix walk dropped out of the top. The most draws of any one
  thing: the ground, ~210-240 a frame everywhere (each 300 m coarse terrain tile is its own mesh: 570-900 of them in the ring).
- The ground far off in blocks (done Dec 5): `worlds/groundBlocks.js`, run at the end of `StreamTerrain`. Past ~1.2 km (merges at
  1.3 km, comes apart under 1.1 km; PROPOSAL) each 4 x 4 block of coarse tiles that would be drawn is one mesh, built from the tiles'
  own geometry with the same material (no new shader); the tiles stay in place on layer 31 so the streaming carries on as before, and a
  block is rebuilt (one a frame) when the set of its drawn tiles changes. Near tiles are left as tiles. Built game, alternating: ground
  draws 234-242 -> 23-47 everywhere; fps paddock 42.0 -> 45.9, El Centro 46.8 -> 49.4, farm valley 39.3 -> 41.4 (noisy), open desert
  the same (57). No new long tasks (crossing and arriving: the same or fewer with it on). Pictures on / off: the far ground the same
  (paddock and El Centro differ only in the FPS text; farm valley and desert in swaying grass and a car that rolled). `window.__groundBlocks.on = false` switches it off.
- Tried and not kept (Dec 5): drawing solid things grouped by shader program (`renderer.setOpaqueSort`). ~370 materials on screen
  share ~60 programs and three's own order (material, then near to far) switched program ~210 times a frame; sorted by program it was
  ~100 (paddock 211 -> 99, farm valley 213 -> 107, El Centro 105 -> 66, desert 85 -> 54), and three's time in `render` fell ~0.3 ms.
  But fps on / off alternating stayed within +-1 at all five spots (the last run slightly worse), so a program switch is not what costs:
  each draw is. Two things learned on the way: drawn by program the ground went last, after ~1M triangles of plants, and the desert
  (where the graphics card is the limit) lost 6 fps until the ground went first again, so three's material order quietly draws the
  ground first and any change of order must keep that; and the automatic quality drop (`Governor.jsx`) steps down after a teleport's
  loading dip, which shifts any measurement taken across it: measuring scripts set `game.settings` shadows 'on', renderScale 1 first.
- The plants (Dec 5). Measured first, every plant draw with its copies' distances. Two findings:
  - Far trees: `Flora.jsx` `Instances` (500 m squares of trees, ~10,500 triangles a tree) never said how big one tree is, so the size
    cull judged each square as one ~350 m thing and drew it to the fog (from the paddock, squares 3.5-3.9 km off). Each square now
    carries `userData.itemR` (the part's radius at the square's largest scale), the rule every other scattered set already uses: gone
    once one tree at the square's nearest edge is under a pixel. Paddock plant triangles 1,463k -> 1,067k, farm valley 1,025k ->
    961k; fps within the noise (+0 to +1); pictures on / off the same (paddock: no pixel changed).
  - The rest is the grass round you (`GrassField` 75 m, `CoverField` 48 m: clumps of 200-345 blades, 500-2,000 triangles; ~1.1M
    triangles in the open desert). Upper bound, the whole grass field hidden: desert 55.8 -> ~62 fps, paddock / farm valley /
    garage no change (they are held up by the main thread, not the card). A thinner far version would buy perhaps half of the desert's
    6 fps, at the spot that is already the fastest, for visibly thinner grass: not done.
- The racing pieces at the paddock (Dec 5). Listed every racing draw with its copies' distances: nearly all of them were the paddock's
  own models within 130 m (haulers, tents, light poles, the stand, race control), each GLB part one instanced mesh, so one draw per
  material per model (the hauler ~19, the pit garage row 20), twice for the sun's shadow. The PG_*.glb models have no textures and
  their materials differ only in colour, metalness and roughness, so `GlbKit` now merges the parts that share all but the colour into
  one mesh with the colour in the vertices (`worlds/kitMerge.js`; lamps, see-through glass and textured parts stay apart, tinted
  parts merge only with tinted). Paddock racing draws 129 (+61 shadow) -> 89 (+25 shadow), the whole frame 737 -> 662 draws; fps
  33.3 / 35.3 off, 35.9 / 36.4 on, garage control 34.7 / 36.6 off, 35.8 / 33.5 on (page loads differ by ~2 fps, so call it +1 to
  +2). Picture: outside the HUD off-vs-on differs by 35-114 pixels, the same as two loads of one build (76-83). Off switch for
  checking: `window.__kitMergeOff = true` before the page loads. What's left of racing at the paddock: `PropKit` boxes (cars,
  pickups, RVs, fires: one draw per box part, stretched per copy so not merged this way) and ~30 single boxes 290-470 m off.

**Streaming focus closed (Dec 6).** The same six spots and script as the baseline (dev server, headless Chromium with the GPU, 1280x720,
11 am, quality pinned: shadows on, full resolution), on `main` at 25e1a8c:

| spot | baseline (Dec 5 morning) | now |
|---|---|---|
| garage | not in the first run | 47.6 fps, 330 draws |
| El Centro | 16.7 fps, 400 draws | 50.2 fps, 253 draws |
| farm valley | 23.5 fps, 1,618 draws | 45.9 fps, 466 draws |
| open desert | 42.8 fps, 297 draws | 55.7 fps, 160 draws |
| west hill climb | 33.8 fps, 457 draws | 46.8 fps, 253 draws |
| paddock | 24.1 fps, 1,937 draws | 45.6 fps, 439 draws |

Left, all small and parked: the walker's "what would E do" look (~4% of the CPU on foot; it follows the aim, so it can't be skipped
while you stand still), the windows' double draws, the trailer lamp's one hitch, the paddock's `PropKit` boxes.
