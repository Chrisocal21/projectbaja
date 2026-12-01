# CHATGPT HANDOFF (the live page: short on purpose)

**Standing rule (Chris, Nov 22):** whenever ChatGPT should do or know something, Claude adds it here in the same session. Chris pastes this
page into ChatGPT. This page holds **only what matters now**. The full history up to Nov 29 is in
[CHATGPT_HANDOFF_ARCHIVE.md](./CHATGPT_HANDOFF_ARCHIVE.md): don't work from it unless Chris points you there.
Last updated: Nov 30, 2026.

## START HERE
1. `git pull`, then `git status`. Files changed that you did not touch belong to Claude: leave them alone.
2. Read the top of [RESUME_HERE.md](./RESUME_HERE.md) and the "PG" and "Then the map" sections of [WORLD_PLAN.md](./WORLD_PLAN.md).
3. Do the jobs below **one at a time**. Show Chris renders after each one and wait for his "go".

## What is going on (Nov 30)
- **The topic is the world** (Chris: "lovable, livable, recognizable"), and right now the **Proving Grounds playground**: Chris wants the
  Proving Grounds to be one racing playground ("Glen Helen on crack"), then the same pieces placed round the map as an explore mode.
- **Claude built all of it in code (Nov 29-30), with plain box shapes:** rallycross through the paved circuit, an MX compound on the
  hillside, buggy stomping grounds, a stadium short course, a hill climb up the escarpment, the paddock / parking / RV camping / MX pits,
  race timing with a HUD panel, and eight more stomping grounds round the map. Layouts and names are PROPOSALs.
- **What it lacks is your part: real models.** Everything at the Proving Grounds is made of instanced boxes. That is the main job.
- To look round: `/?dev`, "Show developer tools", "Baja County (free drive)". Teleports: `;` MX, `'` stomping grounds, `/` stadium,
  `,` hill climb, `.` paddock. Fly with the phone (P), M for the big map.

## Your jobs, in order (PROPOSAL; Chris can reorder)
1. **Proving Grounds models (GLB).** Low-poly, metres, bottom-centre origin, front +z, no real brands or logos, one material per
   paintable part. Put them in `viewer/bug_viewer/public/models` (export scripts in `assets/pipeline`) and **tell Claude the file names,
   sizes and mesh names here**: Claude swaps them in. Keep each one inside the footprint given, so placement and collisions stay right.

   | Model | Footprint (w x d, m) | Notes |
   |---|---|---|
   | Pit garage row | 12 x 50 (8 bays; there are two rows) | roll-up doors per bay, a roof edge; open fronts face the paddock |
   | Team hauler (truck + trailer) | 2.6 x 21 | cab and trailer as separate meshes; trailer side panel takes a team colour; an awning that folds out |
   | Pop-up tent | 3 x 3 and 6 x 3 | canopy colour can be tinted by the game |
   | Grandstand | 12 deep, length in 10 m sections | the stadium's main one is roofed; tiered seats, stairs, a rail |
   | Race control tower | 7 x 7 | two floors, glass on the top floor |
   | Light tower / light pole | 2 x 2 | the lamps as a separate mesh so they can glow at night |
   | Start arch / light gantry | 11.6 to 17 wide | a banner area left plain (the game paints the text); the gantry carries five start lights |
   | Tire wall stack, K-rail, catch fence section | stack 1 m, K-rail 3 m, fence 4 m | many copies: keep them very cheap |
   | RV / camper trailer / van | 2.6 x 9 / 2.6 x 6 | for the camping field |
   | Hay bale, guardrail section | bale 1.4 x 0.95, rail 2 m | hill climb |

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
  `viewer/bug_viewer` (775 pass). A new test file must be added to the list in `package.json`.

## Claude's files right now: don't edit (ask here first)
- **The Proving Grounds and the map pieces:** `worlds/rallycross.js`, `mx.js`, `stomp.js`, `stadium.js`, `hillclimb.js`, `paddock.js`,
  `raceTiming.js`, `game/raceHud.js`, and their parts of `worlds/County.jsx`, `county.js`, `flora.js`, `siteData.js`.
- **Roads and land:** `worlds/highways.js`, `roadNetwork.js`, `landLayout.js`, `farmLayout.js`, `farm*` files (except the shape
  functions above), `elCentro.js`, `roadLines.js`, `landClaims*`.
- **Physics, all of it** (Chris: it is Claude's job): `rigid.js`, `suspension.js`, `drivetrain.js`, `vehiclePhysics.js`, `handling*.js`,
  `bogDown.js`, `wear.js`, `wheelGround.js`, `wheelSpin.js`, `DriveWorld.jsx`, `game/gamepad.js`, `vehicle/`.

## Not now (parked: don't start these)
Garage and shop polish, the crafting benches, customer visits, sound recordings, the controller haptics rework, the trail and dirt road
reviews, map styling. They are in the archive for when Chris brings them back.
