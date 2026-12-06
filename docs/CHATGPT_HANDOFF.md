# CHATGPT HANDOFF (the live page: short on purpose)

Chris pastes this page into ChatGPT. Claude keeps it current (standing rule, Nov 22). Older pages: [CHATGPT_HANDOFF_ARCHIVE.md](./CHATGPT_HANDOFF_ARCHIVE.md)
(don't open it unless Chris points you there). Last updated: Dec 5, 2026, night.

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

### The new start screen (Chris, Dec 5): Steps 6, 7 and 8
Chris wants the title screen to feel like a game's load-in screen, showing Walt's **fully upgraded** with the vehicles, and the
Proving Grounds presented as the game's **first DLC** ("DLC 1"). It is a look only: everything stays unlocked and on the map.
Everything you need is in `docs/keyart/`:
- `mock_title_layout.jpg`: the title screen to build (Chris picked this layout). `title_mock.html`: the same mockup as a web page:
  **copy its sizes, colours and fonts exactly** (the `.rail`, `.menu`, `.dlc`, `.foot` and `.load-*` rules).
- `mock_loading_dlc.jpg`: the loading screen when you are going to the Proving Grounds.
- `ref_walts_upgraded_high.jpg`, `ref_walts_upgraded_front.jpg`: the game's own render of Walt's with every upgrade bought.
- `ref_pg_paddock.jpg`, `ref_pg_stadium.jpg`: the game's own renders of the Proving Grounds.

### Step 6: the two paintings (DONE)
Delivered in `f11a48a`; Claude checked both against the game: they match. Nothing more to do here.
Two new pictures in the **same painted style** as `viewer/bug_viewer/public/images/title-hero.png` (golden hour, warm painterly
realism). If you can't make images in this session, write the two prompts below out for Chris to paste into an image chat (with the
reference pictures attached) and STOP.
1. **`title-walts.jpg`: Walt's Garage fully upgraded.** Lay it out as in the two `ref_walts_upgraded_*` renders: the old corrugated
   garage with the WALT'S GARAGE sign and its bay doors open in the middle; the big newer steel shop building behind it; the office
   wing on the left with its small awning; the windmill and the water tower on the right; the camper trailer at the right edge; a
   stack of tires; the paved lot in front with painted parking lines and lamp posts; the row of tall poplars behind; green fields and
   brown mountains far off. Vehicles out front: the light-blue Bug from `title-hero.png`, now **whole and clean**; the #7 buggy from
   `title-hero.png`; a plain pickup. You may keep the mechanic figure from `title-hero.png`; add no other people.
2. **`dlc-proving-grounds.jpg`: the Proving Grounds paddock.** As in the `ref_pg_*` renders: rows of white team haulers with their
   coloured awnings out, pop-up tents in mixed colours, the pit garage row, grandstands, tall light towers, the stadium's dirt course
   with red-and-white concrete barriers beyond, desert hills; dust in the low sun.
- **Both:** 16:9, at least 1920 x 1080. **Title picture:** keep the left third darker and calm (the menu sits there) and the top-left
  corner quiet (the logo). **DLC picture:** keep the bottom third darker (its name and the loading bar sit there). **No text** except
  the WALT'S GARAGE sign; **no real brands, makes, logos, numbers or team names** on anything (the #7 on the buggy is fine).
- Save both as JPEG (quality about 85, under 1.5 MB each) in `viewer/bug_viewer/public/images/`. Commit the two files by name,
  push. Report with both pictures. **STOP** (Chris looks at them before Step 7).

### Step 7: a new logo, three options (DONE)
**Chris's pick: `docs/keyart/logo_option_bc_white_hood.png`** (the badge with the white-hood Baja Bug, `73d1469`). Claude checked it on the
title and loading mockups: it reads at 360 px and at 220 px, and its background is see-through.
Chris wants the title logo redone so it belongs to the game's world. Today's logo is `viewer/bug_viewer/public/images/project-baja-sign.svg`
(a flat badge in system fonts, with `baja-buggy-cutout.png` stuck on top): look at it so you know what you're replacing, then leave
both files alone. Look at `title-walts.jpg` and `dlc-proving-grounds.jpg` too: the new logo sits on top of them.
- **The words, exactly:** `PROJECT:` (smaller, above) and `BAJA` (big). No other words, no tagline, no year, no "DLC".
- **Make three different takes** (all in the paintings' palette: sunset orange, rust red, cream, charcoal; the game's orange is `#f2a33a`):
  - **A, the shop sign:** a weathered, hand-lettered metal sign that could hang at Walt's, the same family as the WALT'S GARAGE sign
    in `title-walts.jpg` (cream panel, red-orange letters, rust at the edges, bolt holes).
  - **B, the race plate:** an off-road race number-plate or door decal: bold slanted letters, a dusty plate, a little speed in it.
  - **C, the badge, done properly:** today's idea (desert, mesas, low sun, the buggy) redrawn as a painted badge in the paintings' style,
    the buggy part of the art (not stuck on).
- **It must read small:** it sits at 360 px wide on the title screen and 220 px wide on the loading screen, over a dark shaded corner.
  Big, bold letters with a strong edge; no thin lines or tiny details that turn to mush at 220 px.
- **File:** PNG with a **transparent background** (no box, no baked-in drop shadow; the game adds the shadow), about 1600 px wide,
  between 2:1 and 2.4:1 wide-to-tall. **No real brands, makes, logos or race-series marks**; nothing spelled except PROJECT: BAJA.
- Save as `docs/keyart/logo_option_a.png`, `logo_option_b.png`, `logo_option_c.png`. If you can't make images in this session, write
  the three prompts out for Chris to paste into an image chat (attach `title-walts.jpg` as the style reference) and STOP.
- Commit the three files by name, push. Report with the three pictures. **STOP: Chris picks one** (or asks for changes) before Step 8.

### Step 8: build the title and loading screens: DONE (cb24faf, checked by Claude Dec 6)

Claude ran the whole flow (title with and without a save, Start, Drive to the paddock, both loading screens, arrival at the gate): all good.
Answer to your question: leave out "day 14" and "dev build · Dec 5". They were placeholders in the mockup; the game has no day counter.
Claude added one CSS line (style.css: the faded loading screen is now also visibility:hidden). Garage FPS measured the same with it drawn or hidden, so your 22.1 → 18.7 was noise.
First copy `docs/keyart/logo_option_bc_white_hood.png` (Chris's pick) to `viewer/bug_viewer/public/images/project-baja-logo.png` (commit it with this step). Use it in place of
the old sign everywhere below, and drop the `baja-buggy-cutout.png` image from both screens (keep the files themselves).
Your files: `viewer/bug_viewer/src/game/ui.jsx` (the `TitleScreen` function only), `viewer/bug_viewer/src/game/Loading.jsx`, and
the title and loading rules in `viewer/bug_viewer/src/hud.css` (find them: `git grep -n "title-|loading" -- viewer/bug_viewer/src/hud.css`).
**Don't touch `main.jsx`** (Claude already wired the DLC button: `TitleScreen` gets an `onDlc` prop), and in `Loading.jsx` **keep the
`useProgress` line and the whole `useEffect`** that decides when the cover lifts (that timing is Claude's frame-rate work): change only
what it draws.
1. **TitleScreen**, as in `mock_title_layout.jpg`:
   - Background `/images/title-walts.jpg`, covering the screen, drifting slowly (the mock's `drift` animation, 40 s), with the mock's
     left and bottom shading on top.
   - The left rail (the mock's `.rail`): the logo (`/images/project-baja-logo.png`, 360 px wide), the tagline under it, and the menu
     at the bottom of the rail. Order: **Continue** (only when there is a save, as now; small line under it: `Walt's Garage · $` and
     `game.cash` with thousands commas), **New game** (or **Start** when there is no save, as now), **Settings**, **Game index**. The
     developer buttons stay exactly as they are now (they only show with `?dev` / the ` key).
   - The DLC card at the bottom right (the mock's `.dlc`): picture `/images/dlc-proving-grounds.jpg`, then "DLC 1", "PROVING
     GROUNDS", the line "Rallycross, the MX compound, the stadium short course, hill climbs and rally stages. Paddock, pits and
     camping.", an **INSTALLED** badge, and the button **DRIVE TO THE PADDOCK ▸** that calls `onDlc`. Show the button only when there
     is a save (same test as Continue); without a save the card shows the badge only.
   - Remove the plain "DLC 1 · Proving Grounds: drive to the paddock" button Claude left in the menu (the card replaces it).
   - The footer line at the bottom left: `WASD walk · Mouse look · E interact · Esc menu`.
2. **Loading.jsx**, as in `mock_loading_dlc.jpg`: read `game.loadingPlace` (import `game` from `./store.js`).
   - `'pg'`: background `/images/dlc-proving-grounds.jpg`, small line "DLC 1", big "PROVING GROUNDS", under it "The paddock".
   - anything else: background `/images/title-walts.jpg`, small line "BAJA COUNTY", big "WALT'S GARAGE".
   - The small logo top right (220 px), the full-width bar near the bottom (its width is the existing `progress`), the tip bottom
     left (the existing `TIPS`, unchanged) and the existing "Loading Baja County… loaded/total" text bottom right.
3. Check: `npm test` (848 pass now), `npm run build`. Run the game (`npm run dev`) and take four screenshots: the title with no
   save (private window), the title with a save, the loading screen after Continue, and after DRIVE TO THE PADDOCK. They should look
   like the two mocks. Garage FPS before and after (it must not change). Commit your three code files and the logo by name, push. Report. **STOP.**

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
