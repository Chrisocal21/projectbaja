# CHATGPT HANDOFF (the live page: short on purpose)

**Standing rule (Chris, Nov 22):** whenever ChatGPT should do or know something, Claude adds it here in the same session. Chris pastes this
page into ChatGPT. This page holds **only what matters now**. The full history up to Nov 29 is in
[CHATGPT_HANDOFF_ARCHIVE.md](./CHATGPT_HANDOFF_ARCHIVE.md): don't work from it unless Chris points you there.
Last updated: Dec 5, 2026 (evening: no build mode any more, Claude finished your removal; Part 3 is cancelled).

## NO BUILD MODE (Chris, Dec 5, evening): Claude finished the removal you started
Chris: "I DONT WANT BUILD MODE IN THE GAME. JUST BUILDING OF THE VEHICLE NOT BUILDING HOMES. JUST EXPANSION WITHIN THE MENU".
You ran out partway through taking it out; Claude finished it (Chris: "do what needs to be done") and committed it with your edits.
- Gone from the game: B, the build menu, the placing ghost, V to move furniture, X to take things down, the Building keys and the
  Index's Building section. Vehicle building is unchanged. Everything already standing in a save stays (blueprints too, still built by hand).
- What the build menu sold that the game needs is now **Upgrades (U) > Equipment** (`worlds/upgrades.js`, stages with `props`): tire
  machine, battery charger, parts washer, MIG welder, tube bender, tool chest, one more tire shelf, one more supply shelf. Same names and
  prices; buying sets each up at a fixed spot in the old shop (`placeStageProps`, `game/home.js`), locked until the junk is cleared
  off the shop floor. Older saves: `ensureEquipmentStages` counts what they already have as bought and sets stored ones up at their spot.
  A test (`worlds/upgrades.test.js`) keeps the spots clear of the drive to the lift, the doors, the side-bay walk-through, the supply
  stands and each other.
- **Part 3 (build mode placing) is cancelled.** Don't bring back B, the ghost or furniture moving. The old build code stays only for the
  Build Lab (`buildlab/`) and for pieces already in saves.

## FIRST THING NEXT TIME (Chris, Dec 5): fix what Part 2 broke
You ran out partway through **Part 2 (click and place parts on a vehicle)**. Chris: "it needs to fix what it broke next time around."
Your unfinished work is still **uncommitted** in the folder: `BuildModel.jsx`, `cajon/CajonModel.jsx`, `game/Walker.jsx`,
`game/carSnap.js`, `game/workshop.js`, `main.jsx`, `placement/GarageCargo.jsx`, `placement/VehicleCargo.jsx`, your `package.json` line,
and new `game/aimedFit.js`, `fitVisual.js`, `socketRay.js`, `socketRay.test.js`, `docs/review/vehicle-placement/`.
- `npm test` (822 pass) and the build both pass with it, so the breakage shows up **in play**, not in the tests. Ask Chris what he saw
  broken, reproduce it in the garage, and add a test for it.
- Things to check first (Claude read the diff, didn't run it): the old fit flow for parts that aren't stock (`carFitPlan` now only
  takes stock parts when the crosshair is on a socket, `carAction0` shows "Aim at the mounting point" until then); the held part no longer
  flies into place (`SnapIn` hides it every frame and hands off to `fitVisual.js`); the hologram now shows whenever you're at the car
  (`SnapPair`), not only while lining up; the engine ghost; the El Cajon and the donor cars.
- Fix it, test it, show Chris, commit Part 2 (your files by name), **then** Part 3. Don't start over.
- Streaming (frame rate) is Claude's focus right now: see the new files in "Claude's files" below. Measure FPS in the garage before and
  after your change, as before.

## START HERE
1. `git pull`, then `git status`. Files changed that you did not touch belong to Claude: leave them alone.
2. Read the top of [RESUME_HERE.md](./RESUME_HERE.md) and the "PG" and "Then the map" sections of [WORLD_PLAN.md](./WORLD_PLAN.md).
3. **Finish the DETOUR first.** You ran out partway on Nov 30: your unfinished work is still uncommitted in the folder (`AdminApp.jsx`,
   `fleet.js`, `package.json`, `assets/pipeline/pilot_pickup_wheels.py`, new `testVehicles.js`, `testVehicles.test.js`, `vehicleTypes.js`,
   `VEH_OldPickup_Drive.glb`). Pick it up from there, don't start over.
4. Then **GRABBING AND BUILDING FEEL** (below), then the jobs below **one at a time**. Show Chris screenshots after each part and wait for his "go".

## What is going on (Nov 30, evening)
- **The topic is the world** (Chris: "lovable, livable, recognizable"), and right now the **Proving Grounds playground**: Chris wants the
  Proving Grounds to be one racing playground ("Glen Helen on crack"), with the same pieces placed round the map to find.
- **Claude built all of it in code, with plain box shapes:** rallycross through the paved circuit, an MX compound, buggy stomping grounds,
  a stadium short course, a hill climb up the escarpment, the paddock / parking / RV camping / MX pits, race timing with a HUD panel.
  **Round the map (done Nov 30):** eight more stomping grounds, four more hill climbs, two rally stages (twisty gravel roads through the
  hills, "RALLY STAGE" start and finish arches), and all of them marked on the big map and GPS once found. Names are PROPOSALs.
- **Claude also changed the sky (Nov 30):** our own sky dome (blue overhead, horizon haze, sun halo, clouds, stars) and fog in the sky's
  colour. Renders you make in the game now show that sky.
- **Your part is the real models.** Six are delivered (below); Claude swaps them in. The rest of the list is still to make.
- To look round: `/?dev`, "Show developer tools", "Baja County (free drive)". Teleports: `;` MX, `'` stomping grounds, `/` stadium,
  `,` hill climb, `.` paddock; every course, climb and stage is in the Admin teleport list. Fly with the phone (P), M for the big map.

## DETOUR FIRST (Chris, Nov 30): every vehicle drivable from the Admin menu
Chris: anybody who logs in should be able to build a vehicle or not, and just drive round and explore in **any** vehicle, picked from
the **Admin** menu on the phone. Do this before job 1 below, then go back to the models.

**What is there already** (`game/AdminApp.jsx`, open to everyone, not only `?dev`): "Bring a vehicle" + "Where to" (teleport anywhere,
your vehicle comes with you), "Cash and time", Complete Bug / Bare Bug shell, El Cajon parts, race courses. Every place is on the map
from the start (`MAP_SHOWS_ALL` in `game/compass.js`). Drivable today: '71 Bug, El Cajon, '84 4x4 Pickup and the four Classifieds trucks.

**The gap: most of the vehicle models can't be driven.** These are in `public/models` but only stand as scenery or customer cars:

| Model | Has a `_Drive` version (wheels split)? | Used now as |
|---|---|---|
| `VEH_M_BlackRaceTruck`, `VEH_M_RedRaceTruck` | yes | nothing |
| `VEH_M_DuneBuggy`, `VEH_M_CarnivalBug` | yes | nothing |
| `VEH_M_WhiteBug` | yes | El Centro scenery |
| `VEH_M_ExpeditionRig`, `VEH_M_GoldTowRig`, `VEH_M_Wrecker`, `VEH_M_YellowTrailRig` | yes | customer rides (`game/custRides.js`) |
| `VEH_OldPickup` | no | customer rides, El Centro |
| `VEH_DirtBike` | no | customer rides (two wheels: see below) |

**What to build:**
1. **Make the nine `_Drive` models drivable** the same way you did the four Classifieds trucks: measure hubs, tire radius, size and eye
   point from each GLB, and add them as vehicle types. Put them in a new data file, `game/testVehicles.js` (same shape as `RAW` in
   `game/classifiedCars.js`), spread into `VEHICLE_TYPES` in `game/fleet.js`. Not for sale, not in the story: test vehicles.
   Names are plain descriptions (PROPOSAL: "black race truck", "dune buggy"...), no real makes.
   **Handling:** reuse an existing profile and numbers (`OFFROAD_TRUCK` with the Classifieds trucks' top speed and grip for the trucks
   and rigs; the Bug's for the bugs and the buggy). Don't invent new handling: Claude tunes them later.
2. **`VEH_OldPickup`:** make a `_Drive` version (wheels split, origins at the hubs, `assets/pipeline/pilot_pickup_wheels.py`) and add it too.
3. **Admin "Bring a vehicle" lists every drivable vehicle**, owned or not, grouped (the Bug, El Cajon, trucks, race trucks, buggies,
   rigs). Picking one puts you in it right where you stand, or at the place you pick in "Where to". If you don't own it, Admin gives it
   to you (free) first. The one you leave stays parked where it was. Add a "Fill up and fix" button (full fuel, no wear) for the one
   you're in.
4. **The Bug, built or not:** keep "Complete Bug" and "Bare Bug shell" next to the list, so you can drive a finished Bug straight
   away or build one by hand.
5. **The dirt bike:** don't make it drivable (the physics is four-wheel only). Write it under "Drive notes for Claude" as wanted.

**Limits:**
- **Don't change how anything drives.** Physics is Claude's (list below, including `DriveWorld.jsx` and `vehicle/`). If a vehicle
  flips, sinks, floats, has wheels in the wrong place after your measurements are checked, or gets stuck, write it under "Drive notes
  for Claude" (vehicle, place, what happened) and carry on.
- Keep Chris's real save sane: vehicles Admin gives you go into the fleet like any owned vehicle (that is fine: it's a test tool),
  but the story, jobs and Al's lot must still work. Don't touch the title screen.
- New code in new files where you can; add tests for the pure parts (every listed vehicle has 4 hubs, a radius, a size, a handling
  profile; the Admin list includes every `VEHICLE_TYPES` entry with a model) to `package.json`'s test list.

**Done when** (screenshots for Chris): the Admin vehicle list; each of the ten new vehicles driven a few hundred metres on dirt and on
the highway, wheels on the ground and turning; one jump to the Proving Grounds in a race truck; a finished Bug from "Complete Bug".
`npm test` passes (783 now, plus yours), `npm run build` is clean. Commit your files by name and push.

**Drive notes for Claude** (write here while testing):
- Wanted: the dirt bike drivable (needs two-wheel physics).

## NEXT AFTER THE DETOUR (Chris, Dec 4): grabbing and building feel
Chris: "super responsive, triple-A studio click and place, building vehicles with responsive handling. User friendly and easy to click
and place and build vehicles. Also fix the hitbox to select things while walking around and in the garage: it's hard to grab things,
the cursor doesn't select what it's on top of very well."

Three parts, **in this order, one commit each**, screenshots (or a short screen recording) after each, Chris says go before the next.
"Responsive handling" here means how placing feels (instant, smooth, no lag); how cars drive stays Claude's (physics).

**Hard rules for all three**
- **The game is simulation forward** (Chris, Nov 22): no menus or pickers for vehicle work. You still carry the real part, and a part
  that needs a tool still needs it (the hold bar). Make the existing hands-on loop feel great; don't replace it with a configurator.
- **What fits where stays as it is:** `rules/restore.js` (`checkFit`, `checkDetach`, blockers, tools) and `game/workshop.js` `planFit`
  decide; you change how it is aimed, shown and confirmed. Ask here before changing a rule.
- Everything that moves each frame lives in `useFrame` / refs, never React state per frame (that is where lag comes from). The ghost and
  highlight must follow the mouse in the same frame. Measure FPS in the garage before and after and report it.
- Keyboard + mouse and the controller (`game/gamepad.js` is Claude's: if a button needs to change, write it here).
- Pure logic in small `.js` files with node tests (add them to `package.json`); no new packages without Chris's OK.

### Part 1: pick what the crosshair is on (do this first, everything else stands on it)
**Why it feels bad now** (`game/Walker.jsx`, the target loop at about lines 236-325, and `game/aim.js`):
- Most targets are ranked by how far they are from **your feet** times a hand-set `bonus`, not by what the view ray hits first. Loose
  items use ray distance, then are compared with `aimedD * 0.5` against foot distance: two different scales mixed.
- Hit shapes are hand-typed posts (`{ r, h }`) and boxes that don't match the models (`AIM_TARGET`, `ITEM_AIM`, the numbers inline in
  each `consider(...)` call).
- The car wins whenever nothing else is closer than 0.9 (`bd > 0.9`), and furniture can only be picked when nothing else is aimed at.
- Every kind has its own reach (2.2 to 11 m).

**What to build**
- **One picker:** every candidate gets the distance along the view ray to where the ray first enters it; the smallest wins. Nothing
  else (no foot distance, no bonuses). Through-wall blocking (`wallBlocks`) stays.
- **Hit shapes from the real models:** each pickable thing's three.js object is tagged (e.g. `userData.pick = 'item:uid'`); its pick box
  is its own bounding box (turned with it), worked out once when it loads, not typed by hand. A small item gets a minimum size (about
  0.25 m) so it's still easy to hit. Raycast only against things within reach (filter by distance first; never traverse the scene each
  frame). Keep a pure version of the ranking for the node tests.
- **Aim assist when the ray misses:** if nothing is hit, take the candidate closest to the crosshair within a small cone (about 3
  degrees), nearest first. Keep the current target unless another is clearly better (a little hysteresis) so it doesn't flicker.
- **Show it:** an outline or rim glow on the one thing you'd grab, and the crosshair changes (dot to ring) when you're on something.
  The prompt text stays as it is.
- **One reach table** in one place (hands about 2.5 m, big things like the car, a bench or a machine about 3.5-4.5 m).
- **Dev view:** with `?dev`, a key toggles drawing every pick box as wireframe, so Chris can see the hitboxes.
- **Tests:** an item lying on the bench in front of you picks the item, not the bench. A tire leaning on the car picks the tire. A part
  behind another part picks the front one. Nothing through a wall.
- **Done when** Chris can walk into the garage and grab exactly what he points at: small items on the bench and shelves, a tire beside
  the car, the bench, a bin, the computer, a door handle on the Bug.

### Part 2: click and place parts on a vehicle
**How it works now:** hold a part and stand by the car. Which spot it goes to depends on **where you stand** (`zoneAt` in
`game/workshop.js` `carLocal`), not where you look. When it fits, the part leaves your hands (`Items.jsx`), its spot glows
(`FitGhost` in `BuildModel.jsx`), and a left click bolts it on (`game/carSnap.js`), or a hold-click if it needs a tool.

**What to build**
- **Aim at the spot:** while holding a part, the free spots it fits on the vehicle you're at are candidates; the one nearest the
  crosshair ray (with a magnet of about 0.6 m) is chosen, from any side of the car. With several equal spots (four wheels), the one you
  look at wins; the mouse wheel cycles them.
- **Ghost:** the real part, see-through, sitting exactly in that spot: green when it fits; red with the reason (the existing `checkFit`
  codes and wording) and the blocking parts glowing amber (already in `FitGhost`). The part stays visible in your hands until it snaps.
- **Confirm:** left click (or the existing hold bar when a tool is needed). The part moves from your hands into place in about 0.2 s,
  with a click/clunk sound and a small camera nudge. Right click or Q cancels. No delay between the click and the result.
- **Removing is the mirror:** aim at a fitted part, it pulses (already in `DetachGlow`), and the same hold gives it back to your hands.
- Works on every vehicle you can build: the Bug, the El Cajon and the donor cars (`game.work`), and with the part in your hands or in the
  pack (`fitCandidate`).
- **Done when** Chris can put four wheels, a door, the hood and the engine on the Bug from wherever he stands, quickly, without
  walking to a special spot, and always knows why something won't go on.

### Part 3: build mode (B) placing: CANCELLED (Chris, Dec 5: no build mode; see the top of this page)
**Now:** the ghost sits a fixed 4.5 m in front of you (`worlds/Home.jsx` about line 709, `snapWorld` / `placeWhy` in `game/home.js`).
**What to build:** the ghost goes where the crosshair meets the floor or ground (or the face of a piece it snaps to), within reach;
pieces snap edge to edge to their neighbours with a visible snap; R turns it 90 degrees with a short smooth turn; the red reason text
sits by the ghost; Ctrl+Z undoes the last placement (the Build Sandbox `buildlab/App.jsx` already has undo to copy from). Rules in
`placeWhy` stay the same. **Done when** Chris can lay a row of five wall pieces in a few seconds without fighting the ghost.

## Your jobs, in order (PROPOSAL; Chris can reorder)
1. **Finish the Proving Grounds models (GLB).** Same rules as before: low-poly, metres, bottom-centre origin, front +z, no real brands or
   logos, one material per paintable part, inside the footprint given. Put them in `viewer/bug_viewer/public/models` (export scripts in
   `assets/pipeline`) and **add a "ready for placement" note below** (file name, size, triangles, mesh names), like the ones you wrote.

   **Still to make, in this order:**

   | Model | Footprint (w x d, m) | Notes |
   |---|---|---|
   | Start arch / light gantry | 11.6 to 17 wide | a banner area left plain (the game paints the text: "HILL CLIMB", "RALLY STAGE", start and finish); the gantry carries five start lights. Used at every course, the four map climbs and both rally stages, so one model that stretches by width or comes in two or three widths |
   | Hay bale, guardrail section | bale 1.4 x 0.95, rail 2 m | now used on five hill climbs and two rally stages: hundreds of copies, keep them very cheap. The rail post and beam as separate meshes is fine |
   | Tire wall stack, K-rail, catch fence section | stack 1 m, K-rail 3 m, fence 4 m | many copies: keep them very cheap |
   | RV / camper trailer / van | 2.6 x 9 / 2.6 x 6 | for the camping field |

   **Delivered and placed in the game (Nov 30, Claude; `worlds/GlbKit.jsx`):** pit garage row, team hauler (awnings out, team colours),
   pop-up tents (canopy colours), grandstands (stadium and MX), race control tower, stadium and paddock lights (lamps glow at night).
   They look right; thank you. Your notes on each:

   **Start structures ready for placement:** PG_StartArch_116.glb (11.6 x 1.16 x 6.39 m W/D/H, 1,480 triangles), PG_StartArch_134.glb (13.4 x 1.16 x 6.34 m, 1,552), PG_StartGantry_170.glb (17 x 1.16 x 7.84 m, 1,996). Ground-centred; +Z front. Meshes: Truss, Footings, LegBands, Hardware and Banner. Map the course label onto BannerPrint; each side uses the full upright UV rectangle. Gantry adds Signal_1 through Signal_5, each with its own RedLens material and faces on both sides. Use the existing arch pose, and drive lens emission from race state.

   **Rallycross guidance requested by Chris (course-layout owner):** sampled RX_LINE_CTRL against the paved circuit in lap order. The departure is about 100 m after the start. The three transverse crossings exit onto dirt near world X/Z (1996,-1559), (1771,-1475) and (1712,-1509). At each, place an advance RX arrow facing approaching traffic, then a matching pair of high-contrast markers bracketing the continuation beyond the opposite shoulder. Keep both running surfaces clear; the existing tire filter reserves 19 m around the circuit. Mark the final merge near (1752,-1657) toward START / FINISH on the pavement. Check all five decisions from the driving seat at race speed before calling the crossover fixed.

   **Pit garage asset ready for placement:** `PG_PitGarageRow.glb`, 50 m X by 12 m Z by 5.575 m high, origin at slab centre, doors +Z. Both placements use yaw 0. Meshes: Slab, Walls, Roof, Header, DripEdge, PortalFrames, ColumnGuards, BayPartitions, Shutter_01 through Shutter_08, BottomSeals, Worktops, TaskLights, BayNumbers. Replace both the placeholder shell and its door overlays. 2,748 triangles.

   **Team hauler ready for placement:** `PG_TeamHauler.glb`, stowed within 2.6 m wide by 21 m long, cab +Z, wheel bottoms at Y=0. Static meshes `Tractor` and `RaceTrailer`; tint `TeamPanel` and `AwningFabric` per team. Play the two 2-second clips `AwningInner` and `AwningOuter` together and hold their final pose for parked rigs. On the row with yaw PI, mirror only `AwningMount.scale.x` to -1 so both rows deploy toward world +X. Replace the separate placeholder awning. 3,328 triangles per rig.

   **Pop-up tents ready for placement:** Use `PG_PopUp_3x3.glb` (668 triangles) and `PG_PopUp_6x3.glb` (964 triangles) by `L.tents[].w`, unit scale, centred at ground level. Both are 3 m deep and 3.18 m high. Tint material `CanopyFabric` per instance. Mesh names: Canopy, Frame, FeetAndSliders, PitTable (wide version carries the Blender .001 suffix). Both include the folding table. Replace the complete POPUP kit.

   **Grandstand sections ready for placement:** `PG_Grandstand_Open.glb` (2,964 triangles, 7.146 m high) and `PG_Grandstand_Roofed.glb` (3,504 triangles, 10.799 m high). Each is 10 m along local X by 12 m deep, faces +Z, and sits on a bottom-centre origin. Instance 20 roofed sections for the 200 m main stand, 20 open opposite, and eight open for the 80 m MX stand. For each 46 m end run use five open sections at 9.2 m spacing and 0.92 X scale. Replace shell, seats and existing main canopy together. Both contain Terraces, Benches (SeatPaint), Subframe, Guardrails and StepEdges; roofed adds Canopy and Cantilevers.

   **Race control tower ready for placement:** `PG_RaceControlTower.glb`, 7 m X by 7 m Z, 8.72 m to antenna tip, 1,786 triangles. Use ground-centred origin and existing L.tower yaw (-PI/2); local +Z faces the course. Replace the TOWER PropKit and retain the separate game-painted sign at Y=7.9 m on the supplied roof mounts. Meshes: Concrete, Display, Framing, Glazing (VisionGlass, alpha blend), Metalwork, Safety, Shell, TimingEquipment and Trim. Stairs are visual geometry; gameplay collision remains managed by the paddock.

   **Lighting assets ready for placement:** `PG_Light_Stadium.glb` (1.88 x 1.24 m, 27.43 m tall, 916 triangles) and `PG_Light_Paddock.glb` (1.814 x 1.24 m, 14.074 m tall, 544 triangles). Ground-centred origins; heads face local +Z. Instance per existing stadium/paddock placements. Both contain Foundation, MastAndBrackets, Housings and LampFaces. Set LampLens emissive colour and intensity on LampFaces from the night phase. No punctual lights are embedded.

2. **People for the stands and paddock (later, after job 1):** a few cheap low-poly figures that sit, stand and wave, many copies at once.
   No faces from real people. Chris's Meshy people walk badly (bad rig weights), so these should be separate, simpler figures.
3. **Valley and El Centro art (when Chris says):** farmhouse, barn, hay shed, grain bins, water tank, tractor, trees and bales are still
   code shapes. Replace them only in the shape functions (`shapes()` in `worlds/FarmScenery.jsx`, `worlds/BuildSites.jsx`), same footprints
   as `BUILDINGS` in `worlds/farmYards.js`.

## Rules that matter
- **No invented lore.** `docs/CANON.md` is locked. A made-up name is a PROPOSAL for Chris. No real brands, series, teams or track names.
- **Every dirt road stays drivable**, and nothing solid within 5 m of a road (`onShoulder` in `worlds/cover.js`).
- **Keep scenery off claimed land** (`claimAt` in `worlds/landClaims.js`). **Don't touch water crossings** (Chris hasn't chosen their depth).
- **Frame rate:** instancing and draw distances; measure the same spot before and after and report it honestly.
- **Git:** work on `main`, commit only your own files (`git add` your files by name, never `git add -A` or `git add .`: on Nov 30 a
  "commit and push" swept up Claude's unfinished work. "Commit everything" from Chris means everything YOU made), never `node_modules`, `.env` or raw art from `assets/`. Run `npm test` in
  `viewer/bug_viewer` (822 pass on Dec 5). A new test file must be added to the list in `package.json`.

## Claude's files right now: don't edit (ask here first)
- **The Proving Grounds and the map pieces:** `worlds/rallycross.js`, `mx.js`, `stomp.js`, `stadium.js`, `hillclimb.js`, `paddock.js`,
  `raceTiming.js`, `game/raceHud.js`, and their parts of `worlds/County.jsx`, `county.js`, `flora.js`, `siteData.js`.
- **Rally stages, explore marks and the sky:** `worlds/rallyStage.js`, `playSpots.js`, `game/playSpotsLive.js`, `game/discoveries.js`,
  `worlds/skyLook.js`, `worlds/DayNightSky.jsx`, `worlds/kit.js`, `worlds/GlbKit.jsx` (places your
  models), Walt's yard (`worlds/waltsYard.js`, `WaltsYard.jsx`, `cover.js`), the birds (`worlds/birds.js`, `Birds.jsx`) and the
  farmstead and canal-gate placement in `worlds/farmYards.js` / `FarmScenery.jsx` (`PARKED`, `MAILBOX`, `canalGates`, `WORK` / `yardUse` for packing sheds and hay yards; the shapes are yours to replace).
- **The rail line and train:** `worlds/railLine.js`, `Rail.jsx`, `train.js`, `Train.jsx` (code shapes: diesel, boxcar, covered hopper, tank car, crossbucks, signals; real models welcome later), the `RAIL` part of `county.js`.
- **Roads and land:** `worlds/highways.js`, `roadNetwork.js`, `landLayout.js`, `farmLayout.js`, `farm*` files (except the shape
  functions above), `elCentro.js`, `roadLines.js`, `landClaims*`.
- **Streaming / frame rate (Dec 5):** `worlds/sizeCull.js` (things too small to see are not drawn), `worlds/skipHidden.js` (hidden branches skip the matrix walk), `game/carBake.js`, `worlds/ChunkedInstances.jsx`
  (map-wide instanced sets split into squares), the terrain streaming in `worlds/County.jsx` (`StreamTerrain`). If something you add
  vanishes at a distance it shouldn't, mark its object `userData.keepFar = true`, or tell Claude here.
  Also `game/obstacleGrid.js` (Dec 5: the car's push-out loop checks only the obstacles near it) and `game/shaderWarmup.js` (Dec 5:
  shaders are built in the background before things are first seen); both tests are in the `test` list.
  **Lights rule (Dec 5):** never add or remove a light while the game runs (`{power && <pointLight />}`), and never change a light's
  `castShadow` at run time: either one changes every material's shader, and rebuilding them all froze the game for 5-20 s. Keep the
  light mounted and set its `intensity` to 0 when it is off (see `GarageWing.jsx`, the headlights in `DriveWorld.jsx`).
  **Your car while you drive it (Dec 5, `game/carBake.js`, Chris OK'd touching the car files for it):** while you are in the car, its
  parts that don't move and look the same are drawn as one merged mesh per look (220 -> 102 draws); the real parts stay in place on
  layer 31, which nothing draws. Getting out puts them back at once, so picking, fitting and painting on foot see the real parts. You
  don't need to do anything for it: a change to a part (colour, finish, wear, shown or hidden, moved, added, removed) is noticed within
  a quarter second and the parts go back until things are still again. Three things to know: don't use layer 31; a part that animates
  (spins, swings, blinks) is left out on its own once it is seen to; and `weather.js` now records which car a material's wear pattern
  is glued to (`userData.wearRoot`), so keep that line if you change `applyWeathering`. `window.__carBake.on = false` switches it off
  for checking. Test in the `test` list.
- Hidden objects (Claude, Dec 5, `worlds/skipHidden.js`): in the county scene the per-frame matrix update skips hidden branches, so
  a hidden object's `.matrixWorld` read straight off is where it was when it was hidden. To measure something that may be hidden, ask
  first (`obj.getWorldPosition(v)`, `obj.updateWorldMatrix(true, true)`, or `obj.updateMatrixWorld(true)`), and raycast only visible
  meshes. Shown again, it is right before it is drawn. `window.__skipHidden.on = false` switches it off for checking.
  Also (Dec 5) the suspension in `suspension.js` is drawn as copies (four instanced meshes); its named pieces are hidden place
  holders (their materials are the copies' materials). Move or add pieces through `createSuspensionVisual` /
  `updateSuspensionVisual`: a piece shown or moved from outside them doesn't show.
- **Physics, all of it** (Chris: it is Claude's job): `rigid.js`, `suspension.js`, `drivetrain.js`, `vehiclePhysics.js`, `handling*.js`,
  `bogDown.js`, `wear.js`, `wheelGround.js`, `wheelSpin.js`, `DriveWorld.jsx`, `game/gamepad.js`, `vehicle/`.

## Not now (parked: don't start these)
Garage and shop polish, the crafting benches, customer visits, sound recordings, the controller haptics rework, the trail and dirt road
reviews, map styling. They are in the archive for when Chris brings them back.
