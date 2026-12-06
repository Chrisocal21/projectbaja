# CHATGPT HANDOFF (the live page: short on purpose)

Chris pastes this page into ChatGPT. Claude keeps it current (standing rule, Nov 22). Older pages: [CHATGPT_HANDOFF_ARCHIVE.md](./CHATGPT_HANDOFF_ARCHIVE.md)
(don't open it unless Chris points you there). Last updated: Dec 5, 2026, evening.

## READ THIS FIRST: you are on a smaller plan now
Chris moved you to a cheaper model to save usage: the last sessions burned through it. Work like this:
- **Do the steps below in order, one step per session. STOP where a step says STOP** and wait for Chris.
- **Open only what a step names.** Don't read docs, the archive, or whole big files. `main.jsx`, `Walker.jsx`, `Home.jsx`,
  `County.jsx`, `home.js` are thousands of lines: find your lines with `git grep -n "<word>"` and open only those lines.
- **Don't explore, don't refactor, don't tidy** anything a step doesn't ask for. No new packages.
- **Run the game only when a step says so.** Run `npm test` once at the end of a step, not after every edit.
- **Report in 5 lines or fewer:** what you did, test count, build OK or not, files committed, screenshot path.
- If something is unclear or a step goes wrong twice, **stop and ask Chris one short question** instead of trying things.

## PLAY BY PLAY

### Step 0: start (every session, 1 minute)
1. In the repo: `git pull`, then `git status --short`.
2. Five files may show as changed with **line endings only**: `viewer/bug_viewer/src/game/BuildMenu.jsx`, `game/furnish.js`,
   `game/furnish.test.js`, `hud.css`, `worlds/structures.js`. Check: `git diff --stat -- viewer/bug_viewer/src/game/BuildMenu.jsx
   viewer/bug_viewer/src/game/furnish.js viewer/bug_viewer/src/game/furnish.test.js viewer/bug_viewer/src/hud.css
   viewer/bug_viewer/src/worlds/structures.js` prints **nothing**. If so, put them back: `git checkout --` the same five paths.
   If it prints changes, leave them and tell Chris.
3. Anything else changed that you didn't touch is Claude's: leave it. Leave `git stash` alone too.
4. Go to the first step that isn't marked DONE.

### Step 1: ask Chris about Part 2 (DONE)
Part 2 (click and place parts on a vehicle) is committed (`be39541`). Ask Chris exactly this, then wait:
> "Does putting parts on the Bug work in play now (wheels, a door, the hood, the engine)? If not, which part, and what happened?"
- He says it works: mark Step 1 and Step 2 DONE on this page (one line each), commit this page, go to Step 3.
- He names a problem: Step 2.

### Step 2: fix only the Part 2 problem Chris named (DONE)
Chris gave the go-ahead to proceed without naming a placement issue.
- Your files for it: `game/aimedFit.js`, `game/fitVisual.js`, `game/socketRay.js`, `game/carSnap.js`, and the fit lines in
  `game/Walker.jsx`, `main.jsx`, `BuildModel.jsx` (find them with `git grep -n "aimedFit\|fitVisual\|socketRay\|SnapIn\|SnapPair"`).
- What fits where is **not** yours to change: `rules/restore.js` and `planFit` in `game/workshop.js` decide. Physics files are Claude's.
- If the bug is in logic, add a node test for it next to `game/socketRay.test.js` (and add the new file to the `test` list in
  `viewer/bug_viewer/package.json`).
- In `viewer/bug_viewer`: `npm test` (837 pass now, plus yours), then `npm run build`.
- Run the game once (`npm run dev`, open `/?dev`, "Show developer tools", "Baja County (free drive)") and take one screenshot of the
  fixed thing. Commit your files by name (see Git below), push. Report. **STOP.**

### Step 3: model the hay bale and the guardrail section (DONE)
For the hill climbs and rally stages: hundreds of copies, so **very cheap**.
- **Hay bale:** footprint 1.4 m x 0.95 m, about 0.8 m tall (PROPOSAL). Target 100 triangles or fewer. File `PG_HayBale.glb`.
- **Guardrail section:** 2 m long: one post and the steel W-beam, **post and beam as separate meshes** (`Post`, `Beam`). Target
  150 triangles or fewer. File `PG_Guardrail_2m.glb`.
- Same rules as your earlier models: metres, bottom-centre origin, front +Z, low-poly, no brands or logos, one material per part.
- Make the export script by copying the pattern of `assets/pipeline/build_pg_popup.py` (don't read the other build scripts).
  Name it `assets/pipeline/build_pg_trackside.py`; keep steps 3 and 4 in this one script.
- Save the GLBs in `viewer/bug_viewer/public/models`. No game code: Claude places them.
- Add a "ready for placement" line for each under **Delivered** at the bottom of this page (file, size in m, triangles, mesh names).
- Commit the script, the GLBs and this page by name, push. Report. **STOP.**

### Step 4: model the tire wall stack, the K-rail and the catch fence section (DONE)
Same rules and script as Step 3, also many copies, **very cheap**:
- **Tire wall stack:** 1 m footprint, a stack of old tires, 250 triangles or fewer. `PG_TireStack.glb`.
- **K-rail (concrete barrier):** 3 m long, 60 triangles or fewer. `PG_KRail_3m.glb`.
- **Catch fence section:** 4 m long: posts and a mesh panel (the panel as a flat see-through mesh with its own material, `FencePanel`;
  posts `Posts`). 200 triangles or fewer. `PG_CatchFence_4m.glb`.
- Delivered lines on this page, commit by name, push. Report. **STOP.**

### Step 5: model the RV, the camper trailer and the van (DONE)
For the camping field. Footprints: RV 2.6 m x 9 m, camper trailer 2.6 m x 6 m, van about 2 m x 5.2 m (PROPOSAL). No real makes:
plain shapes. 1,500 triangles or fewer each, body paint as its own material (`BodyPaint`) so Claude can tint copies.
Files `PG_RV.glb`, `PG_CamperTrailer.glb`, `PG_Van.glb`; script `assets/pipeline/build_pg_campers.py` (same pattern).
Delivered lines, commit by name, push. Report. **STOP: wait for Chris** for anything after this.

### After Step 5: nothing queued (Dec 5)
All five steps are done. **Placing the models in the game is Claude's job, not yours** (the world files are Claude's, see below):
don't offer to take it over unless Chris asks you to. Wait for Chris to give you the next step.

## What changed while you were away (know it, don't redo it)
- **No build mode (Chris, Dec 5):** "I DONT WANT BUILD MODE IN THE GAME. JUST BUILDING OF THE VEHICLE NOT BUILDING HOMES. JUST EXPANSION
  WITHIN THE MENU". Claude finished the removal you started (committed with your edits, `289d692`). Gone: B, the build menu, the ghost,
  moving furniture (V), taking down (X). Shop equipment (tire machine, welder, bender, charger, washer, tool chest, shelves) is now
  bought in **Upgrades (U) > Equipment** and set up at fixed spots. **Part 3 is cancelled:** never bring build mode back.
- **Walt's place far off (Claude, done Dec 5):** past 200 m from the garage, Walt's meshes are drawn merged (`worlds/farStandIn.js`);
  the real ones stay in place on layer 31. You don't need to do anything for it, and `worlds/Home.jsx` is free again. If something at
  Walt's must stay live from far off (it animates by a shader, or another script reads it), set `userData.keepLive = true` on it.

## Rules (all steps)
- **No invented lore** (`docs/CANON.md` is locked); a made-up name is a PROPOSAL for Chris. No real brands, makes, teams or tracks.
- **Git:** work on `main`. `git add` your files **by name**; never `git add -A` or `git add .`. Never commit `node_modules`, `.env`
  or raw art from `assets/`. A new test file goes in the `test` list in `viewer/bug_viewer/package.json`.
- **Frame rate:** if you change game code, check the FPS in the garage before and after and say the two numbers.
- Every dirt road stays drivable; keep scenery off claimed land; don't touch water crossings. (Only matters if a step places things.)

## Claude's files: don't edit (ask Chris first)
- **Physics, all of it:** `rigid.js`, `suspension.js`, `drivetrain.js`, `vehiclePhysics.js`, `handling*.js`, `bogDown.js`, `wear.js`,
  `wheelGround.js`, `wheelSpin.js`, `DriveWorld.jsx`, `game/gamepad.js`, `vehicle/`.
- **Frame rate:** `worlds/sizeCull.js`, `worlds/skipHidden.js`, `game/carBake.js`, `game/shaderWarmup.js`, `game/obstacleGrid.js`,
  `worlds/ChunkedInstances.jsx`, the terrain streaming in `worlds/County.jsx`, `worlds/farStandIn.js` / `FarStandIn.jsx`, `worlds/groundBlocks.js` (far terrain tiles drawn in blocks), `worlds/kitMerge.js` (GLB parts that differ only in colour drawn as one).
- **The world:** the Proving Grounds and map pieces (`worlds/rallycross.js`, `mx.js`, `stomp.js`, `stadium.js`, `hillclimb.js`,
  `paddock.js`, `raceTiming.js`, `rallyStage.js`, `playSpots.js`, `game/raceHud.js`), the sky (`skyLook.js`, `DayNightSky.jsx`), model
  placement (`worlds/kit.js`, `GlbKit.jsx`), Walt's yard, birds, rail and train, roads and land (`highways.js`, `roadNetwork.js`,
  `landLayout.js`, `farm*`, `elCentro.js`, `roadLines.js`, `landClaims*`), and their parts of `County.jsx`, `county.js`, `siteData.js`.
- **If you ever touch game code, know these** (Claude's frame-rate work):
  - Never add or remove a light while the game runs, and never change a light's `castShadow` at run time (it rebuilds every shader:
    5-20 s freeze). Keep the light mounted; set its `intensity` to 0 when off.
  - In the county scene a **hidden** object's `.matrixWorld` is where it was when it was hidden. Ask first (`getWorldPosition`,
    `updateWorldMatrix(true, true)`) and raycast only visible meshes.
  - While you drive, your car's still parts are drawn merged (`carBake.js`); don't use layer 31.
  - The suspension is drawn as copies: change it only through `createSuspensionVisual` / `updateSuspensionVisual`.
  - Something you add vanishes when far away and shouldn't: set `userData.keepFar = true` on it.

## Not now (parked: don't start these)
People figures for the stands, valley and El Centro art, garage and shop polish, crafting benches, customer visits, sounds, controller
haptics, trail and dirt road reviews, map styling. Chris brings them back when he wants them.

## Delivered (your "ready for placement" lines go here)
- **All of the lines below are placed in the game (Claude, Dec 5).** Nothing for you to do. One note for next time: the catch fence's
  `FencePanel` came out solid (alpha OPAQUE); Claude makes it see-through in the game. A future see-through part: export it with
  alpha BLEND and an opacity below 1.
- Ready for placement: `PG_RV.glb`, 2.60 m wide × 9.00 m long × 3.42 m high, 834 triangles.
- Ready for placement: `PG_CamperTrailer.glb`, 2.60 m wide × 6.00 m long × 2.82 m high, 772 triangles.
- Ready for placement: `PG_Van.glb`, 2.00 m wide × 5.20 m long × 2.26 m high, 842 triangles.
- Camping vehicle meshes: `BodyPaint` (tintable), `CoachStripe`, `Hardware`, `Rubber`, `TailLights`, `WheelHubs`, and `WindowGlass`. The RV and van also have `Headlamps`.
- Ready for placement: `PG_TireStack.glb`, 1.00 m wide × 0.99 m deep × 0.75 m high, 240 triangles, mesh `Tires`.
- Ready for placement: `PG_KRail_3m.glb`, 3.00 m wide × 0.60 m deep × 0.81 m high, 28 triangles, mesh `Barrier`.
- Ready for placement: `PG_CatchFence_4m.glb`, 4.00 m wide × 0.10 m deep × 2.65 m high, 84 triangles, meshes `Posts` and `FencePanel`. The panel is double-sided.
- Ready for placement: `PG_HayBale.glb`, 1.40 m wide × 0.95 m deep × 0.80 m high, 92 triangles, meshes `Bale` and `Twine`.
- Ready for placement: `PG_Guardrail_2m.glb`, 2.00 m wide × 0.21 m deep × 0.86 m high, 64 triangles, meshes `Post` and `Beam`. Beam faces +Z.
- Start arches and five-light gantry (Nov 30): `PG_StartArch_116.glb`, `PG_StartArch_134.glb`, `PG_StartGantry_170.glb`. Claude to place.
