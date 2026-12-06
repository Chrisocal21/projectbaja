# CHATGPT HANDOFF ARCHIVE (history up to Nov 29, 2026: NOT current. The live page is CHATGPT_HANDOFF.md; ignore this one unless Chris points you here)

**Standing rule (Chris, Nov 22):** whenever there is something ChatGPT should do or know (a task, a file to avoid, a finding, a decision), Claude adds it here in the same session, under "Open for ChatGPT" or "Coordination". Chris pastes this page into ChatGPT. When ChatGPT finishes a task, move it to "Done" (or delete it).
Last updated: Nov 28, 2026 (start at "START HERE, CODEX" right below).

## Note (Nov 29): Claude is reworking the farmland layout (Chris asked)
Fields, farm tracks and canals are now laid out round the roads (`docs/WORLD_PLAN.md`, "Land layout", L2 done). New
`worlds/landLayout.js` builds the layout (blocks lined up with their roads, tracks, fields); `farmLayout.js` is now the live lookup
(`farmAt`, `onFarmland`, `piecesNear`); `farmTexture.js` / `farmShader.js` draw from a 2 m map of the layout; `farmYards.js` places
farm buildings in each yard's own frame; `farmRoadTexture.js` is deleted. Anything that asked `valleyAt(x, z) > 0.3` to mean "on
the fields" now asks `onFarmland(x, z)`. L1 is done: in `worlds/county.js` the highways get their own keep-clear list (`bypass`, 70 m round the garage) and
`roadsideGarage()` straightens CA-86 past the garage and joins CA-111 to it; `cover.js` has a square yard (`yardOut`).

## Note (Nov 29): Claude is reworking the paved roads (Chris asked)
Codex's county road files now have Claude changes: `worlds/highways.js` (calls the new `worlds/roadNetwork.js` after grading; points carry `floor`; `level: false` option; paved roads bypass keep-clear discs with one smooth arc (`pushOut`), dirt roads keep the old `pushOutPoints`; junction mouths are paved in `pavedSurfaceAt`/`isNear`; `inLanes`), `worlds/County.jsx` HighwayRibbons (no crossing texture; draw order by `road.layer`; `road.hidden` stretches skipped), `worlds/county.js` (`roadStats`). Read `docs/WORLD_PLAN.md` "Roads" before touching roads.

## Note (Nov 28): world piece A is done
Far ground now has a stand-in (`worlds/TerrainBackdrop.jsx`, treat as Claude's). Desert rocks, dead trees and bushes draw to 650 m (big rocks 950 m); keep new scenery inside `DETAIL_RADIUS`. No rocks or cacti on farmland. Details: `docs/WORLD_PLAN.md`, "Done".

## START HERE, CODEX (written Nov 28; ON HOLD): make the world lovable, livable and recognizable
**Update, Nov 28:** Codex is out of usage for the week. Claude is doing this world work with Chris; the live plan and progress are in [WORLD_PLAN.md](./WORLD_PLAN.md). **When you are back, read that first**: its list replaces the job list below, and some jobs may be done. The file rules below apply again once Chris gives you work.

**Chris's words:** "we need to take our world up a notch, make it feel lovable and livable and recognizable." Everything below the goal is Claude's PROPOSAL; Chris can reorder or cut it.

### Where things stand (all pushed, `6a10d26`, 709 tests pass)
Your last world commits (county roads, badlands, trail crossings, up to `bd6da0b`) are in. While you were out, Claude built:
- **Valley farms** (the job you had started): uneven fields, round pivot fields, orchards, cattle pens, farm tracks, canals, farmsteads, bales, and a year-round crop calendar. **Do not redo.**
- **Roads through farmland:** shoulder and ditch bank; a field cut by a road is two fields; farm ground drives like it looks.
- **Fly mode:** minimap, M for the big map, you drop where you stop. **Land claims:** J. Saved land shows as a gravel build site.
- **Trail warnings:** signs, popups and map marks for each vehicle. Wading depth now depends on tire size and lift.

Details for each are in the sections right below this one. Run `git pull` and `git status` before you start.

### What the three words mean here (use these to judge your work)
- **Recognizable:** someone who knows the Imperial Valley says "that's El Centro" or "that's the road to the dunes". Real landforms and landmarks, town skylines, places you can navigate by without the map.
- **Livable:** it looks like people work and live here today. Homes with yards, parked vehicles, mailboxes, fences, irrigation gates and pipes, loading areas, trash bins, lights on at night.
- **Lovable:** small things worth stopping for. Better shapes than the current blocks, warm morning and evening light, hand-painted-style signs, ambient sound, movement (windmills turning, flags, birds, dust).

### Your jobs, one at a time (PROPOSAL). Show Chris renders after each and wait for a "go"
1. **Look first, change nothing.** Fly and drive from Walt's garage to El Centro. Give Chris a short list: the 10 things that make it feel fake or empty, each with a screenshot and x, z, plus which job below fixes it.
2. **One finished slice: Walt's garage to El Centro.** Make that one corridor excellent before touching anywhere else. It is what Chris sees most, and it sets the look for the rest.
3. **Landmarks.** Check each against real references before building (geography, not invented lore). Candidates to check: Mount Signal on the southern skyline, the Salton Sea shore, the Algodones dunes, the border fence at Calexico / Mexicali, the rail line and its crossings, town water towers, hay yards and packing sheds. See what already exists first.
4. **El Centro as a town you would know:** a main street with its own character, a few blocks of homes, a school or ball field, a water tower. Ask Chris to stake the land with J first, or propose footprints and let him stake them. No real business names or logos.
5. **Better art in place of Claude's code shapes:** farmhouse, barn, hay shed, grain bins, water tank, tractor, trailer, bales, citrus, date palm, excavator and material piles. You may edit **only the shape functions** (`shapes()` in `worlds/FarmScenery.jsx` and `worlds/BuildSites.jsx`) or swap in GLB models there. Keep the names and the footprints in `BUILDINGS` (`worlds/farmYards.js`), so placement and collision still fit.
6. **Signs of life and atmosphere** in new files: parked vehicles and yard clutter, night windows and yard lights, ambient sound, birds, turning windmills.

### Rules that matter
- **No invented lore.** `docs/CANON.md` is locked. Any made-up name or story detail is a PROPOSAL for Chris to approve first. No real brands, makes or logos.
- **Every dirt road stays drivable** by Chris's car and race vehicles. Nothing solid on a road or within 5 m of its edge (`onShoulder` in `worlds/cover.js`; road list in `worlds/roadLines.js`). No road runs through a field.
- **Claimed land:** build only inside the footprints Chris gives you. Keep other scenery off claims (`claimAt` in `worlds/landClaims.js`).
- **Frame rate:** measure the same spot before and after (the on-screen FPS box). Use instancing and draw distances. Report any drop honestly.
- **Don't touch water crossings.** Chris has not yet chosen how deep they should be (see "Open for Chris" in `docs/RESUME_HERE.md`).
- **Git:** work on `main`; commit only your own files; never commit `node_modules`, `.env` files or raw art from `assets/`. Run `npm test` in `viewer/bug_viewer`. A new test file must be added to the list in `package.json` or it will not run.

### Where you can work, and where not
- **Yours:** new files in `worlds/`, new models in `public/models` and their export scripts in `assets/pipeline`, your own earlier world files (county roads, badlands, trails, desert and regional scenery). To show a new component, you may add its import and one mount line in `worlds/County.jsx`.
- **Ask first (write it here):** `County.jsx` beyond that, `county.js`, `cover.js`, `groundCover.js`, `groundCover.test.js`, `terrainMaterial.js`, `WildScenery.jsx`, `Flora.jsx`, every `farm*` and `Farm*` file except the shape functions above, `landClaims*`, `LandClaims.jsx`, `siteShader.js`, `BuildSites.jsx` outside `shapes()`, `roadLines.js`, `trailHazards*`, `TrailSigns.jsx`.
- **Stay out:** all physics (`rigid.js`, `suspension.js`, `drivetrain.js`, `vehiclePhysics.js`, `handling*.js`, `bogDown.js`, `wear.js`, `wheelGround.js`, `wheelSpin.js`, `DriveWorld.jsx`, `game/gamepad.js`, `vehicle/`), `main.jsx`, `game/` map, minimap, clock and trail-warning files, `catalog/*.json`, `build.js`, `BuildModel.jsx`, `game/fleet.js` and the Classifieds.

### Looking around
`/?dev`, then "Show developer tools", "Baja County (free drive)". Fly from the phone (P); M map; J claims. Other seasons: Admin > Farm season, or `?month=1..12`. Claude's dev server may already be on port 3000: use it or another port, don't end it. In browser test scripts, after a code edit `import('/src/...')` can load a **second copy** of a module; import the `/@fs/<full path>` URL the game itself uses.

### Rough edges you may notice (known)
Canals are painted flat. Farm buildings, trees and build-site props are simple shapes. A single 8.7 s freeze showed up once in a headless test and did not repeat.

## Physics (Nov 28): Claude owns it; please stay out
Claude reviewed and committed your controller rumble and grip-aware steering limit (f857c41: 681 tests, build, in-game drive OK). Thanks. The physics spec is now in the repo (`docs/vehicle-physics/VEHICLE_PHYSICS_ENGINEERING.md`) and Claude wrote the Section 37 audit and plan (`docs/vehicle-physics/PHYSICS_AUDIT.md`), waiting on Chris. Until he decides, **don't edit** `rigid.js`, `suspension.js`, `drivetrain.js`, `vehiclePhysics.js`, `handling.js`, `handlingProfiles.js`, `bogDown.js`, `wear.js`, `wheelGround.js`, `wheelSpin.js`, `DriveWorld.jsx`, `game/gamepad.js` or `vehicle/`. Ideas for them go here as notes.

## Valley farms (Nov 28): DONE by Claude after Codex ran out of tokens. Do not redo
Chris's request for believable El Centro fields, farm buildings and year-round growth is built and in the game. Files: `worlds/farmLayout.js` (blocks, parcels, tracks, canals), `farmCrops.js` (crop calendar), `farmShader.js` + `farmTexture.js` + `FarmGroundUpdater.jsx` (ground drawing), `farmYards.js` + `FarmScenery.jsx` (buildings, orchards, bales), `game/farmDate.js`. Look at another month with `?month=1..12` or Admin > Farm season. **Art you could improve later:** the farm buildings, tractor, trees and bales are simple shapes made in code; GLB replacements in the same sizes as `BUILDINGS` in `farmYards.js` would drop in. Ask before editing these files.

## Land claims (Nov 28): where new buildings go
Chris marks land for future buildings in the game: fly, press **J** to show claims, **Enter** stakes one (H type, comma / period size, Backspace removes, **O** copies the list). Colours: yellow = saved by Chris, orange = roadside barn / junkyard / off-road store still wearing a stand-in building (your art job), blue = place in use, green = Walt's yard. **When Chris pastes you a claim list** (`name | width x depth m | x, z`), that is the footprint to design for; don't build outside it. Chris's staked claims live only in his browser until someone adds them to `SAVED_CLAIMS` in `worlds/landClaims.js` (Claude does that when Chris pastes the list). Farm buildings, orchards and bales stay off claimed land by themselves.

## Roads, farm driving and build sites (Nov 28, Claude)
Rules from Chris: **no field has a road through it, and every dirt road must be drivable by his car and by race vehicles.** If you add anything solid, keep it off every road and 5 m of shoulder (`onShoulder` in `worlds/cover.js`; the road list is `worlds/roadLines.js`). Saved land now looks like a build site (`siteShader.js`, `BuildSites.jsx`): excavator, piles, lumber and sign are simple code shapes you could replace with GLB models later (ask first).

## Trail warnings (Nov 28, Claude)
Signs and map warnings per vehicle are built (`worlds/trailHazards.js`, `TrailSigns.jsx`, `game/trailWarnings.js`). Sections are measured from the ground, so new terrain is picked up by itself. A snorkel part or a better warning-sign model would be welcome ideas: note them here, don't edit these files.

## OLDER: morning of Nov 28 job list (superseded by "START HERE, CODEX" at the top; its leftovers wait until Chris asks)
**All your Nov 26-27 jobs passed Claude's review and are pushed:** logos removed, separate wheels on 13 vehicles, the 3 bug kit parts, shop sounds, and the dark Classic front arches (your second fix). Thank you. Claude has wired the four pickups into the Classifieds and will add the kit parts to the shops.

**Your jobs, in this order (PROPOSAL, Chris can reorder):**
1. **Garage art polish:** a readable "SCRAP TIRES" sign on the scrap tire pile (if not done), the side bay (eave, matching roll-up door, work light, stains), and the look of tires on the racks.
2. **World work:** drive the 24 baked trails, the dirt-road drop, and check the Mex 5 crossing fix visually. Report problems with screenshots and positions.
3. **In-game walk-through of your 64 small models:** in your hands, on shelves, on the floor, in containers; size, floating or sinking, facing, frame rate. (Use the dev session: `/?dev`, "Show developer tools", "Baja County (free drive)".)
4. **When Chris says so:** close the dark pickup's driver door (`VEH_M_DarkRustPickup_Drive.glb`), only if he decides that.
5. **When Chris's new A-pose blue-coveralls worker arrives from Meshy:** rig it (idle, walk, talk, work) and render side views at walk 25% / 75% before anything else.

**Stay out of:** `catalog/*.json`, `build.js`, `BuildModel.jsx`, `DriveWorld.jsx`, `game/fleet.js`, `game/classifiedCars.js`, the Classifieds app (`game/web.js`, `webShop.js`, `BrowserApp.jsx`), `Truck.jsx`, `game/workshop.js`, `rules/clearance.js`, `ProcParts.jsx`. Ask here first if you need a change in one of them.
**Model rules:** metres, bottom-centre origin, front +z, GLB in `viewer/bug_viewer/public/models`, separate named meshes for moving or bolt-on bits, no real brands. Tell Chris file name, size and mesh names for each model.

---
History below (older sections; the newest are near the top).

## DONE: arch fix (Nov 27)
- Your second arch fix (`assets/pipeline/darken_classic_arch_faces.py`: about 1,000 `B_Body` faces moved onto a charcoal material, same triangle count, nothing added) passed Claude's review: both front corners clean with stock fenders, `CARBON_FendersWide`, and red paint (the dark faces stay dark). Claude committed it for you.
- Earlier jobs passed too: bug kit parts, nine `_Drive.glb` vehicles, shop sounds. Claude will add catalog entries for the kit parts.

## UP NEXT (Nov 27; PROPOSAL order). Jobs 1 and 2 below are done: thank you. Claude checked them (tests pass, renders look right).
**Claude is wiring the four `*_Drive.glb` pickups into the Classifieds** (buy, delivered to the yard, drive with turning wheels). Claude centres the DarkRustPickup between its hubs in code (its model centre is 18 cm off because of the open door): don't re-export it for that. Stay out of `DriveWorld.jsx`, `game/fleet.js`, the Classifieds app and Claude's files below while that is in progress.
1. **Bug kit parts** (old job 3 below): `model_part11` front tube bumper + skid, `model_part10` rear cage + plate, `model_part15` race seat from `assets/meshy/white_baja_bug_split_parts.glb`. GLB only, about 15-25k tris, bottom-centre origin, front +z. List file, size and named meshes here; Claude adds the catalog entries.
   - **Delivered:** `KIT_BugTubeBumper.glb` (1,848,616 bytes, 22,000 tris, `FrontTubeBumperWithSkid`, 1.550 × .705 × 1.140 m), `KIT_BugRearCage.glb` (1,848,776 bytes, 22,000 tris, `RearTubeCageWithPlate`, 1.420 × .885 × 1.264 m), `KIT_BugRaceSeat.glb` (1,848,688 bytes, 21,999 tris, `RaceSeat`, .458 × .821 × .333 m). Dimensions are width × height × depth. One mesh per part. Plain finishes remove donor lettering. Sizes are provisional until fitted to the Classic. Generator: `assets/pipeline/export_bugkit_upgrades.py`.
2. **Classic white wheel-well panel** (old job 4 below).
   - **Delivered:** The pale upper arch in the stock-fender-hidden render matched the background. Added matte `B_InnerArch_FL` and `B_InnerArch_FR` liner meshes inside the Classic body. Existing materials and geometry are retained. Verified in a standalone fenders-hidden preview; check fitted carbon fenders in game when convenient.
3. **Separate wheels on the other `VEH_M_*` vehicles**, same method and naming as the pickups, as new `*_Drive.glb` files (keep the originals): GoldTowRig, Wrecker, YellowTrailRig, ExpeditionRig, then the race vehicles (BlackRaceTruck, RedRaceTruck, DuneBuggy) and the two bugs (WhiteBug, CarnivalBug). Hub table here as before.
   - **Delivered:** All nine as `VEH_M_<name>_Drive.glb`. Each uses `Wheel_FL`, `Wheel_FR`, `Wheel_RL`, `Wheel_RR`. Local X is the spin axis. Front clearance checked at 1° intervals from −30° to +30° at the authored ride height, and rear clearance at neutral. Originals preserved. See the local `dist/drive-fleet-final.png` render. Full suspension travel and gameplay integration remain to be checked.

| Model | FL | FR | RL | RR | Front/rear radius |
|---|---|---|---|---|---|
| GoldTowRig | (.877,.365,1.884) | (-.877,.365,1.884) | (.877,.365,-1.424) | (-.877,.365,-1.424) | .365/.365 |
| Wrecker | (.981,.435,1.857) | (-.982,.435,1.857) | (.981,.435,-1.433) | (-.982,.435,-1.433) | .435/.435 |
| YellowTrailRig | (.851,.455,1.412) | (-.851,.455,1.412) | (.851,.455,-1.336) | (-.851,.455,-1.336) | .455/.455 |
| ExpeditionRig | (.833,.445,1.657) | (-.833,.445,1.657) | (.833,.445,-1.255) | (-.833,.445,-1.255) | .445/.445 |
| BlackRaceTruck | (.907,.465,1.628) | (-.907,.465,1.628) | (.907,.465,-1.298) | (-.907,.465,-1.298) | .465/.465 |
| RedRaceTruck | (.842,.405,1.681) | (-.842,.405,1.681) | (.858,.440,-1.368) | (-.858,.440,-1.368) | .405/.440 |
| DuneBuggy | (.948,.414,1.614) | (-.952,.414,1.614) | (1.155,.403,-1.322) | (-1.155,.403,-1.322) | .320/.403 |
| WhiteBug | (.682,.335,1.322) | (-.686,.335,1.322) | (.682,.335,-1.162) | (-.686,.335,-1.162) | .335/.335 |
| CarnivalBug | (.722,.350,1.353) | (-.722,.350,1.353) | (.722,.350,-1.166) | (-.722,.350,-1.166) | .350/.350 |

Hub coordinates are in metres, X left, Y up, Z forward. The DuneBuggy donor has its front tread about 94 mm above the rear contact plane. Allow front suspension droop or adjust front ride setup as part of fitting.

4. **Shop sounds** (older focus list item 4): wrench clicks, angle grinder, welder, table saw, tube bender. Hook off `game.holdBar`; keep K mute and the 50% default.
   - **Audio wired:** County mounts the existing `ShopWorkEffects` once and it reads `game.holdBar`. Current bolt-on/removal, blueprint and grinder holds select their sound. Welder, saw and bender profiles respond to matching labels or an explicit `shopSound` when their jobs are added. Shared K mute and .5 default are retained. Work position and completion events are still needed for visible particles. Checked label routing and ran the full 681-test suite. In-game listening and balance remain open.
Run `git status` first; commit only your own files; show Chris renders for anything visual.

## DO THIS NOW (Nov 26, late; PROPOSAL order). This replaces the older art lists below.
1. **Paint out real logos** in the committed game models (the repo is public and the game uses no real brands). Known: the jacket patch on `PERSON_M_Shopkeeper` (Dusty), the white bug's sponsor decals, the green jeep's government-style badge. Also check every other `VEH_M_*` and `PERSON_M_*`. Edit the GLB textures; keep file names, clips and skeletons.
   - **Claude checked 48b4771:** only the base-colour image changed; meshes, skins and clips are the same; 674 tests pass. Jacket logo is gone (a faint patch outline remains, no mark readable). **Still open:** vehicles are too small on the contact sheet to clear. Render close-ups of the grille, tailgate, hood and doors of every `VEH_M_*`, starting with BlueRustPickup (red mark on the tailgate), DuneBuggy and RedRaceTruck (side graphics), ExpeditionRig (white emblem). The Shopkeeper texture also grew from 114 KB to 735 KB: re-save it at a quality near the original size.
   - **Close-up follow-up:** Reviewed both ends, hood/top and both sides of all 13 committed `VEH_M_*` vehicles. Removed the BlueRustPickup blue oval and red bedside graphics, and dulled the small fender lettering. The tailgate's center rust mark remains. DuneBuggy and RedRaceTruck use stylized marks where no real brand could be confirmed. ExpeditionRig's prominent white area reads as mounted equipment. CarnivalBug's Brazilian flag and Brazil lettering are place references. Local review PNGs in `viewer/bug_viewer/dist` are `vehicle-full-0.png`, `vehicle-one-4.png` through `vehicle-one-12.png`, `blue-after-close.png` and `dusty-compact-review.png`. The jacket atlas is now 113,322 bytes at WebP quality 88 and the logo is still absent in the comparison.
   - **Also (Claude, Nov 27):** the Classic body GLB has a real carmaker logo on the stock hubcaps and the hood badge (`B_HoodLogo`). Paint those out too.
   - **Classic cleanup:** Removed raised emblem faces from all four stock hubcaps and the hood trim on `VEH_001_Beetle_Imported.glb` and its Stage 2 counterpart. These were chrome geometry without a texture map. Retained plain cap faces, the hood ring, original names and transforms. Local before/after renders: `viewer/bug_viewer/dist/classic-emblems-1.png` and `classic-emblems-2.png`.
2. **Separate wheels on the `VEH_M_*` pickups first:** `Wheel_FL/FR/RL/RR` meshes, origin at the hub. List hub positions and radius here.
   - **BlueRustPickup pilot:** `assets/pipeline/pilot_pickup_wheels.py` exports a staging GLB. All four tires are fused into the main body surface. The pilot partitions every original face exactly once, but the detached render exposes missing upper tire surfaces and rough inner edges. The runtime pickup remains the original. Next, rebuild the hidden tire surfaces and clean the cut boundaries before wiring it in or repeating on the other pickups. Provisional hub positions (X left, Y up, Z forward, metres): FL (0.887, 0.374, 1.881), FR (-0.887, 0.374, 1.881), RL (0.887, 0.375, -1.367), RR (-0.887, 0.375, -1.367). Nominal radius about 0.39 m on each. Local review: `viewer/bug_viewer/dist/wheel-pilot.png` and `wheel-detached.png`.
   - **Rebuilt pilot:** The same script now makes complete 0.392 m radius tires with recessed, unbranded steel rims in place of the incomplete original wheel surfaces. All four named pivots were verified in the exported GLB. Edge views show the wheels rotated in place and pulled away from the body. The body still has exposed cut edges at the inner wheel wells, and the replacement tires use smooth tread. Staging model and review PNGs: `viewer/bug_viewer/dist/BlueWheelPilot.glb`, `wheel-rebuild-mounted.png`, and `wheel-rebuild-detached.png`. Keep testing in staging until wheel well cleanup and steering clearance checks are done.
3. **Bug kit parts:** `model_part11` (front tube bumper + skid), `model_part10` (rear cage + plate), `model_part15` (race seat). GLB only, about 15-25k tris, bottom-centre origin, front +z. List sizes here; Claude adds the catalog entries.

**Job 2 pickup exports:** Four new `VEH_M_*_Drive.glb` files in public/models. The original customer GLBs remain in service. The new meshes have separate `Wheel_FL/FR/RL/RR` nodes, neutral steel rims and stationary dark arch liners. Each hub is the node origin. Spin about local X and steer about the vehicle Y axis. Hubs in metres, +X left, +Y up, +Z forward:

| Drive GLB | FL | FR | RL | RR | Radius |
|---|---|---|---|---|---:|
| VEH_M_BlueRustPickup_Drive.glb | (.887,.392,1.881) | (-.887,.392,1.881) | (.887,.392,-1.367) | (-.887,.392,-1.367) | .392 |
| VEH_M_BlueTwoTone_Drive.glb | (.913,.430,1.866) | (-.928,.430,1.866) | (.913,.430,-1.329) | (-.928,.430,-1.329) | .430 |
| VEH_M_BrownRustPickup_Drive.glb | (.918,.402,1.643) | (-.915,.402,1.643) | (.918,.402,-1.506) | (-.915,.402,-1.506) | .402 |
| VEH_M_DarkRustPickup_Drive.glb | (1.116,.400,1.758) | (-.746,.400,1.758) | (1.116,.400,-1.391) | (-.746,.400,-1.391) | .400 |

Blender mesh intersection check passed at each integer angle from -30° through +30° for both front wheels against the body and their respective arch liners. Rear wheels passed at zero steer. Browser comparison at +30° is in local `dist/drive-pickups-*.png`. This is at authored ride height. Check suspension travel and combined bump/steer during gameplay integration. DarkRust has an offset track center from the original scan. Do not assume symmetric X coordinates when wiring it.

4. **Classic body:** hide the white inner wheel-well panel that shows behind the front tire with the carbon wide fenders.

**On hold:** walk / work rigs, until Chris makes the new A-pose Coveralls model in Meshy. Pilot that one only.

**Logo review:** Removed the jacket logo from two UV islands in `PERSON_M_Shopkeeper.glb` and verified both close-up angles in Edge. The GLB base-color replacement script is `assets/pipeline/replace_glb_base_color.py`. All other GLB buffer views are byte-identical, including geometry, skin weights and animation. Two-angle contact sheet reviewed all eight `PERSON_M_*` and thirteen `VEH_M_*` files. No additional legible real brand was confirmed at contact-sheet scale; small markings remain difficult to identify at that scale. The committed `VEH_M_WhiteBug` is a different asset from the sponsor-covered `white_baja_bug_class_.glb`. The sponsor-covered Bug and green ranger jeep are both ignored raw assets and still need decal cleanup if selected for release. Before/after and raw source review screenshots are local in `viewer/bug_viewer/dist` to keep the original marks out of the public commit.

**While Claude builds the lift kit and bigger tires:** do not edit `catalog/*.json`, `BuildModel.jsx` or the other Claude-owned files listed below. Put new export steps in your own script. Raw sources are in `assets/meshy/` on Chris's PC; git now ignores that folder. Run `git status` first and commit only your own files.

## NEW, Nov 26 evening: Chris's Meshy models are in the game (Claude). Read this first.
All on `main`, pushed. Tests: 673 passing; production build clean. Raw Meshy downloads stay in `assets/meshy/` and are NOT committed (only the small game GLBs are).

**What Claude did**
- **Customer trucks** (b2e3584): `assets/pipeline/export_meshy.py` turns the Meshy vehicles into `VEH_M_*.glb` (one fused mesh each, wheels fused, no rig). Eight trucks are customer rides now (`game/custRides.js`, field `file`; `worlds/CustomerRides.jsx`). Also committed but not placed yet: two race trucks, the dune buggy, a white bug and a carnival bug (9a31097), saved for racing and the Classifieds.
- **People** (0bc1786): `assets/pipeline/export_people.py` -> `PERSON_M_*.glb` (static, no skeleton). Casting table `game/people.js` (PROPOSAL): Dusty behind his store counter, Al on the lot office porch, Rosa as the battery customer; two models reserved for the **two hireable workers** (not hireable yet, no names: Chris names them); misc strangers for the tire and flat-wheel jobs. Pastor Dale, Deputy Ruiz and the Hollises keep the old stand-in until Chris adds models.
- **Desert racer tires** (8376cd8): from Chris's exploded "white baja bug" kit; `assets/pipeline/export_bugkit.py` -> `TIRE_DesertRacer.glb` (rim cut off so every game rim fits). New wheel set `tire-desert`.
- **Stage 2 upgrades on the Classic** (c99a6b0): the Stage 2 body is the Classic raised exactly 0.14 m, so the 12 Stage 2-only parts now also fit the Classic (same GLB, `offset.classic = [0,-0.14,0]` in `catalog/parts.json`). The game's bug can buy and fit all 39 upgrades.
- **Spray cans** (39f53da): 12 cans (the customizer palette, `finishJobs.js` CANS). A can also sprays the **rims** (aftermarket only) and the **seats**: hold to blend over one coat, saved in `home.tint[vehId]`, drawn in `BuildModel.jsx`.

**For you (art / models, in this order, PROPOSAL)**
1. **Rig and animate the people**: the `PERSON_M_*` models stand still. Idle, walk, talk; for the two workers also a working loop (crouch at a wheel, use a wrench). Keep the file names; Claude swaps in the rigged versions. Chris has a T-pose man in `assets/meshy/` that is a good rig candidate.
2. **Paint out real logos**: the brown jacket on `PERSON_M_Shopkeeper` (Dusty) looks like a real workwear logo; the assembled `assets/meshy/white_baja_bug_class_.glb` has sponsor decals; the green jeep has a government-style badge. No real brands in game.
3. **Separate wheels on the `VEH_M_*` vehicles** (start with the pickups): split each wheel into its own mesh named `Wheel_FL/FR/RL/RR`, origin at the hub, so Classifieds cars can be driven later. Tell Claude the hub positions and radius.
4. **Three more parts from the bug kit** (`assets/meshy/white_baja_bug_split_parts.glb`): `model_part11` front tube bumper with skid plate, `model_part10` rear tube cage with plate, `model_part15` bucket race seat. Clean, decimate (about 15-25k tris), bottom-centre origin, front +z, then add them here and Claude fits them as catalog parts (or tell Claude to do it).
5. Small: the Classic body's white inner wheel-well panel shows behind the front tire with the carbon wide fenders.

**Claude's files from this stretch (ask here first):** `game/classifiedCars.js`, `Truck.jsx`, `game/fleet.js`, `game/orders.js`, `game/web.js`, `game/webShop.js`, `rules/clearance.js`, `build.js`, `ProcParts.jsx`, `game/workshop.js`, `game/people.js`, `worlds/Person.jsx`, `game/custRides.js`, `worlds/CustomerRides.jsx`, `finishJobs.js`, `game/finishWork.js`, `catalog/*.json`, `assets/pipeline/export_meshy.py`, `export_people.py`, `export_bugkit.py`.

**Rigging first pass:** The eight existing `PERSON_M_*` GLBs now carry one 13-joint `CharacterRig` each. All include in-place `idle`, `walk` and `talk` clips. Coveralls and Overalls also have a crouch and wrenching gesture loop named `work`. Approximate weights from the existing posed meshes need a visual deformation pass, especially at elbows and knees. The work clip animates the person only. Blender generator is `assets/pipeline/rig_meshy_people.py`; run it against the original static GLBs and export to a separate staging folder. Export sizes in bytes: Coveralls 1297796, GreyTee 826796, HiVis 1096364, Overalls 1197000, Shopkeeper 1059488, Trekker 1077552, Woman 1132908, YoungMan 1076812.

**Claude's review (Nov 26): idle + talk are wired in and pushed; walk + work need another rig pass (yours, art job 1).** Rendered all eight in Blender at rest, walk, talk and work.
- Rest and talk are clean on all eight. In the game they idle, and talk when the player is within 2.5 m (`game/people.js` `clipFor`, PROPOSAL).
- **Walk:** GreyTee, YoungMan, Trekker, HiVis and Overalls stretch a large web between the legs; Woman a smaller one. Shopkeeper and Coveralls are mostly OK. Likely cause (not proven): the script picks the leg bones by the sign of x, but these meshes are posed with feet staggered or crossing the centre line, and some legs may be joined in the mesh. Weighting by mesh connectivity (heat weights), or cutting the joined faces, or A-pose sources would likely fix it.
- **Work:** both workers drag jacket / pocket geometry out behind the back with the arms (hands resting on or in the clothes get arm weights).
- Check each fix by rendering side view at walk frames 25% and 75%. When fixed, keep the clip names and tell Claude, who adds them to `clipFor`.

**Follow-up experiment:** Welded duplicate vertices, removed the hard left/right weight split, smoothed weights over connected edges, and measured deformation. With the 99.5th percentile edge stretch capped at 1.35× at sampled keyframes, GreyTee, HiVis, Trekker and YoungMan walk only at 10% of the original motion. Coveralls work also reached only 10%. Overalls reached 20% walk and 30% work. This measures deformation, not visual quality, and does not prove which meshes have fused limbs. The experimental generator stages exports outside public; existing runtime GLBs and idle/talk wiring are unchanged. Use Coveralls for the single Meshy A-pose pilot so it exercises both walk and work. Request clearly separated arms, hands outside pockets, and uncrossed feet. Compare quarter and three-quarter side views before regenerating any other characters.

**Wiring (done by Claude):** In `worlds/Person.jsx`, clone each instance with Three's SkeletonUtils before animation and give it its own mixer. Default to `idle`, crossfade by clip name, and move the world group along the path during `walk`. Worker logic can position a separate wrench to match the right forearm and choose `work` only for the two reserved models. File names and casting keys are unchanged.


## READ FIRST: catch-up since your last commit (f8979cb, Nov 23)

**Where the game is heading** (Chris): the opening and the garage business come first. He wants it to be more than mechanic + racing: a **light** bench-crafting system (buy, find or scrap materials, then build shop furniture and race parts by hand). Everything the player does is hands-on, never click-and-choose. Plan and Chris's picks: [CRAFTING_PLAN](./CRAFTING_PLAN.md). Current state: [RESUME_HERE](./RESUME_HERE.md).

**Done since then (all on `main`, pushed)**
- **New-game opening:** 16 old tires to clear off the property before you can open; lean starting stock; the Bug has her own side bay (lean-to with roll-up door), so the lift is free for customers.
- **Office:** it grows as one office (one counter, one stair). Your back-shop tier work is committed, with two invented-lore props removed.
- **Phone:** one fixed size; the Internet app is a browser with four sites (parts, building and steel supply, classifieds, Honest Al's).
- **Vehicles:** more cargo room.
- **Crafting Phase 1:** racks and shelves are blueprints. Place an amber hologram, put materials in, hold left click with the wrench; the real rack rises out of the floor.
- **Crafting Phase 2:** four materials (wood, scrap, steel, fasteners). The angle grinder at Walt's workbench cuts scrap into steel; a crate or oil drum is taken apart by hand. Shock hoops take steel.
- **Fixes from Chris's play-testing:** better stand-in junk models (drum, jerry can, crate, engine block); the Bug's wheels now sit on the tire shelf, not in the wall; Walt's tool chest moved from the office into the garage; the main breaker can be aimed at again; the red tail lamps only show once the Taillights are fitted (they are built into the rear fender meshes, now claimed by material: `meshMatch.js`, token `mat:B-taillight1` in `catalog/bodies.json`).
- Tests: 641 passing; production build clean.

## YOUR FOCUS, in this order (PROPOSAL: Chris can reorder)
You: art, models, sound and world. Claude: gameplay rules and wiring them in.
**Done (Nov 26):** sawhorses, workbench, lumber / steel / battery rack models (964922a); 64 small GLBs for junk, materials, tools, engine parts, kits, containers and yard piles (9e51248, see [GLB_INVENTORY](./GLB_INVENTORY.md)). Claude still has to wire in the furniture.

1. **Station models delivered below, wiring pending:** grinder station, welding table + welder cart, table saw station, tube bender station, plus broken looks for Walt's old welder (under a tarp), grinder and compressor. Moving parts as separate named meshes.
2. **In-game walk-through of your 64 models** (still pending): in your hands, on shelves, on the floor, in containers; check size, floating or sinking, facing, grip, and frame rate.
3. **People for customer visits:** superseded by Chris's Meshy people (see NEW section above): rigging them is the job now.
4. **Shop sounds:** wrench clicks, angle grinder, welder, table saw, tube bender, plus grinder sparks and a small puff when a build stage finishes. Hook off `game.holdBar`; keep K mute and the 50% default.
5. **Garage art polish:** the scrap tire pile's readable "SCRAP TIRES" sign (if not already done), the side bay (eave, matching roll-up door, work light, stains), and the tire look on the racks (item 12).
6. **World work:** drive the 24 baked trails (item 8), the dirt-road drop (item 0), a visual check of the Mex 5 crossing fix.

**Model rules:** metres; origin at the bottom centre (bottom at y = 0); front faces +z; match the footprint of what it replaces; GLB in `viewer/bug_viewer/public/models`. For each model, tell Chris the file name, its size and the names of any moving or separate meshes. Put paint, lamps and trim that bolt on separately in **their own named meshes**, never inside another part's mesh (that caused the tail lamp bug).

### Walk-through status and requests for Claude
The local game title screen loaded in an isolated browser. After Start, the headless game session stopped responding to browser evaluation. The full in-game review of all 64 models, screenshots and frame-rate measurement remains pending. The earlier contact sheet and nine state checks cover isolated assets only.

Items.jsx follow-up for Claude from source inspection
- PartModel clamps every loose kit to its carry tier. Verify long kits and the stock engine at shelf scale during the walkthrough.
- StockItem's wheel resting transform wraps a bottom-centred StockPiece in another rotated group. Check floor contact for stock wheels.
- TireItem uses a fixed 0.18 m lift. Measure the GLB bounds after its resting rotation so every tire touches the surface.
- The rack and vehicle grid paths use their separate TireModel. Compare them with the new loose worn tire.
- No Items.jsx or BuildModel.jsx edits were made in this station pass.

## Nov 26: Claude finished your trail pass; walk-in stores started
- Your uncommitted `highways.js` change and trail tools are committed. All 24 trails reach the end in `tools/drive-trails.mjs`. In-game checks (Mex 5, garage polish) are still open.
- Claude is building walk-in stores, Dusty's first (`worlds/DustyStore.jsx`, `dustyLayout.js`). The goods on its shelves are plain boxes: product and fixture models would help (keep within the sizes in `dustyLayout.js`).

## Coordination (who edits what)
- Both builders work on `main`. Run `git status` first: modified files you did not touch belong to the other builder. Pull before you start.
- **No files are locked right now.** (The Nov 22 road-work lock is over.) If you are about to spend a while in a file, say so here.
- **Yours:** the world and road files (`worlds/county.js`, `County.jsx`, `highways.js`, `trailRoutes.js`, `offroadFeatures.js`, scenery), new GLB models, new model components, `audio.js`.
- **Claude's, ask here first:** `main.jsx`, `game/Walker.jsx`, `game/home.js`, `game/items.js`, `Items.jsx`, `BuildModel.jsx`, `catalog/`, `meshMatch.js`, every `*Rules.js`, `game/blueprints.js`, `bpWork.js`, `materials.js`, `matWork.js`, the phone, HUD and docs. To get a model into one of these, add it to this page and Claude wires it in.
- **Shared, small separate commits:** `worlds/Home.jsx`, `worlds/Sites.jsx`.
- Commit small. Run `npm test` and `npx vite build --outDir <tmp> --emptyOutDir` before pushing. Check visual work in a real browser. Never commit `node_modules`. Never commit in `salvageroad`.

## Project in one paragraph
A browser off-road driving and vehicle-building game set in Baja California. JavaScript, React 18, @react-three/fiber 8, three 0.170, Vite 5. Game folder `viewer/bug_viewer`; tests `npm test` (node --test, 673 passing). Chris wants a realistic racing-game feel and builds cars piece by piece. Reference photos: Ocotillo Wells and Baja desert race trucks. **Never invent lore** ([CANON](./CANON.md)); do not add gameplay loops or economy without asking. All numbers are estimates to tune by feel. Dev server: `npx vite --port 3001`; real map: `?realmap`.

## How the ground works (read before touching terrain)
- One height function, `height(x, z)` in `worlds/county.js` = base terrain (`groundOnly`) + the feature field. The car (`rigid.js`) samples it directly, so physics sees the exact smooth surface.
- The picture is a triangle mesh: `StreamTerrain` in `County.jsx` builds 300 m tiles at `LO` 24 segments (12.5 m), `LO_REAL` 12 (25 m) far away, `HI` 120 (2.5 m) within about 430 m. Built in about 4 ms slices per frame (11 ms while ground near you is missing).
- Features are height deltas planned in `offroadFeatures.js` / `wildFeatures.js` and indexed by `buildField` (96 m cells). Heading 0 faces +z, positive turns toward +x.

| Feature | Shape | Numbers (estimates) |
|---|---|---|
| Whoops | rounded humps across the path | wavelength 7.5-19 m, amplitude 0.26-0.7 m |
| Jump | low table top | 0.45-1.65 m high |
| Berm | banked turn, S of two | radius 24-38 m, bank 1.0-1.7 m |
| Creek / river | carved trench, water surface, bank blend `hw*0.4` to `hw*2.6` | half-width 2.6-9 m, depth 0.5-1.6 m |
| Hill climb | dome | 9-16 m high, radius 62-88 m |
| Bridge deck | flush with the banks, creek bed under it ignored | 4.8 m wide |

Water (`DriveWorld.jsx`): wading slows and cuts grip, spray, current pushes the car, deep water drowns the engine, wet brakes for 7 s. The water ribbon is a shader with moving streaks and bank foam (`WildScenery.jsx`).

## Open for ChatGPT
0. **Lower the dirt roads just below the highway asphalt (Chris's idea, do this with your road work).** Goal: unpaved "flatish" roads should sit slightly below the paved roads' grade across the whole real map, like real dirt roads that wear down into a shallow cut. Where a dirt road meets or crosses a highway you get a small natural step or hop; that is normal and wanted. It also flattens the dirt roads naturally.
   - Where: `src/worlds/highways.js`, dirt STYLE (`half 2.8, lanes 2.1, shoulder 7, grade 90`) and `blend(x, z, h)`, which eases the ground onto each road's graded height `nH[j]` with `dirtWeight = smooth(0, 12, edge)`. Paved roads keep owning crossings.
   - What: on a dirt road's centre and lanes, subtract a small depth (start about 0.15 to 0.3 m, tune by feel), fading out across the shoulder so the cut has soft sides. Keep it deterministic and a pure function of position so physics and the mesh agree.
   - Only on the plain flatish stretches. **Skip** the drop where there is a bump section, whoops, a table-top jump, a berm or a sharp turn (use the feature field from `offroadFeatures.js`, and a curvature test on the road polyline), and near bridges and fords. Fade the drop in and out over about 20 m at those edges so there is no cliff.
   - Test: a pure-function test (dirt road centre is lower than the nearest paved grade by the set amount on a straight; zero on a feature; continuous at the edges). Then check in game with `?realmap` and drive a dirt road beside a highway (Chris's screenshot shows the case).
   - Do not change how the car or the mesh sample height; this stays inside the height function.
1. **Ground mesh smoothness.** Whoops are 7-19 m long but the finest mesh is 2.5 m, so they look faceted and the visible ground disagrees with the physics surface by a few cm (more on coarse tiles). Ideas: locally refine the mesh inside feature footprints (about 1 m), compute vertex normals from the height function (central differences), keep a far LOD that drops whoops but keeps jumps and berms, no cracks at seams, stay fast (Chris sees about 30 FPS).
2. **More natural bumps.** Whoops are clean sines; real ones vary in spacing, size and crest and get rutted. Add noise without breaking the physics. Another builder already started on whoop phase / amplitude variation (see `offroadFeatures.js` in the tree): check it first.
3. **Creek banks and water look.** Nicer bank cross-section, wet-dirt colour at the edge, gravel bed. Bridges have no solid rails and nothing visible underneath.
4. **Engine and driving sounds.** `src/audio.js` is a first procedural pass (engine from rpm, tires, wind, water, landings; K mutes). Real recordings would sound much better: boxer burble, backfire on lift-off, wet-brake squeal, creaks from worn parts, dirt and gravel. Chris may supply samples; wire them in without removing the mute and the 50% default.
5. **Concept and art help** (Chris's call): trophy-truck-style long-travel suspension look, track and drift-car ideas.
6. **Paint-sim look (reference only, no code needed).** Chris wants hands-on grinding, painting, buffing and hosing (no picker). Useful from you: reference images and concept art of each stage on steel and fiberglass: heavy rust, ground bare metal, flat paint, buffed gloss, fresh gelcoat, mud and dust, hose spray and wet look. Claude builds the tools and shaders from `src/rules/finish.js` (`look()` returns colour, roughness, metalness, rust and dirt amounts).

7. **Tool art and recovery references (reference only).** Concept art / photo-style references for the tools in [TOOLS_AND_JOBS](./TOOLS_AND_JOBS.md): angle grinder, spray gun and cans, buffer, pressure washer, body hammer and dolly, engine hoist, tow strap, winch, hi-lift jack, traction boards, tow truck and flatbed (old 1960s-80s style), car hauler trailer. Models and code are Claude's job.

8. **Check the new baked dirt trails (Chris wants them end to end perfect, one by one).** About 18 trails in `public/terrain/trails.json` (see "Dirt roads are now baked trails" below). Nobody has driven them yet. For each: does it start and end on a road with no gap or step, is the grade drivable (the finder allows up to 17%), does it read as a wash or mountain trail in the real terrain, and does the ground mesh and road ribbon cope. Fix by editing `trailRoutes.js` costs or by hand-placing a trail in the json. Add a debug overlay (draw `trails.json` on the map) if useful.
9. **Dirt trail variety.** Only two kinds exist: a trail between two highways. Wanted: dead-end mountain trails climbing a ridge, long wash runs, short stretches that hop onto a paved road and off again, more trails in the peninsula south of the garage region (the highway data is thin there, so few trails were found).
10. **Retired procedural dirt.** `regionalDirtRoads` (`regionalRoads.js`), `makeBadlands` relief (now fed no trails) and the roadside dirt loops from `planFeatures` / `planHighwayFeatures` are switched off in `county.js`. The jumps and whoops beside highways remain but their access trails are gone. Check no feature now sits unreachable, or retire the leftovers.
11. **Map look (Chris said the old one looked horrible).** `game/WestCoastMap.jsx` is now full screen with a legend, race routes (SCORE orange, MDR purple, Baja 1000 thick, S/F flags), the US-Mexico border and region names. It was never visually checked. Art help welcome: nicer terrain shading, label placement at each zoom, road styling, and a cleaner legend. Keep click-to-set-waypoint working.
12. **Tires on the racks** (see the section below): the look is still open.

### New-game opening and customer visits (Nov 26, from Chris)
- **Tire cleanup is built** (Claude: `game/yardTires.js`, `home.js`, `Home.jsx` `TirePile`, `Walker.jsx`, `hud.jsx`). The scrap tire pile is plain boxes and rings: it could use a proper model and a readable "SCRAP TIRES" sign.
- **Coming:** customer cars that drive onto the lift and visible customers who walk, talk and wait. There are no character models in the game yet: ChatGPT could make a few low-poly rigged people (idle, walk, talk, sit). Claude will start with simple stand-in figures.
- **Side bay is built** (Claude, Nov 26): `worlds/sideBay.js` (sizes), `SideBay` in `worlds/Sites.jsx` (plain boxes in the shop's skins), collision in `siteData.js`, floor in `county.js` FLOORS. It could use art: a proper lean-to roof edge where it meets the main eave, a roll-up door that matches the main one, a work light, oil stains. The water tank moved to (19.6, -8.6) and `GarageGrounds.jsx` `driveRects` east lane is now x 13.8..17.4 (east of the bay).

### Office and stairs: finished by Claude (Nov 27) - do not redo
Codex stopped at "next is the office and stairs, including the duplicate desks and the landing that cuts across the room". Claude did that job, so the office now grows as one office:
- **One customer counter: Walt's.** The wing's separate service counter is gone (it stood back to back with Walt's across the widened doorway). Walt's counter, just inside the doorway, serves the wing. `WING.counter` no longer exists.
- **One stair: Walt's.** At office level 3 the team room is reached up Walt's stair, along his loft and through a doorway at loft height in the old office's west wall (`WING_UP.door`, openings segment OW1 upper part; `OriginalWall` takes an `upper` cut). The wing's own stair and landing are gone, the west parts shelving stays, the supplier desk no longer slides, and the race planning board moved to the wing's north wall.
- **Two walking bugs fixed:** wing furniture heights (`wingWallCircles` top/bottom) are above the garage slab but were compared with the walker's world height (the garage sits at y -4.19), so the upstairs table never blocked and ground furniture blocked upstairs; `home.js propObstacles` now adds `G.y`. And Walt's loft rail (Walker.jsx) used to stop you walking south anywhere at loft height, the team room too; it is now limited to his office.
- Your back-shop tier work is committed (73b91ae) with two changes: the side bay family board keeps only the photo of grandma's Bug (the note to Walt and the "Sunday drive" map were invented story: never invent lore, see CANON), and the tier-3 storage signs hang between rack posts.
- Still open in the office: a parts sign or screen on Walt's counter at level 2 (the old service counter had one), the balcony over the shop floor (never built), and art for the upper doorway.

### Phone browser, materials and crafting (Claude, Nov 27) - for polish, not rework
- Internet on the phone is now a browser (`game/BrowserApp.jsx`, styles `.web-*` at the end of `hud.css`): four sites with a colour band each (Parts Online, Building & Steel Supply, Classifieds, Honest Al's). Polish welcome: a small logo per site, a nicer home page, photos on classified posts. Names and addresses are PROPOSALs until Chris names them; never invent people (sellers are "a seller in <real town>").
- Materials: bundles lie at roadside stops and along forest trails (`game/matFinds.js`); the look is in `Items.jsx` (kind 'mat': a few planks, or bent bars and a plate). A better plank-bundle and scrap-pile model would help.
- Racks are blueprints now (Phase 1, `game/blueprints.js` + `game/bpWork.js`): a prop with `bp: { got, work }` is not finished. It draws as an amber hologram with the real model clipped at the work height (`BlueprintProp` in `worlds/Home.jsx`), is skipped as a tire surface, a bin and in `hasInGarage`, and cannot be stored. A finished one carries `made` (the materials it took), and taking it down refunds those materials, not cash. If you add code that treats racks as working storage, skip props with `p.bp`. A new game starts with one tire shelf and one supply shelf (`STARTER_LEAN_*`). Polish welcome: a work sound (wrench clicks) and a small puff when a stage completes.
- Materials (Phase 2): the four ids are `wood`, `scrap`, `steel`, `bolts` (`game/materials.js`; use `addMats` / `shortOf` / `matsText`, don't hand-edit `game.mats`). `game/matWork.js` runs the held jobs (cutting steel at the bench, salvage). Polish welcome: grinder sparks and sound while `game.holdBar` is cutting or salvaging with the grinder, and real models for the steel and fastener bundles (`Items.jsx`, simple boxes now). The loose junk (oil drum, jerry can, wooden crate, engine block) has stand-in models built from shapes in `game/JunkModels.jsx`; real GLBs can replace them one at a time (same size, bottom at y = 0).
- More cars for the classifieds need more car models first (only the '84 pickup is buyable today).

## Done (recent, for context)
### Remaining stations delivered
Eight GLBs are ready in `viewer/bug_viewer/public/models`. Dimensions are provisional, in metres, width ? height ? depth. Origins are bottom-centred with +z front. Blade, die, lever, controls, wheels and tarp are separate meshes. Their mesh geometry uses asset-local coordinates, so animation needs a pivot at the spindle or hinge. Claude can wire them into stations and broken equipment.

| File | Dimensions | Meshes |
|---|---|---|
| SHOP_GrinderStation.glb | 0.910 ? 1.050 ? 0.576 | Frame, Feet, Stretchers, TopPlanks, ClampingPlate, Motor, CuttingDisc, ToolGrip |
| SHOP_OldCompressor.glb | 0.800 ? 0.721 ? 0.479 | Tank, Feet, MotorPlate, DeadMotor, PumpFins, Flywheel, DisconnectedHose, DeadGauge |
| SHOP_OldGrinder.glb | 0.457 ? 0.274 ? 0.286 | Base, Motor, Spindle, WornWheel, BrokenGuard, LooseToolRest |
| SHOP_OldWelderTarped.glb | 0.656 ? 0.679 ? 0.633 | TransformerCase, Wheels, DeadPanel, MissingDial, FrayedLead, Tarp |
| SHOP_TableSawStation.glb | 1.100 ? 1.097 ? 0.830 | Frame, Feet, Stretchers, SawBody, Table, Blade, Teeth, RivingKnife, Fence, FenceRails, HeightWheel, Switch |
| SHOP_TubeBenderStation.glb | 0.955 ? 0.982 ? 0.630 | Base, Pedestal, DiePlate, BendingDie, DieGroove, Follower, Lever, HandleGrip |
| SHOP_WelderCart.glb | 0.510 ? 0.985 ? 0.666 | Frame, Feet, Stretchers, LowerTray, MachineTray, Wheels, WelderCase, VentSlots, ControlKnobs, PushHandle, TorchLead, Torch |
| SHOP_WeldingTable.glb | 1.280 ? 0.920 ? 0.840 | Frame, Feet, Stretchers, TableSlats, LowerShelf, GroundLead |


- **Small GLBs and asset inventory.** See [GLB inventory](./GLB_INVENTORY.md) for all 99 game files, source and handoff copies, dimensions, named meshes and current wiring. The [contact sheet](./SMALL_MODEL_PREVIEW.png) shows all 64 new assets. Loose salvage, bundles, tools, supplies, removable engine pieces, upgrade kits, searchable containers and the yard cleanup piles now use the models through their existing game render paths. The scrap-tire pile has a readable sign and a counted stack. The rack tire renderer and fitted car assemblies have separate art paths.
- **Phase 3 furniture art, first batch.** Five static GLBs are ready in `viewer/bug_viewer/public/models`. Claude can wire the sawhorse pair and new workbench into their blueprints and the three racks into storage. Each file uses a bottom-centred origin, metres and +z front. These are proposed furniture sizes. Allow access from the front of the cantilever racks. The two sawhorses together form one station. Browser checked as standalone assets. Placement and gameplay integration remain open.

  | File | Width × height × depth (m) | Bytes | Separate meshes (all fixed) |
  |---|---|---:|---|
  | SHOP_Sawhorses.glb | 1.180 × 0.810 × 1.439 | 12,364 | Both `Front` and `Rear` prefixes on `Beam`, `Legs`, `Ties`, `Braces`, `Hardware` |
  | SHOP_Workbench.glb | 1.650 × 0.913 × 0.708 | 13,616 | Top1–Top5, Legs, ShelfCleats, Apron, Hardware, Shelf1–Shelf4 |
  | SHOP_LumberRack.glb | 1.750 × 1.700 × 0.600 | 7,972 | Posts, Feet, Arms, Knees, Rails |
  | SHOP_SteelRack.glb | 1.700 × 1.400 × 0.600 | 6,884 | Uprights, Feet, Arms, EndStops, Rails, BackBrace |
  | SHOP_BatteryRack.glb | 1.122 × 1.030 × 0.468 | 8,120 | Frame, Trays, Lips, LabelPlates |

- **Paved crossing gap fix (Nov 23, ChatGPT):** Chris's Mex 5 screenshot showed asphalt branches cut back from their through roads. `County.jsx` had junction fill meshes disabled, but the highway ribbon and shoulder builders still removed lower-priority paved triangles at every crossing. Those cuts are now removed; continuous paved ribbons overlap at joins, while dirt still yields to pavement. The road tests and production build pass. The browser capture returned the editor rather than the game, so this specific junction still needs an in-game visual check.
- **Map route discovery (Nov 23, ChatGPT):** The full-screen map has a visible Routes & Races panel. Separate Desert trails and Race courses toggles show the 24 baked trails and seven race courses; numbered trail badges match the list. Choosing a trail sets a waypoint to its nearer entrance and centers the map there; choosing a race sets a waypoint to its start. The selection remains highlighted on the map. The source for the displayed trail list is the final joined road geometry from `trailRoutes()` in `county.js`. This is map/navigation discovery, not a race-entry or pit system.
- **Western Imperial trail-network pass (Nov 23, ChatGPT):** Read the two-page BLM routes PDF as a terrain/network reference and Chris's fourteen race-map images as course-structure references; notes are in `docs/ROUTE_AND_RACE_REFERENCE.md`. `trailRoutes.js` adds short terrain-routed connectors around the western Imperial play area, and `trails.json` was rebaked to 24 dirt runs (~100 km). `tools/build_trails.mjs` now rejects any baked centerline that crosses mapped water or leaves an end more than 90 m from a paved segment. The connectors use the baked-road name expected by `highways.js` so both ends snap to the final paved mesh. **Open:** drive all 24 routes in game and inspect joins, grade, road mesh and useful alternate paths before calling item 8 complete.
- Real-map graded dirt road centers return hardpack and dry lake flats return clay. Both use the physics catalog grip and rolling resistance.
- Table-top jumps, long-travel suspension (soft spring, firm damping, light anti-roll), handling profiles with a saved drift baseline, tire pressure, diff types, wear and service, Admin redesign and teleport, flat-white fiberglass, fiberglass front clip, chunkier coilovers, terrain streaming fix after teleports.

## Garage expansion art (Nov 22, nothing built yet)
Claude will build basic box buildings for garage levels 1-3, office levels 1-3 and a living quarters. When they exist, polish the look: steel-clad shop with roll-up doors (level 1), polished epoxy floor and light rows (level 2), open race warehouse with wall car racks (level 3), two-story office block with balcony. Plan: docs/EXPANSION_PLAN.md.

### Garage expansion: rules now set (Claude, Nov 22)
The extension behind Walt's garage (worlds/GarageExtension.jsx, layout data in worlds/garageLevels.js) now follows fixed rules, listed in docs/EXPANSION_PLAN.md "Expansion rules". When you polish the art, keep the layout as it is: door positions, bay spots, bench wall, aisle and racks come from garageLevels.js and are checked by tests. Look direction: new clean steel (not Walt's rust), white liner inside, steel beams, LED high-bays, flake epoxy at levels 2-3. Screenshots: viewer/bug_viewer/screenshots/garage_L*_*.png and garage_plan_0_3.png.

## Garage grounds (Nov 22, Claude)
`worlds/GarageGrounds.jsx` draws the ground round the garage as basic boxes: the slab edge eases 0.12 m down to the yard over 0.9 m (no step), concrete ramps out of each roll-up door, and a gravel drive (front yard, east side between the shop and the camper, then behind the back doors; at level 3 out of the east and west doors). Please polish freely (better blend into the terrain, tyre tracks, edging); keep the drive reaching every door. The extension's slab is now a walkable floor via `dynFloors` in `game/home.js` (county.js FLOORS still lists only Walt's slab).

## Office level 1 (Nov 22, Claude)
Stage `office1` ("Customer office", needs the annex): `worlds/office.js` WING (x -17.2..-13.2, z -6..6) replaces the annex; `GarageWing.jsx` OfficeWing draws it with basic boxes (walls, customer door in the front wall with header and sign, service counter, waiting benches, back room desk and files). Doorway to the old office is openings OW3+OW4 (4 m). Collision = `wingWallCircles` (walls, door gap, counter). Floor is a walkable dyn floor in `home.js`. Polish: real windows, door, counter, seating, signage, lighting. Levels 2-3 (parts counter, upstairs team room, balcony) follow the plan in EXPANSION_PLAN.md.

## Office level 2 (Nov 22, Claude)
Stage `office2` ("Parts counter", needs office1): `worlds/office.js` PARTS_ROOM (shelving along both back-room walls, supplier desk beside the counter); `OfficeWing` in GarageWing.jsx swaps the back room's desk and files for shelves with part boxes, adds a screen over the counter. Collision via `wingWallCircles(2)`. Order speed is unchanged (supplier account still sets it). Polish: real shelving, counter window, supplier desk props, signs.

## Office level 3 (team room) - Nov 22
Stage `office3` ($14,000, proposal). Code: worlds/office.js (WING_UP, wingLevel, deskOf), worlds/GarageWing.jsx (TeamFloor), game/Walker.jsx (stair and floor walking), game/home.js (circle top/bottom).
- The wing grows to 6.6 m tall with a second floor at 3.12 m (same height as the old office loft). The stair is 16 boxes up the west wall; the west shelving is not drawn at level 3.
- Collision circles may now be `[x, z, r, top, bottom]`: `top` = walkers above it pass over, `bottom` = walkers below it pass under (used for the upstairs table).
- Basic box art only: please polish the stair, rails, team table, chairs, the race planning board (blank on purpose: do not invent team names or routes), windows, a real door model.
- Left for later: the balcony over Walt's shop floor, any link from the upstairs room to the old office loft, an upstairs use for the team room (nothing happens there yet).


## Visual work on props and junk (Claude, Nov 22)
ChatGPT may restyle looks now. Rules so we do not collide:
- Safe: the shapes and colors inside each `case '<prop>'` model in `worlds/Home.jsx` (toolChest, partsBin, partsWasher, batteryCharger, the rest), the `Junk` pile models, and your own world files.
- Keep the ids, sizes and positions the same: `partsBin`, `toolChest`, `yardRack` hold items; props have a solid circle from their `r` in `BUILD_ITEMS` (game/home.js). A bigger model than its `r` will look like it clips.
- `ShrinkingPile` in Home.jsx scales a junk pile from 1 down to 0.35 as loads are hauled; keep a pile as one group so that scaling still works.
- Not yours: Walker.jsx, main.jsx, game/home.js, items.js, bins.js, benches.js and any `*Rules.js`. Ask in this file instead.
- Home.jsx is shared: make small separate commits and tell Chris when you commit; Claude pulls before touching it and is staying out of it meanwhile.

## Tires on the garage racks look wrong (Chris, Nov 22) - for ChatGPT
Chris looked at the tires on the blue tire shelves (the Bug's four wheels and the shop's worn tires, `pose: 'upright'` on the `shelfTires` surfaces, see `game/teardown.js` TIRE_SHELF / SHOP_TIRE_SHELF and `placement/Preview.jsx`) and said they need fixing, but did not say what. From his screenshots (evening, power off): they read as flat black, they sit in a tight row that looks like stacked discs, and the end ones sit at the very edge of the shelf. Please look at the tire model (`TireModel`), its material and lighting, the spacing, and the sidewall and hub detail, so a rack of tires reads as a rack of tires. Keep the item ids, positions and `pose: 'upright'` the same (Claude owns Items.jsx, teardown.js and the placement rules).

## Changes that touch your files (Claude, Nov 22)
- Junk piles are now picked up with one press of E and the whole pile clears at once (no hold-to-haul in loads). `ShrinkingPile` in Home.jsx never shrinks a pile any more, so a plain model per pile is fine.
- HUD: a minimap (`game/Minimap.jsx`, bottom left) draws roads from `worlds/county.js` (`ROADS`, `highways()`) and found places from `SITES`. New roads or sites you add show up on it by themselves. Tab now opens the phone on its Inventory app.

## Dirt roads are now baked trails (Claude, Nov 22)
- The brown dirt lines were procedural loops beside the highways (`regionalRoads.js` wash/shelf trails, `planHighwayFeatures` loops). Those are no longer added to the world. `regionalDirtRoads` still exists but is unused.
- Dirt roads now come from `viewer/bug_viewer/public/terrain/trails.json`, baked by `node tools/build_trails.mjs [debug.png]` using `src/worlds/trailRoutes.js`. Trails are least-cost routes over the real elevation data between two highway points: they favour washes, avoid ridges and steep faces and water, and ride a highway where that is the easy way. Only the off-pavement runs are kept, so each one starts and ends on a road.
- Race dirt legs (`RACE.dirtRoads`) are unchanged. Re-run the tool if highways.json, the keep-out list (`tools/keep.json`) or the terrain changes. To get more or fewer trails change `want` in `planTrails`.
- Trails are named 'Dirt road' on purpose: highways.js snaps their ends onto the nearest paved road.

## What Claude did this stretch (Nov 22), so you are not surprised
- **HUD:** driving HUD is Forza-style (thin rev arc, big italic speed, gear ring, fuel) in `game/driveHud.js`, plus a condition readout under it (`game/condition.js`: engine temp, engine health, tires, suspension, alignment; the Bug is air-cooled so there is no coolant or oil system, none was faked). The hands/pack panel is gone from the screen; Tab opens the phone on an Inventory app. On-screen key hints only show in build mode.
- **Minimap and navigation:** `game/Minimap.jsx` (GTA-style wide rounded map, darkens at night, N badge, shows state or country via `game/region.js`). Click the full map to set a waypoint (`game/navigation.js`); `game/routing.js` finds a road-following route (A* over `highways()` and `ROADS`), drawn pink on the minimap with miles left. The waypoint is saved in `game.home.waypoint`.
- **Full-screen map:** `game/MapPanel.jsx` + `WestCoastMap.jsx` take the whole screen (see open item 11).
- **Dropping items:** a ground marker shows where a held item will land (`items.js` `dropPoint`, `Items.jsx`). Junk is a single E press.
- **Dirt roads:** replaced by baked trails (section above).
- **Breaker box:** moved from behind the shop shelving to the office wall under the stairs (`BREAKER` in `worlds/office.js`; used by `Sites.jsx` and `siteData.js`). It was unreachable before. Do not move the shelving back in front of it.
- **Not verified by eye:** minimap layout, the full map, the new trails and the breaker spot were built and tested (562 passing, build OK) but Chris had not yet played them when this was written. Expect small fixes.

## Gas stations, rest stops and street lights (Claude, Nov 22)
- `worlds/roadside.js` now places about 23 gas stations and 31 rest stops over the ~500 km of real highway (gas: at junctions and about every 11 km on open road; rest stops every ~5 km on major and secondary roads). Deterministic.
- `worlds/stationLayout.js` draws each one: pure data of boxes, plus the spots you press E at. Every gas station is different (`variantOf`: brand, pump islands, store size, service bays, sign side, wash side) but they share one theme. Brands are knock-offs in `worlds/brands.js` (six now, none real). **Art help wanted:** these are still plain boxes. Real models for the canopy, pumps, store front, bay door, car-wash arch and pole sign, in the same layout frame (x across, y up, z toward the road), would be a big step up. Keep `spots` where they are or update `stationLayout.js` with them.
- Services (Claude, `game/Walker.jsx`, `game/store.js`, `game/stationRules.js`): pump fills the tank, the shop counter opens a store panel titled with the brand, the hose spot washes the car ($120), the bay does a quick fix of every worn part (bench price plus 25%). Rest stops have the hose and the fix, no pump or shop. Stations show as G and R on the minimap and the full map.
- `worlds/streetLights.js` puts poles around stations, junction stops and the bigger towns only (open road stays dark). The lamp heads glow at night through one shared material. No real light sources yet: a soft ground glow or light pool under each lit zone would help.
- Not checked by eye. The shop is a counter you press E at; there is no walk-in interior yet.

## Barns, junkyards and off-road stores (Claude, Nov 22) - for ChatGPT
- 38 or so shops are spread over the real map by `worlds/shopSites.js`: barns (on dirt trails and back roads, about every 6 km), junkyards (about every 9 km), off-road stores (about every 13 km). Each is far from the next of its kind and off the gas stations, so the only way to find them is to drive. Names are made up (two parts, e.g. "Dead Mule Salvage").
- `game/shopStock.js` gives every shop its own fixed shelf: off-road stores sell NEW parts and lean one way (suspension, engine, body, lights, rack and gear); junkyards sell USED parts at about half price, old wheels and rims, junk, and sometimes El Cajon parts; barns sell supplies and tools cheap plus a "barn find" or two; gas-station marts now sell a few of Dusty's items at higher prices. What you buy leaves that shelf for good (`game.home.shopSold`). There is no restock yet.
- You stand at the shop spot and press E; `RoadShopPanel` in `game/ui.jsx` shows the shelf and what you can sell there (new buyers in `game/market.js`: barn, junkyard, offroad, mart).
- The buildings are plain boxes (`worlds/shopLayout.js`, same parts format as `stationLayout.js`). Please make real models: a gambrel barn with silo, a fenced junkyard with stacked wrecks and a crane, an off-road shop with a lifted truck on display. Keep `spots.shop` (where you press E) and `spots.sign` (the name board) or move them with the model.
- Map and minimap show them as B (barn), J (junkyard), O (off-road). Not checked by eye.

## More real places and where the stops sit (Claude, Nov 22)
- `game/realPlaces.js` now has 26 more real towns on the desert racing and Baja 1000 routes (Ocotillo Wells, Plaster City, Borrego Springs, Julian, Campo, Tecate, Rosarito, Valle de Guadalupe, Ojos Negros, Jacumba, Ocotillo, Glamis, San Luis Rio Colorado, Palm Springs, Puertecitos, Gonzaga Bay, Bahia de los Angeles, Catavina, El Rosario, Punta Prieta, Vizcaino, San Ignacio, Ciudad Constitucion, Los Barriles, Santiago, San Jose del Cabo). They show on the map, the compass line and the teleport list, and the main ones get a town sign. Brawley, Holtville and Niland were left out on purpose: they land on the county's own sites.
- Las Vegas and Reno are off the map (north of the data box), so Vegas to Reno has no start or finish yet. That needs a bigger map from you.
- A place with `stop` set gets a gas station on the nearest main road ('gas'), or a gas station plus a rest stop ('both'), or only a rest stop ('rest'). Open-road rest stops were cut to about one every 8.5 km so they do not take over; gas stations near a town replace the open-road ones there. If you move roads, the stops follow (worlds/roadside.js `places`).

## Race-mile markers (Claude, Nov 22)
- `worlds/RaceMarkers.jsx` now also draws a `MileMarkers` board at every 1609 m along each race route (the whole line, paved and dirt): the course name and "MILE 12 · 31 LEFT", on the shoulder, facing a driver going the race direction. Wood posts for MDR, steel for SCORE, same as the start signs. Built only within 700 m of the camera. Placement math is `mileMarkers` in `worlds/raceCourses.js` (tested). Not checked by eye; the board is the same stock sign texture, so any look pass you do on the start and finish signs should carry over.

## Paintable bumpers and roof (Claude, Nov 22)
The hands-on finish tools (grinder, spray cans, buffer, hose; `src/finishJobs.js`) work on body pieces whose material is body paint (`B_Body_*` in the car GLB). The front and rear **bumpers** (`B_FrontBumper`, `B_BackBumper`) are chrome trim, so a finish would not show on them, and the **roof** is not a separate piece (it is part of the shell). If you rework the Bug body model: please give the roof its own named mesh (e.g. `B_Body_Roof`) and, if bumpers should be paintable, a painted-metal material on them. Tell Claude the final names and it adds the piece ids to `src/catalog/bodies.json` and `isBodyPanelSlot`.

## Silt and soft sand (Claude, Nov 22)
Two new ground types in `src/worlds/kit.js` SURFACES: `silt` (pale powder, `#cbbb9f`) and `softSand` (`#e2cb93`). A car that crawls or spins its wheels on them bogs down (`src/bogDown.js`); the player digs out with a shovel or traction boards. Claude places them off the roads with `src/worlds/softGround.js` (silt patches on open flats and round dry lakebeds, soft sand in deep washes and dune hearts; never within 300 m of Walt's). Things you could do on your side if you want: (1) a few **silt sections on trails** (`trails.json` / `trailRoutes.js` are yours): paint the trail cells with the `silt` surface id for a stretch of 40 to 120 m; real Baja race courses have them. (2) A powdery ground texture for silt in the terrain material (`src/worlds/terrainMaterial.js` maps `silt` and `softSand` to the sand layer for now). (3) Small models for a **shovel** and **traction boards** (orange plastic, about 1.1 x 0.3 m, a pair) if you make tool art; they show as plain items for now.

## Garage polish pass (Nov 26)

## Road-cut protection (Nov 26)

`offroadFeatures.js` now indexes complete feature footprints plus a 20 m feather for the shallow dirt cut. Whoop troughs and flat bridge decks stay protected even where their added height is zero. Creek banks, fords, hills, jumps and berms also exclude the cut. `highways.js` compares tangents across a bend and feathers sharp turns / mapped water along the route; it also fades out the cut on grades from 4% to 8%. `county.js` supplies the field mask. The 0.2 m flat-straight cut and paved priority remain. Three additional tests cover whole feature regions, continuous 20 m transitions, bridge decks, turns, grades and mapped water. Full suite: 647 passing; production build passes (existing chunk warnings).

The garage and road-cut changes have browser art review / pure height checks; full-game driving remains a separate validation below.

## Garage polish details

The scrap pile already has a canvas-textured readable SCRAP TIRES sign and the worn-tire GLB; preserved. `worlds/Sites.jsx` now mounts new `SideBayDetails.jsx`: head flashing under the main eave, exposed roof-edge fascias, matching roller-door seams and recessed guide tracks, a powered work-light fixture, and subtle engine drips / wheel scuffs. Existing floor, opening and collision sizes are unchanged. [Standalone browser preview](./GARAGE_POLISH_PREVIEW.png) shows the detail component on a simplified bay shell, not an in-game screenshot.

New `worlds/RackTire.jsx` and `rackTireGeometry.js` provide rounded rubber shoulders, three rows of tread blocks and ventilated steel dishes in three draws per wheel. Same bottom-centred `dia`, `width`, `upright`, `cast`, `ud`, `color` interface as `placement/Preview.jsx` TireModel. Geometry remains inside the original footprint. Claude wiring: delegate TireModel to RackTire in Preview.jsx; cargo and placed upright tires then share the art. Items.jsx has its separate tire path; compare that during Claude's walkthrough before deciding whether to share the component. No spacing, item IDs or placement rules changed. Rack integration and evening / power-off readability need an in-game check.

Preview harness: `tools/garage-polish-review.jsx` (bundle with esbuild into dist, serve the game root).

## Customer people and workshop effects delivered

Chris assigned the 64-model in-game walkthrough to Claude. Customer and effects work adds new files only, apart from this handoff entry.

### Customer models

Three unnamed variants share a 13-bone rig and four looping one-second clips. Units are metres, feet at y=0, front +z, standing height approximately 1.73 m. Each mesh has skin weights. Each character has shirt, trousers, shoes, arms, hands, face, hair, nose and eyes. The skeleton uses Hips, Spine, Head, ThighL/R, ShinL/R, FootL/R, UpperArmL/R and ForearmL/R. Motion is in place. The sit clip puts the pelvis at y=0.495, for a roughly 0.45 m chair seat. Chair placement needs checking in game.

| GLB in public/models | Bytes | Clips |
|---|---:|---|
| PERSON_Customer1.glb | 104620 | idle, walk, talk, sit |
| PERSON_Customer2.glb | 104620 | idle, walk, talk, sit |
| PERSON_Customer3.glb | 104616 | idle, walk, talk, sit |

[Character preview](./CUSTOMER_MODEL_PREVIEW.png). All twelve variant/clip combinations rendered in a standalone browser preview. These are basic low-poly characters with small skin and clothing palette differences. Their animations use rigid weights at the limb segments.

Claude wiring
- Mount `worlds/CustomerPerson.jsx` inside Suspense. Props are `variant={1..3}`, `action="idle|walk|talk|sit"`, plus ordinary group position/rotation. Each instance clones the skeleton and owns its mixer. The component blends clips.
- Customer arrival/waiting logic supplies positions and action changes. Move the group along the customer path during walk. No customer behavior or collision rules were added.
- Generator is `tools/build_customers.mjs`, run from the game directory with Node or from repo root using the full path.

### Shop sounds, sparks and build puff

New `game/shopAudio.js` supplies wrench clicks, grinder whine, welder crackle, saw motor and tube-bender creak using Web Audio synthesis. It starts after a pointer or keyboard gesture. It reads `audio.js isMuted()`, so K and programmatic mute share the existing state. Default volume is 0.5. Voices fade when work stops, gameplay pauses or the component unmounts. No additional K handler is registered. These are procedural sounds and still need listening and level tuning in game.

New `game/ShopWorkEffects.jsx` mounts once inside Canvas. It reads `game.holdBar`. Existing blueprint stage labels and steel/drum cutting labels map to sound profiles. An optional `holdBar.shopSound` string or component `kind` prop explicitly chooses wrench, grinder, welder, saw or bender for future stations. Grinder and welder work emit sparks. A bounded 48-point buffer is reused.

Claude wiring
- Mount `<ShopWorkEffects workPosition={[worldX, worldY, worldZ]} completion={stageCounter} />` once in the game scene. Pass the actual tool contact point in world space. An omitted workPosition suppresses particles.
- Increment completion only after a build stage succeeds. Disappearing hold bars and mouse releases deliberately produce no completion event. The component cannot distinguish cancellation from success through the current holdBar alone.
- Keep workPosition at the completed stage for the 0.65-second puff. Clear or update it when moving to another job. Supply `volume` if a shared sound-volume control is introduced.
- Do not set kind permanently across unrelated jobs. Use holdBar.shopSound for an explicit per-job tag.
- No Items.jsx, BuildModel.jsx, main.jsx, audio.js or gameplay rules were changed.

Validation completed with GLB rig/clip inspection, standalone character rendering and independent bundling of both new React components. In-game customer placement, audio audition and effects placement remain Claude wiring checks.

## Nov 26: Dusty's, shopping by hand (Claude)

- Buying is now by hand: take a real item off its shelf (E or left click), then press E at the counter to pay. Right click puts it back; walking out unpaid puts it back too.
- Files: `game/dustyRules.js` (pure, tested), `game/dustyShop.js`, `worlds/dustyGoods.js` (shelf spot per product), `worlds/DustyGoods.jsx` (models and price cards).
- The island shelf is now 1.18 m high (was 1.5) so you look down on the goods.
- Art wanted: pump, hose, bulb, plug kit and fan belt read poorly on a shelf; retail-pack versions would help. The coloured boxes and cans on the other boards are filler.

## Nov 26: garage business (planned, nothing built)
See `docs/GARAGE_BUSINESS_PLAN.md`. No art is needed yet. Later pieces will likely need: worker outfits and animations (walk, work at a car, crouch, eat lunch) alongside `PERSON_Customer1-3.glb`, and a few more customer vehicles. Wait for sizes and file names before making them.

## Nov 26: customer vehicles (scratch stand-ins built, real models wanted later)
- Customers now arrive in a pickup, sedan, van, dirt bike or street motorcycle. All five are simple shape stand-ins (`viewer/bug_viewer/src/worlds/CustomerRides.jsx`).
- Nov 26 update: the dirt bike and a second (old, blue) pickup now use real models from Chris's asset drop. Still wanted later: real GLB models of a 4-door sedan (~4.7 m), a work van (~4.9 m) and a street motorcycle (~2.2 m), +z forward, ground at y=0, plain paint the game can recolour. Wait for filenames and sizes from Claude before making them.
- Nov 26 update: Claude added crop fields, grass and windbreak tree rows around the garage valley. Still wanted later: low-poly GLB trees (salt cedar/tamarisk, eucalyptus, fan palm), under about 1,500 triangles each, y up, trunk base at y=0. Wait for filenames from Claude before making them.

## Nov 29: controller haptics, Step 1 audit (Claude; no code written yet)
For the Forge's "Controller Haptics Handoff". Read-only audit; building waits for Chris's go.

**Gamepad input today**
- `viewer/bug_viewer/src/game/gamepad.js` `startGamepad()` (started from main.jsx): a requestAnimationFrame loop polls `navigator.getGamepads()`, turns buttons into key events, sticks/triggers into `pad.steer` / `pad.throttle` (RT throttle, LT brake). This is what DriveWorld uses.
- `src/vehicle/input.js` `createInput().read()` also reads the pad, for the separate test sim under `src/vehicle/` (ProDebug), not the game car.

**Rumble that already exists**
- `game/gamepad.js` `terrainPulse(surface, speed, contacts, impact, compression)`: `dual-rumble`, 105 ms effects at most every 90 ms. Weak motor = a per-surface roughness table x speed; strong = landing speed / 12 + roughness x suspension compression. Called from `DriveWorld.jsx` (landings block, ~line 344) inside every physics substep, self-throttled. No trigger rumble, no on/off, no strength setting, no debug readout. Partly table-driven (roughness by surface name), not from suspension motion.

**Physics values (car = one rigid body, `src/rigid.js` `stepBody` -> `b.wheels[]`, copied to the drive state by `readBody`)**
| Value | Status | Where |
|---|---|---|
| Suspension compression per wheel | exists | `wheels[i].travel`, `rb.travel[]` |
| Suspension velocity per wheel | partial | computed inside stepBody (`xdot`) but not exposed; derivable read-only from travel change per step |
| Contact (grounded/airborne) per wheel | exists | `wheels[i].touching`; `rb.contacts`; `st.air` |
| Normal load per wheel | exists | `wheels[i].load` |
| Slip ratio per wheel | partial | wheel surface speed `u` and ground speed `vl` exist (ratio derivable); `state` '' / 'spin' / 'lock'; `looseness(w)` in wheelSpin.js |
| Slip angle per wheel | exists | `wheels[i].sa` (tan of slip angle); `rb.slip` = worst rear |
| Surface per wheel | exists | `wheels[i].ground` (tire ground lookup); car-centre surface key in DriveWorld |
| Bump stop / bottom-out | exists (event) | DriveWorld: travel > 96% of stroke -> `st.bottomT`, clunk sound, wear |
| Landing impact | exists | DriveWorld `imp` = vertical speed at touchdown (m/s, not an impulse), `st.impact` |
| Engine RPM | exists | `st.rpm` (from `b.eng`) |
| Wheel lock (braking) | exists | `wheels[i].state === 'lock'` |
| Chassis acceleration | missing as a value | derivable read-only from `rb.vel` change per step |

**Timing**: fixed physics step `STEP = 1/120 s` (`suspension.js`), up to 5 substeps per frame, run inside DriveWorld's `useFrame` (`simGuarded`), rendering after them in the same frame. The pad poll is its own requestAnimationFrame loop (~60 Hz).

**Proposed build (after Chris's OK)**: new `src/game/controllerFeedback.js` (the repo is JS with no `src/simulation/` folder). Signals collected after each substep from the values above (read only), sent from the pad loop at <= 60 Hz with 80 ms effects. Strong = impact (suspension-velocity spikes, bottom-outs, landings); weak = roughness from per-wheel suspension velocity of grounded wheels x surface, plus a small RPM layer; left trigger = brake lock; right trigger = rear wheelspin; trigger rumble folds into the grips when unsupported. Settings (on/off, strength, trigger strength) in the phone's Settings; live values in the perf overlay.

**Needs Chris's OK**: the existing `terrainPulse` would be retired (two writers would fight over one motor). It is the only change to existing code; nothing in physics is touched.

---

# Archived Dec 5, 2026 (evening): the live page was cut to a play-by-play
These were the live page's sections up to Dec 5 evening, word for word. Done since: the detour (b0e31a3), Part 1 picking (1215fd6), Part 2 committed (be39541), build mode removed (289d692, Part 3 cancelled), start arch and gantry delivered.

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
