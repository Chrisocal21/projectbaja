# CHATGPT HANDOFF (the live page: short on purpose)

**Standing rule (Chris, Nov 22):** whenever ChatGPT should do or know something, Claude adds it here in the same session. Chris pastes this
page into ChatGPT. This page holds **only what matters now**. The full history up to Nov 29 is in
[CHATGPT_HANDOFF_ARCHIVE.md](./CHATGPT_HANDOFF_ARCHIVE.md): don't work from it unless Chris points you there.
Last updated: Nov 30, 2026 (late evening: the Admin vehicles detour).

## START HERE
1. `git pull`, then `git status`. Files changed that you did not touch belong to Claude: leave them alone.
2. Read the top of [RESUME_HERE.md](./RESUME_HERE.md) and the "PG" and "Then the map" sections of [WORLD_PLAN.md](./WORLD_PLAN.md).
3. Do the DETOUR first, then the jobs below **one at a time**. Show Chris renders after each one and wait for his "go".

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
  `viewer/bug_viewer` (783 pass). A new test file must be added to the list in `package.json`.

## Claude's files right now: don't edit (ask here first)
- **The Proving Grounds and the map pieces:** `worlds/rallycross.js`, `mx.js`, `stomp.js`, `stadium.js`, `hillclimb.js`, `paddock.js`,
  `raceTiming.js`, `game/raceHud.js`, and their parts of `worlds/County.jsx`, `county.js`, `flora.js`, `siteData.js`.
- **Rally stages, explore marks and the sky:** `worlds/rallyStage.js`, `playSpots.js`, `game/playSpotsLive.js`, `game/discoveries.js`,
  `worlds/skyLook.js`, `worlds/DayNightSky.jsx`, `worlds/kit.js`, `worlds/GlbKit.jsx` (places your
  models), Walt's yard (`worlds/waltsYard.js`, `WaltsYard.jsx`, `cover.js`).
- **Roads and land:** `worlds/highways.js`, `roadNetwork.js`, `landLayout.js`, `farmLayout.js`, `farm*` files (except the shape
  functions above), `elCentro.js`, `roadLines.js`, `landClaims*`.
- **Physics, all of it** (Chris: it is Claude's job): `rigid.js`, `suspension.js`, `drivetrain.js`, `vehiclePhysics.js`, `handling*.js`,
  `bogDown.js`, `wear.js`, `wheelGround.js`, `wheelSpin.js`, `DriveWorld.jsx`, `game/gamepad.js`, `vehicle/`.

## Not now (parked: don't start these)
Garage and shop polish, the crafting benches, customer visits, sound recordings, the controller haptics rework, the trail and dirt road
reviews, map styling. They are in the archive for when Chris brings them back.
