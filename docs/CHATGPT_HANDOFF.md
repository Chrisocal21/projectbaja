# CHATGPT HANDOFF (the live page: short on purpose)

Chris pastes this page into ChatGPT. Claude keeps it current (standing rule, Nov 22). Older pages: [CHATGPT_HANDOFF_ARCHIVE.md](./CHATGPT_HANDOFF_ARCHIVE.md)
(don't open it unless Chris points you there). Last updated: Dec 6, 2026 (Steps 15-18 added: the race courses; Step 16 done by Claude).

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

## WORLD PLAN G: better building and tree models (Chris, Dec 6): Steps 9, 10, 11 and 12

**What this is.** The whole map's buildings are still made of plain boxes in code. Chris wants real models, starting with what you
see most. **You make the models; Claude places them in the game** (same as the Proving Grounds models you did in Steps 3-5).
You write **no game code** in these steps: only a Blender export script, the GLB files, a render picture, and this page.

**Look at these pictures first (open them, nothing else):**
- `docs/keyart/g_walts_trees_now.png`: Walt's place today. The tall faceted green "lollipop" trees behind the garage are what Step 9
  replaces.
- `docs/keyart/g_main_street_now.png`: El Centro's Main Street today (Steps 10 and 11 replace these buildings).
- `docs/keyart/g_houses_now.png`: an El Centro house today (Step 11).
- `docs/keyart/g_pg_hq_now.png`: the Proving Grounds HQ today (Step 12).
- `viewer/bug_viewer/public/images/title-walts.jpg`: your own painting. **Match its look**: the tall narrow trees behind the garage
  are the windbreak of Step 9.

**Rules for every model in Steps 9-12 (same as Steps 3-5):**
1. Units are **metres**. **+Y is up.** The model's **front faces +Z**. The **origin is the bottom centre** of the footprint (on the
   ground), unless a step says otherwise.
2. **Exact sizes matter**: Claude places them on lots and footprints that are already in the game. Use the numbers given.
3. **Material names exactly as listed** in the step. Materials are plain colours (no textures), except the tree leaves in Step 9.
   Claude recolours `WallPaint`, `Trim`, `RoofPaint` and `Awning` per copy, so make those **white or very light grey**.
4. **No text, no logos, no brands, no business names** on any model. Where a sign goes, make a blank board called `SignBoard`
   (Claude puts the words on it).
5. Stay **under the triangle limit** given. Real depth (window frames set in, a door set back, a cornice, a parapet) is what makes
   it look better than the boxes; keep each detail simple.
6. Script: copy the pattern of `assets/pipeline/build_pg_popup.py` (open only that one). One script per step, named in the step.
   Save the GLBs in `viewer/bug_viewer/public/models`.
7. **Render one picture** of the step's models in Blender, side by side, with a **1.8 m tall box** next to them for scale, light grey
   background, three-quarter view from the front. Save it as the PNG named in the step, in `docs/keyart/`.
8. When done: add one "Ready for placement" line per GLB under **Delivered** at the bottom of this page (file, width × length ×
   height in m, triangles, mesh names, material names). Mark the step DONE here. Commit the script, the GLBs, the PNG and this page
   **by name**, push. Report in 5 lines. **STOP** and wait for Chris.

### Step 9: the windbreak trees (DONE, one file, two trees)
Walt's yard and the farm field edges have about 300 windbreak trees. Today they are faceted low-poly blobs. Make two real ones.
- File `ENV_Windbreak.glb` with **two separate root objects** named exactly `WB_TALL` and `WB_BUSHY` (the game finds them by name,
  like `TREE_A` / `TREE_B` in `ENV_Trees.glb`). Each object's origin is at the **base of its trunk**.
- **`WB_TALL`**: a tall, narrow column tree like the ones behind Walt's garage in `title-walts.jpg` (a Lombardy-poplar shape):
  **11 m tall**, the leafy crown about **3 m wide**, starting about 1.5 m above the ground, tapering to a point at the top.
- **`WB_BUSHY`**: a ragged desert windbreak bush-tree (salt-cedar style): **5 m tall, 5 m wide**, leaves nearly to the ground,
  several thin trunks from the base.
- **Leaves:** make **one leaf-cluster picture**: 512 × 512 PNG, green leaves on a **transparent background**. Use it on flat leaf
  cards (small crossed planes) clustered along the branches. **Not** solid blobs or spheres (that is the faceted look we are
  replacing). Material `Leaf`: the PNG as its colour texture, alpha mode **MASK** (alpha clip). Pack the PNG into the GLB.
- Trunk and branches: material `Bark` (plain brown-grey colour is fine).
- **1,500 triangles or fewer per tree.**
- Script `assets/pipeline/build_g_windbreak.py`. Render `docs/keyart/g_windbreak.png` (both trees and the 1.8 m box).
- Delivered line, commit, push, report. **STOP.**

### Step 10: El Centro storefronts (DONE, six models)
El Centro's Main Street has 42 shops in a row (two-storey ones downtown). Each is a box today. Make **six** storefronts in **three
widths** and **two heights**; Claude picks one per lot and stretches it a little for odd widths.
- Files: `ELC_Store1_8m.glb`, `ELC_Store1_10m.glb`, `ELC_Store1_12m.glb` (one storey) and `ELC_Store2_8m.glb`,
  `ELC_Store2_10m.glb`, `ELC_Store2_12m.glb` (two storeys).
- **Size:** width (X) exactly **8, 10 or 12 m**; depth (Z) **16 m**; the **front wall's outside face at Z = +8**. One storey: walls
  **5.0 m** high; two storeys: **7.6 m**. A **parapet** (the wall carried up past the flat roof) on the front, up to 1 m higher
  than the walls, can be stepped or flat.
- **Front (+Z face):** big shop windows (glass from 0.5 m to 3.0 m high) with a low wall below them; a door **set back 1 m** into
  the front (glass door, 1.0 m wide, 2.2 m high); pillars at both ends; a simple cornice at the top. Two-storey: a row of upper
  windows (about one every 3 m).
- **Sign board:** one blank board across the front, **3.3 m to 4.1 m high**, as wide as the front minus 1 m, sticking out 0.1 m.
  Mesh and material `SignBoard` (dark).
- **Awning:** a separate mesh named `Awning` (material `Awning`), fixed to the wall at 3.0 m and reaching **1.6 m** out over the
  sidewalk, sloping down a little. It must be its own mesh: Claude hides it on shops without one.
- **Sides:** plain walls, **no windows** (downtown the shops stand wall to wall).
- **Back (−Z face):** a plain back door, one small high window, a downspout.
- **Roof:** flat, at the wall height, with one small rooftop air-conditioner box.
- **Materials, exactly:** `WallPaint`, `Trim` (pillars, cornice, window frames), `Glass` (dark blue-grey), `Door`, `SignBoard`,
  `Awning`, `Roof` (grey), `Metal` (AC box, downspout).
- **1,200 triangles or fewer each.**
- Script `assets/pipeline/build_g_storefronts.py`. Render `docs/keyart/g_storefronts.png` (all six in a row, fronts toward the camera,
  with the 1.8 m box).
- Delivered lines, commit, push, report. **STOP.**

### Step 11: El Centro houses (DONE, two models)
46 single-storey homes on the side streets, boxes today.
- Files `ELC_House_Hip.glb` (a hip roof: slopes on all four sides) and `ELC_House_Gable.glb` (a gable roof: the ridge runs along X,
  the two triangle ends face left and right).
- **Size:** footprint **11.2 m wide (X) × 9.5 m deep (Z)**; walls **2.9 m** high; front wall's outside face at **Z = +4.75**. Roof
  overhang **0.5 m** all round, a low pitch (about 20 degrees).
- **Front:** a door left of centre, two windows, a small concrete step at the door. **Back:** a door and a window. **Each side:** one
  window. Windows and doors set in a little (5-10 cm) with a frame.
- **Materials, exactly:** `WallPaint`, `RoofPaint`, `Trim`, `Glass`, `Door`, `Concrete` (the step).
- **800 triangles or fewer each.** (The carport, fence, lawn and driveway stay Claude's: don't model them.)
- Script `assets/pipeline/build_g_houses.py`. Render `docs/keyart/g_houses.png`.
- Delivered lines, commit, push, report. **STOP.**

### Step 12: the Proving Grounds HQ (DONE, one model)
The first building you meet in DLC 1. Today it is a bare grey box.
- File `PG_HQ.glb`.
- **Size (fixed: the walls you bump into in the game are already at these places):** footprint **12 m wide (X) × 8 m deep (Z)**,
  walls **0.25 m** thick **exactly on the footprint's edges**, **4.8 m** high. Origin at the bottom centre of the footprint.
- **Front (+Z face):** an **open doorway 4.4 m wide × 2.4 m high**, centred, with **nothing in it** (you walk in). A band of
  windows along the front and both sides from 2.6 m to 4.2 m high (glass, no openings).
- **Inside:** hollow, no floor (the game's concrete pad is the floor). Nothing inside.
- **Roof:** flat at 4.8 m with a parapet; on top, a small **glass race-control room** (about 4 m × 3 m, 2.4 m high, glass all round,
  a flat roof) set toward the front, and a railing round the roof edge.
- **Sign:** a blank `SignBoard`, **7.0 m wide × 1.5 m high**, centred on the front, its centre **5.9 m** up (on the parapet above the
  doorway), facing +Z, 0.1 m in front of the front wall. Claude puts the "PROVING GROUNDS" sign on it.
- **Materials, exactly:** `WallPaint`, `Trim`, `Glass`, `Roof`, `SignBoard`, `Metal` (railing).
- **2,500 triangles or fewer.**
- Script `assets/pipeline/build_g_hq.py`. Render `docs/keyart/g_pg_hq.png`.
- Delivered line, commit, push, report. **STOP.**

### Step 13: the fan palm (DONE, one file)
El Centro's Main Street and some front yards have tall fan palms. Today each is a thin pole with a few flat green slats on top.
Same rules as Step 9 (leaf cards with a texture, not solid blobs).
- File `ENV_Palm.glb` with one root object named exactly `PALM_FAN`, origin at the **base of the trunk**.
- **Shape:** a tall, thin desert fan palm: **11 m tall** to the top of the crown; the trunk **0.65 m** across at the ground, **0.4 m**
  near the top, very slightly curved; a round crown of about **14 fan-shaped fronds**, **5 m** across; under the crown a **skirt of
  dead, hanging brown fronds** about **1.6 m** long wrapped round the trunk.
- **Fronds:** make **one fan-frond picture**: 512 × 512 PNG, a green fan-shaped palm leaf on a **transparent background**; the
  dead skirt can use the same picture tinted brown, or a second picture. Put them on flat cards. Materials, exactly: `Bark` (the
  trunk, plain grey-brown), `Frond` (the green picture, alpha mode **MASK**), `DeadFrond` (brown, alpha mode **MASK**). Pack the
  pictures into the GLB.
- **1,200 triangles or fewer.**
- Script `assets/pipeline/build_g_palm.py`. Render `docs/keyart/g_palm.png` (the palm and the 1.8 m box).
- Delivered line, commit, push, report. **STOP.**

### Step 14: the rest stop (DONE, three models)
The highway rest stops are a bare toilet block, a flat roof on four posts and three box tables on dirt (`docs/keyart/g_rest_stop_now.png`).
Make the three buildings and furniture; Claude places them where the boxes are now and keeps the wash post and air stand.
- **`RS_Restroom.glb`**: a small concrete-block restroom building. Footprint **7 m wide (X) × 4 m deep (Z)**, walls **3.2 m** high,
  a flat roof slab **7.6 × 4.6 m** sticking out round the walls. Front (+Z face): **two doors** at X = **−1.6 m** and **+1.6 m**
  (1.1 m wide, 2.2 m high), each with a small screen wall in front of it (privacy wall, 1.4 m wide, 2 m high, 0.8 m out from the
  door), and a blank `SignBoard` **3.6 × 0.5 m** above the doors, its centre 2.7 m up. A drinking fountain on the front wall between
  the doors. Back and sides: a row of small high vent windows. Materials, exactly: `WallPaint`, `Roof`, `Door`, `SignBoard`, `Trim`,
  `Metal`. **1,200 triangles or fewer.**
- **`RS_Ramada.glb`**: a picnic shade shelter. A sloped roof **8 × 5 m**, its low edge **3.0 m** up and high edge **3.6 m**, on **four
  posts** at X = ±3.4 m, Z = ±1.8 m, with simple knee braces. Materials, exactly: `Wood` (posts and braces), `Roof`. **600 triangles
  or fewer.**
- **`RS_PicnicTable.glb`**: a picnic table with the two benches fixed to it: table top **2.2 × 0.8 m** at **0.75 m** high, benches
  each side at 0.45 m, the whole thing **2.2 m long × 1.6 m wide**. Materials, exactly: `Wood`, `Metal` (the frame). **300 triangles
  or fewer.**
- Same rules as Steps 9-12 (metres, +Y up, front +Z, origin bottom centre, no text).
- Script `assets/pipeline/build_g_rest_stop.py`. Render `docs/keyart/g_rest_stop.png` (all three and the 1.8 m box).
- Delivered lines, commit, push, report. **STOP.**

## RACE COURSES: smoother and bigger (Chris, Dec 6): Steps 15, 17 and 18 (16 is done)

**What Chris said:** "some of the race courses need updates... it's not smooth and flowy how a course should be, and still hard to see
where the exit and entrance is on the rallycross. The courses need to be a lot bigger in order to cut down on speed in transitions,
turns need adjustment, and there are a lot of unflowy bumps on race courses and in the Proving Grounds."

**Claude already did (Dec 6), don't redo:**
- The stadium is done (Step 16 below).
- The bumps nobody designed are gone: the kickers where the rallycross crosses the circuit, the walls where the hill climbs and rally
  stages leave their dirt roads, the crest at the top of each hill climb. Jumps, whoops and rollers that are meant to be there stay.
- A **course checker**. In `viewer/bug_viewer` run `node src/worlds/courseFlowReport.mjs` and it prints every Proving Grounds course:
  PASS or FAIL, its length, its tightest turn, its kinks and its biggest braking drop, and the **control point** nearest each problem.
  Add a course id to print just one: `node src/worlds/courseFlowReport.mjs mx` (ids: `mx`, `mx-mid`, `rx`, `rx-joker`; `stadium` and `circuit` pass already).
- `npm test` runs it too (`worlds/courseFlow.test.js`). The courses you rework show as `✖ ... # ChatGPT Step 17` and so on: those are
  "todo" and do **not** fail the run. Every other test must pass.

**What the report's words mean:**
- **Control points:** the lists of `[x, z]` numbers in the file (world metres; x grows to the east, z grows to the south). The track
  is a smooth curve through them **in order**. "cp 12" means the 13th pair in that list (counting from 0).
- **Tightest turn R:** the radius of the tightest bend, in metres. Bigger is wider and smoother.
- **Kink:** a bend that tightens or opens too suddenly (you feel it as a jerk in the wheel). Usually one control point sits out of
  line with its neighbours, or a straight runs straight into a tight bend. Fix: move that point so the curve flows, or add one point
  part way round to ease in.
- **Braking drop:** the biggest speed you must scrub before one corner (km/h). A long straight into a tight bend makes a big one. Fix:
  open that bend up (more radius), or put a gentle bend before it so the straight is shorter.
- **Plot:** the box each course must stay inside (`PLOTS` in `worlds/courseFlow.js`). It keeps the track off the roads, the paddock
  pads, the stomping grounds and the other courses. Don't change `PLOTS`.

**How to work in Steps 17 and 18 (the same loop every time):**
1. Change **only** the lists the step names. No other code, no helper functions, no refactoring.
2. Run the report for your course. Fix the **first** problem it lists (move or add the control point it names). Run it again.
   Keep control points about **20 to 45 m apart**: closer than 10 m makes wiggles (kinks).
3. When the report says PASS, run:
   `node --test src/worlds/courseFlow.test.js src/worlds/stadium.test.js src/worlds/paddock.test.js src/worlds/hillclimb.test.js src/worlds/mx.test.js src/worlds/rallycross.test.js src/worlds/raceTiming.test.js`
   Everything must be ✔ except the other steps' todos. "leaves its plot", "runs into", "runs onto" or "spot ... off the line" means
   move the line (or the spot) back where it belongs, then go to 2.
4. **If it still fails after 12 rounds, stop.** Paste Chris the report's last output and ask one short question. Never change a
   target, a test or `PLOTS` to make it pass.
5. When it passes: in `worlds/courseFlow.js`, in `PG_FLOW`, change your course's `step: 17` (or 18) to `step: null`. From now on
   the test guards it.
6. `npm test` (all pass), `npm run build`. Frame rate in the garage before and after (two numbers).
7. Run the game (`npm run dev`, `/?dev`, "Show developer tools", "Baja County (free drive)"). To get to the course: press **3**
   ("Proving Grounds circuit": the rallycross starts on the circuit's start line). (Admin > Races only lists the desert races.) One
   screenshot at the start, then press M and take one of the map zoomed in on the course.
8. Mark the step DONE here, commit your files **by name**, push. Report in 5 lines. **STOP.**

### Step 15: course marking boards and an entry arch (DONE, four models)
Chris can't see where the rallycross leaves and rejoins the circuit. Claude will put these up at the split and along the courses.
Same model rules as Steps 9-12 (metres, +Y up, front +Z, origin bottom centre, no text, plain colours).
- **`PG_ArrowBoard.glb`**: a direction board on two legs. Board **2.4 m wide × 1.2 m tall**, its bottom edge **0.5 m** up. A big
  chevron arrow pointing to **+X** (the board's right as you face its front), made as raised geometry 2 cm proud of the board.
  Materials, exactly: `Board`, `Arrow`, `Legs`. **120 triangles or fewer.** (Claude mirrors it for left.)
- **`PG_ChevronSign.glb`**: one chevron sign on one post, **0.9 m wide × 1.2 m tall**, bottom edge **0.6 m** up, chevron pointing
  **+X**. Materials: `Board`, `Arrow`, `Post`. **80 triangles or fewer.**
- **`PG_CourseFlag.glb`**: a **4 m** pole with a **1.2 × 0.8 m** flag near the top (a plane with 2-3 bends so it looks like cloth).
  Materials: `Pole`, `Flag`. **80 triangles or fewer.** (Claude colours the flag per course.)
- **`PG_EntryArch.glb`**: a gate over a track: two square pillars and a beam across with a blank `SignBoard` on its front. **16 m clear
  between the pillars, 5.5 m clear under the beam.** Materials: `Pillar`, `Beam`, `SignBoard`, `Base`. **300 triangles or fewer.**
  (Claude writes the course name and an arrow on the board.)
- Script `assets/pipeline/build_pg_course_marks.py`. Render `docs/keyart/pg_course_marks.png` (all four and the 1.8 m box).
- Delivered lines, commit, push, report. **STOP.**

### Step 16: the stadium (DONE by Claude, Dec 6: nothing to do)
Claude tried this step to check it could be done, and it came out finished: the arena is bigger (244 × 152 m floor, was 220 × 132),
the lanes 44 m apart, the hairpins R 19 and smooth (were R 16 with kinks), the lap 931 m (was 860). Use it as the example of a passing
course: `node src/worlds/courseFlowReport.mjs stadium`, and see how `course()` in `worlds/stadium.js` is written (plain control points,
three round each hairpin). Go on to Step 17.

### Step 17: the MX, smooth esses and a wide last corner (DONE)
File: `viewer/bug_viewer/src/worlds/mx.js`, only `MX_CTRL`, `MX_MID_CTRL` and `MX_SPOTS`.
Today: tightest R 11 (the last corner onto the start, cp 32), the top-bench esses zig-zag at R 12-13 (cp 15-17), 2 kinks, a 65 km/h
braking drop at the end of the climb (cp 10). Target: **R 20 or more, 0 kinks, braking drop 60 or less; the mid line R 25 or more.**
1. Keep `MX_CTRL[0]` and `[1]` (the start straight up x 1505) where they are.
2. Replace the zig-zag esses on the top bench (cp 15 to 17) with **two** wide swings, points ~40 m apart.
3. Make the last corner onto the start straight a wide sweep (move cp 31-32 out, R 20 or more). Stay 12 m or more off the MX pits
   pad (x 1455 to 1488): the test checks.
4. Open up the corner at the top of the climb (cp 10), or add a gentle bend before it.
5. You may use the whole MX plot (x 1185 to 1565, z -2035 to -1605) to make it bigger.
6. Move every `MX_SPOTS` point onto the new line (within 3 m). `midOut` and `midIn` must be **exactly** the mid line's first and last
   points, and both must lie on the main loop.
7. Then the loop above, with `mx` and `mx-mid`.

### Step 18: the rallycross, bigger, with a wider line (DONE)
File: `viewer/bug_viewer/src/worlds/rallycross.js`, only `RX_LINE_CTRL`, `RX_JOKER_CTRL` and `RX_SPOTS`. Don't touch `CIRCUIT_CTRL`.
Today: 1,153 m, tightest R 21 (cp 32), 1 kink, a 71 km/h braking drop (cp 19). Target: **1,500 m or longer, R 30 or more, 0 kinks,
braking drop 55 or less; the joker R 18 or more, 0 kinks.**
1. Keep the first point `[1898, -1665]` and the last `[1785, -1665]`: there it leaves and rejoins the circuit's start straight.
2. Keep the lap's order: the east loop, across the circuit into the infield (the gap jump), across again out to the back flats (the
   tabletop and the joker), back across into the infield, onto the start straight. It must cross the circuit **at least twice, each
   time at 45 degrees or more** (the report prints the angles). Claude's code levels the circuit wherever you cross it.
3. Make it bigger: the east loop may go further east and the back flats further south (plot: x 1650 to 2185, z -1680 to -1280, and
   15 m off the stomping grounds). Wider bends, not more of them.
4. The joker: a shortcut off the main line and back (its first point within 10 m of a main-line point, its last point **on** one).
   Update `RX_SPOTS.jokerOut` / `jokerIn` to the joker's first and last points, and put `jokerSign` 10-15 m beside the line where the
   joker leaves.
5. Move `lip`, `rollers` and `table` onto the new line (within 3 m), each on a straight-ish stretch.
6. Then the loop above, with `rx` and `rx-joker`.

## What changed while you were away (know it, don't redo it)
- **Walt's three front shade trees (Claude, Dec 6)** now use your `ENV_Trees.glb` model. Only the windbreak (Step 9) is left there.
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
  except the lists Steps 17-18 name, which are yours in those steps; also `worlds/courseFlow.js` apart from `step: null` in Step 5 of the loop,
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
People figures for the stands, valley art (other than Steps 9-12), garage and shop polish, crafting benches, customer visits, sounds, controller
haptics, trail and dirt road reviews, map styling. Chris brings them back when he wants them.

## Delivered (your "ready for placement" lines go here)
- **Checked (Claude, Dec 6):** Step 18 is good: 1,508 m, R 40, crossings 84/57/82 degrees and level, no sharp bumps in the game, the markers followed the new line by themselves. The race-course steps are all done: thank you. Wait for Chris for what comes next.
- **Checked (Claude, Dec 6):** Step 17 is good: both MX lines pass, every jump sits on a near-straight, no sharp bumps in the game (3 small ones, were 6), the top-bench esses are one smooth sweep. You were right that Admin > Races doesn't list these courses; Step 18 now says press 3. Next: Step 18.
- **Placed (Claude, Dec 6):** the four course markers are up where the rallycross leaves and rejoins the circuit: the entry arch over the dirt line (RALLYCROSS on your board), a left arrow board in the gap at the split, an arrow board and a chevron at the rejoin, magenta flags along both edges of the first and last 110 m. Looks right, no frame-rate cost. Thank you. Next: Step 17.
- Ready for placement: `PG_ArrowBoard.glb`, 2.40 × 1.20 m board, bottom at Y = 0.50 m, 96 triangles. Meshes and materials are `Board`, `Arrow` and `Legs`. The +X chevron projects 0.02 m from the +Z face.
- Ready for placement: `PG_ChevronSign.glb`, 0.90 × 1.20 m board, bottom at Y = 0.60 m, 72 triangles. Meshes and materials are `Board`, `Arrow` and `Post`. The chevron points +X.
- Ready for placement: `PG_CourseFlag.glb`, 4.00 m high, 1.20 × 0.80 m flag, 56 triangles. Meshes and materials are `Pole` and `Flag`. The neutral, double-sided flag extends along +X from the pole and can be tinted per course.
- Ready for placement: `PG_EntryArch.glb`, 16.00 m clear between pillars and 5.50 m clear beneath the beam, 120 triangles. Meshes and materials are `Pillar`, `Beam`, `SignBoard` and `Base`. The blank sign face is 12.90 × 0.81 m at Z = +0.61 m, centred 6.155 m up. [Scale render of all four assets](keyart/pg_course_marks.png).
- **Placed (Claude, Dec 6):** every highway rest stop uses the restroom, the shade shelter and the picnic tables (one table moved under the shelter). Looks right, no frame-rate cost. Steps 13-14 done: thank you. Wait for Chris for what comes next.
- Ready for placement: `RS_Restroom.glb`, 7.00 × 4.00 m wall footprint, 7.60 × 5.20 × 3.40 m overall including the screens, 1,192 triangles. Meshes and materials are `WallPaint`, `Roof`, `Door`, `SignBoard`, `Trim`, and `Metal`.
- Ready for placement: `RS_Ramada.glb`, 8.00 × 5.00 × 3.60 m, 420 triangles. Meshes and materials are `Wood` and `Roof`. The +Z roof edge is the low side.
- Ready for placement: `RS_PicnicTable.glb`, 2.20 × 1.60 × 0.75 m, 264 triangles. Meshes and materials are `Wood` and `Metal`. The table length runs along X. [Scale render of all three assets](keyart/g_rest_stop.png).
- **Placed (Claude, Dec 6):** El Centro's fan palms (Main Street and the yards) use `ENV_Palm.glb`. Looks right, no frame-rate cost. Next: Step 14.
- Ready for placement: `ENV_Palm.glb`, 5.00 × 5.00 × 11.00 m, 1,136 triangles. The `PALM_FAN` root mesh has `Bark`, `Frond`, and `DeadFrond` materials. Both frond materials use packed 512 × 512 RGBA PNGs with alpha mode MASK. [Scale render](keyart/g_palm.png).
- **Placed (Claude, Dec 6):** the Proving Grounds HQ uses `PG_HQ.glb` (walls where the old ones were, the PROVING GROUNDS sign on your board, the room inside as before). Steps 9-12 all placed: thank you. Next: Step 13.
- Ready for placement: `PG_HQ.glb`, 12.00 × 8.00 m wall footprint, roof deck at 4.80 m, 7.20 m overall height, 1,496 triangles. The centered +Z entrance is open at 4.40 × 2.40 m, and the interior uses the game's pad. Meshes and materials are `WallPaint`, `Trim`, `Glass`, `Roof`, `SignBoard`, and `Metal`. The blank sign face is at Z = +4.10 m, centered 5.90 m above ground. [Scale render](keyart/g_pg_hq.png).
- **Placed (Claude, Dec 6):** all 46 El Centro homes use the two houses (stretched to each house, own wall and roof colours, baked with the shops). Looks right, no frame-rate cost. Next: Step 12.
- Ready for placement: `ELC_House_Hip.glb`, 11.20 × 9.50 m wall footprint, 4.76 m high, 698 triangles.
- Ready for placement: `ELC_House_Gable.glb`, 11.20 × 9.50 m wall footprint, 4.76 m high, 700 triangles.
- Both houses use mesh and material names `WallPaint`, `RoofPaint`, `Trim`, `Glass`, `Door`, and `Concrete`. The 0.50 m roof overhang gives an overall width and depth of 12.20 × 10.50 m. [Scale render with example tints](keyart/g_houses.png).
- **Placed (Claude, Dec 6):** all 42 Main Street shops use the six storefronts (baked into one mesh; shop words on your sign boards; lit windows at night). Looks right, no frame-rate cost. Next: Step 11.
- Ready for placement: `ELC_Store1_8m.glb`, 8 × 16 × 5.60 m, 742 triangles.
- Ready for placement: `ELC_Store1_10m.glb`, 10 × 16 × 5.80 m, 790 triangles.
- Ready for placement: `ELC_Store1_12m.glb`, 12 × 16 × 5.92 m, 814 triangles.
- Ready for placement: `ELC_Store2_8m.glb`, 8 × 16 × 8.20 m, 1,024 triangles.
- Ready for placement: `ELC_Store2_10m.glb`, 10 × 16 × 8.40 m, 1,072 triangles.
- Ready for placement: `ELC_Store2_12m.glb`, 12 × 16 × 8.52 m, 1,186 triangles.
- The six storefronts share mesh and material names `WallPaint`, `Trim`, `Glass`, `Door`, `SignBoard`, `Awning`, `Roof`, and `Metal`. Heights include parapets. The 16 m footprint excludes the awning and façade trim. The front wall is at +8 m and the awning reaches +9.60 m. [Scale render with example tints](keyart/g_storefronts.png).
- **Placed (Claude, Dec 6):** all ~300 windbreak trees on the map (Walt's and the field edges) now use `ENV_Windbreak.glb`. Looks right, no frame-rate cost. Next: Step 10.
- Ready for placement: `ENV_Windbreak.glb`. Root mesh `WB_TALL` is 3.00 × 3.00 × 11.00 m, 1,358 triangles. Root mesh `WB_BUSHY` is 5.00 × 5.00 × 5.00 m, 832 triangles. Both use `Bark` and `Leaf`, with one packed 512 × 512 RGBA PNG and alpha mode MASK for `Leaf`. [Scale render](keyart/g_windbreak.png).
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
