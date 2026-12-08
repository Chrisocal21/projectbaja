# RESUME HERE (start page; top section rewritten Nov 30, 2026)

## DONE (Dec 6): the streaming focus (Chris, Dec 5): streaming, draw distance and frame rate
**Now (Dec 6, late): the race courses** (Chris: "not smooth and flowy ... the courses need to be a lot bigger ... a lot of unflowy bumps"). Claude: the course checker (`worlds/courseFlow.js`, `node src/worlds/courseFlowReport.mjs`), the undesigned bumps gone (rallycross crossings level, hill climb and stage ends on their roads, climbs level into their pads), the stadium bigger with smooth hairpins. ChatGPT (all done and checked Dec 6): Step 15 the course markers (placed at the rallycross split and rejoin), Step 17 the MX (R 21, was 11), Step 18 the rallycross (1,508 m, was 1,153; R 40, was 21). The joker (Chris said yes, Dec 6): rebuilt to cost ~2 s, like a real joker (an eased left-hander, a long straight, a tight R 16.6 hairpin; 260 m). Chris has tested and will want adjustments later. The off-road loop and the circuit are unchanged.
**Now (Dec 6, late): asphalt and dirt feel different everywhere** (Chris: "going from road to dirt road needs to feel like its 100% different terrain", "tires in the rear slide a bit more", "a dirt road dug out a little"). Done: each surface has its own tyre character (wheelGround.js SURFACE_FEEL, handlingProfiles.js surfaceCharacter: asphalt bites sharp, dirt slides progressively and the rear steps out 2-3x as far, lift-offs still catchable) and fine texture the wheels chatter over (rigid.js microBump, asphalt smooth); the map's dirt roads are dug 35 cm into the ground with banks, dropping in within ~7 m of the asphalt (highways.js DIG), and the dip-then-hump at every dirt junction is gone. PROPOSAL numbers; Chris to drive it. Dec 7: the other dirt and gravel lanes are dug in too (Walt's drive, the Hollis farm lane, Old Mill / Lakebed / Canyon Rd, the dirt property drives, the Proving Grounds lanes and MX perimeter road; county.js digPaintedRoads, kit.js raster dig): 35 cm with the same banks, coming up to the ground over 12 m at yards, pads, paved roads, courses, open ends, the rail crossing and water. The race courses keep their designed profiles; they already ride with the dirt feel (it goes by surface everywhere). Left in this: dust and camera cues.
**Done Dec 6: World plan G's first list** (WORLD_PLAN.md G): ChatGPT's Steps 9-14 models are all placed.
**Closed Dec 6:** every test spot 46-56 fps (was 17-43), draws down 2-4x; table at the end of PERFORMANCE_WORK.md "Streaming focus". Next: the parked list below, in order.
"Hold off on G, let's focus on this and come back to everything after." Reference: [research/OPEN_WORLD_STREAMING.md](./research/OPEN_WORLD_STREAMING.md).
Audit, measurements and progress: [PERFORMANCE_WORK.md](./PERFORMANCE_WORK.md), section "Streaming focus (Dec 5)". Measure before and after every change.

**Parked until the streaming work is done (come back to these in this order unless Chris says otherwise):**
1. World plan G (better buildings), then the rest of F: ~~the rail line on through El Centro~~ (done Dec 6, to Calexico; up the valley past the stub and the branch west to Plaster City still open), ~~train headlight at night~~ (done Dec 6), border fence, southern skyline check, reusable ball fields. See [WORLD_PLAN.md](./WORLD_PLAN.md).
2. Tuning how the ten new Admin vehicles drive (physics, Claude's job).
3. Sound: on hold (Dec 4); `worlds/soundSpots.js` only marks the spots.
4. Noted only: a farmhouse yard may face the rail (mailbox by the track).
5. ChatGPT is on its "grabbing and building feel" job ([CHATGPT_HANDOFF.md](./CHATGPT_HANDOFF.md)); Part 1 (pick by the surface under the crosshair) committed Dec 5, Part 2 in progress. Not Claude's files.

## CURRENT TOPIC (Nov 30): the world, and the Proving Grounds playground carried round the map
Plan and progress: [WORLD_PLAN.md](./WORLD_PLAN.md) (section "PG", then "Then the map"). Stay on this topic. Everything below is on `main`
and pushed. Tests: **781 pass**; build clean; the classic map loads.
- **Done Nov 29-30:** roads R1-R4, land layout L1-L2, dirt roads D1-D4, El Centro first version, and the whole Proving Grounds
  playground PG1-PG7: rallycross through the circuit, the MX compound on the hillside, buggy stomping grounds, the stadium short
  course, the hill climb, the paddock / parking / RV camping / MX pits, and race timing (laps, checkpoints, gaps to your best, your
  top 10, hill climb pace notes). Dev teleports: `;` MX, `'` stomping grounds, `/` stadium, `,` hill climb, `.` paddock.
- **Then the map, M1 done (Nov 30):** eight more stomping grounds round the real map (3.6-11.7 km from Walt's), each with a board by
  the nearest road.
- **M2 done (Nov 30):** four more hill climbs west of Walt's (PROPOSAL names: WEST, NORTH, NORTHWEST, SOUTH HILL CLIMB), each a
  1.0-1.2 km gravel road graded up a real slope (86-134 m of climb, 14% at most, hairpins down to 11 m radius), with guardrails, start
  and finish arches, spectator spots and the stage timing and pace notes. Start lines: x -2108 z -439 (west), -2207 -3563 (north),
  -3210 -3279 (northwest, off CA-74), -3472 5265 (south, off the Baja 1000 road). 
- **M3 done (Nov 30):** two rally stages on new twisty gravel roads through the hills (PROPOSAL names): SOUTHWEST STAGE (2.1 km,
  start x -3471 z 2745 off the Baja 400 road) and NORTH STAGE (4.1 km, start x -873 z -5161 off a creek crossing trail), hairpins
  and tight corners, timed with pace notes.
- **M4 done (Nov 30):** the 11 timed courses and 9 stomping grounds are a new Explorer kind on the phone; once found they get a
  lettered dot on the big map (with their line and your best time) and on the GPS, the HUD place line names the one you are on, and
  all 20 are in the Admin teleport list. **"Then the map" is done.** Stage and climb banks widen with the cut or fill (a car that slides off can drive back up).
- **B. Sky and light, first version (Nov 30, PROPOSAL):** own sky dome (blue overhead, horizon haze, sun halo, soft clouds, stars),
  fog in the sky's colour, warm low sun. **Looked over Dec 7 (Chris: "finish this"):** dawn, noon, sunset and night all read right (dawn mirrors sunset; 7 am is still hazy, the change to day); no changes.
- **D. Walt's place, first version (Nov 30, PROPOSAL):** the yard is packed dirt with a weedy edge, a wire fence with a pipe gate at
  the driveway, a windbreak behind the garage and down the west side, shade trees by the front. **Looked over Dec 7:** good by day and dusk; the lot's six floodlights now come on at dusk and go off at dawn (they burned at noon, glow pools and all, whenever the garage had power).
- **E1. Farmsteads lived in (Nov 30, PROPOSAL):** each of the 16 farmsteads has a mailbox at the road, a pickup and/or car parked by the house, and most houses light their windows after dark. **Looked over Dec 7:** mailbox, parked trucks and lit windows all show. Next in E: irrigation gates, birds, ambient sound.
- **E2. Canal gates and birds (Dec 4, PROPOSAL):** a turnout gate into every field along a canal, a check gate across each canal run, blackbird flocks over the fields and vultures circling high (daytime). Sound is on hold (Chris, Dec 4: no placeholders); `worlds/soundSpots.js` only marks where each ambient sound will come from, nothing plays.
- **F1. Packing sheds and hay yards (Dec 4, PROPOSAL):** some farmstead yards are work sites: hay yards (bale stacks, pole barn, loaded flatbed) and, near El Centro, packing sheds (dock, cold room, refrigerated trailers). 
- **F2. The rail line (Dec 4, PROPOSAL):** the real Imperial Valley line from a freight yard north of El Centro, past Walt's on the east (~105 m from the garage), two road crossings with crossbucks and signals, north-west to a buffer stop 2.2 km on. On the map and GPS.
- **F3. The train (Dec 5, PROPOSAL):** a local freight (diesel at each end, 12 cars) shuttles between the yard and the buffer stop past Walt's, stops for you on the track, and works the CA-111 gates and lamps. Silent.
- **Everything on the map from the start (Chris, Nov 30):** every place, track, hill climb, stage and stomping ground shows on the big
  map, the GPS and the compass, named, before you have been there (`MAP_SHOWS_ALL` in `game/compass.js`). Finds are still recorded, so
  turning it off later brings back reveal-as-you-explore with saves intact. Keep it on until Chris says to start hiding things.
- **ChatGPT's Proving Grounds models are in the game (Nov 30):** pit garage rows, team haulers (awnings out, team colours), pop-up
  tents, the stadium and MX grandstands, race control, stadium and paddock lights (`worlds/GlbKit.jsx`: one draw per part). About
  1-1.5 ms a frame at the paddock. **The rest placed (Dec 5):** the start gantry (Proving Grounds start line, its five red lights lit),
  start arches (MX, stadium, every hill climb and rally stage, start and finish, the old sign text on the banner), guardrails and hay
  bales on the climbs and stages, the stadium's K-rails (tinted as before) and catch fence (made see-through and dark in the game: the
  model's panel is solid), the rallycross tire walls (painted top tire kept on every fourth), and the camping field's RVs, camper
  trailers and vans (team colour on the RV / trailer stripe, the van painted all over). Same places as the boxes they replace.
  Cost: racing draws at the camping field 79 -> 95, stadium 39 -> 41, a hill climb 44 -> 48; fps within the load-to-load noise.
- **The Proving Grounds as "DLC 1" (Chris, Dec 5):** the title screen becomes a load-in screen (layout: `docs/keyart/mock_title_layout.jpg`)
  over a painting of Walt's fully upgraded, with a DLC 1 card for the Proving Grounds; its button starts your save at the paddock
  gate (`startStory(true, PDC.spawn)` in `main.jsx`; your car comes along if it can drive). A look only: everything stays unlocked.
  The paintings (done, `f11a48a`), a new logo (three options, Chris picks) and the screens are ChatGPT's Steps 6-8
  (`docs/CHATGPT_HANDOFF.md`); until then a plain button does the same.
- **Fixed (Dec 5): a resumed save lost its car.** A save resumed away from Walt's had its car put back in the garage bay a few seconds
  in: the car's start spot was used up by a first render that was thrown away while a model loaded (`DriveWorld.jsx`, now cleared
  only once the car is on screen).
- **Play-test (Chris):** drive each PG course for a timed lap (the clock starts at the start line; the panel is top centre); the
  hill climb's pace notes; jump the stomping grounds' kickers; find a stomping ground from its road sign; fly (P) to a map hill climb
  and run it (the northwest one took a stock Classic 3:59); run a rally stage (Admin teleport list: "Southwest Stage"); open the
  phone's Explorer and the big map after finding a few.
- **Open for Chris:** how the highways should pass Walt's garage (CA-86 passes west; CA-111 stops south-east of it). If any of your
  staked claims sits on a new stomping ground or hill climb, say so (staked claims live only in your browser). Water crossing depth (below) still open.
- **Leftovers (not now):** PG1 tarp on the gap face, concrete barrier lines, grid boxes; people and racers in the stands and paddock;
  the controller haptics rework; the river crossings on Baja 1000 #140 and Dirt road #155; steps on the rock trail.
- **What to paste to ChatGPT:** `Pull main, read docs/CHATGPT_HANDOFF.md from the top (it is short now), and do the jobs in order,
  one at a time. Run git status first, don't edit Claude's files, show me renders, then commit and push only your own files.`

## Nov 28: fly mode, valley farms, land claims
- **Fly mode:** minimap stays on, M opens the big map, stopping drops you (or your car) where you are. No fall damage (PROPOSAL).
- **Valley farms (took over from Codex):** mixed field shapes, round pivot fields, orchards, pens, tracks, canals, farmsteads, bales. Crop calendar: starts March 1, one game day = one farm week (both PROPOSAL). Other months: Admin > Farm season, or `?month=1..12`.
- **Land claims:** J shows them; stake new ones while flying (see CHATGPT_HANDOFF).
- **Roads and build sites (done):** fields stop at a dirt shoulder along every road; a field a road cuts is two fields; no round field is crossed by a road; farm ground drives like it looks (no silt in crops). Saved land is a gravel build site.
- **Trail warnings (done):** hard sections measured from the ground (water, soft, steep, rock), signs at both ways in, popup while driving up, marks on both maps; calls are per vehicle. Wading limit now = 22 cm + tire radius + lift (was 70 cm for all) (PROPOSAL).
- **Open for Chris:** most deep crossings (76-121 cm) stop EVERY current vehicle, some on race loops. This clashes with "every dirt road drivable by race vehicles". Decide: shallower on race loops (rec), snorkel upgrade, or leave.
- **Play-test:** fly over El Centro in a few months; drive a farm track; stake a claim and drive through its tape.

## START HERE (morning of Nov 28)
Everything below is on `main` and pushed. Tests: **681 pass**; production build clean. Two builders share the repo: **Claude Code** (gameplay, rules, wiring) and **ChatGPT** (art, models, sound, world). Both run `git status` first and commit only their own files.

### What to paste tomorrow
- **To Claude Code** (Sonnet is enough for job 1): `Read docs/RESUME_HERE.md "START HERE" and do Claude's next job 1. Check git status first.`
- **To ChatGPT:** `Pull main, read the "START HERE" section at the top of docs/CHATGPT_HANDOFF.md, and do the jobs in order, one at a time. Run git status first, don't edit Claude's files, show me renders, then commit and push only your own files.`

### Done Nov 26-27 (all pushed)
- **Meshy drop in the game:** 8 customer trucks, 8 people (Dusty, Al, Rosa, two reserved workers, strangers), desert racer tires, the 12 Stage 2 upgrades now fit the Classic, 12 spray-can colours that also paint rims and seats.
- **People move:** idle, and a talking motion when you stand within 2.5 m. Walk and work motions are broken (bad rig weights), so they are not used.
- **Lift kits and bigger tires:** 2-inch and 4-inch kits; 31- and 33-inch tire sets that sit wider. 31s need the 2-inch kit, 33s the 4-inch. Lift raises ground clearance and makes the car tip sooner (33s roll on dirt at about 40 mph in a hard turn). Fit with the jack.
- **Classifieds trucks:** the phone's Classifieds posts 0-2 of four pickups a day; bought ones are driven to Walt's yard in about 6 game hours; walk up, E, drive (own wheels spin and steer).
- **Logos removed** (no real brands): Dusty's jacket, a pickup's grille badge, the Classic's hubcaps and hood badge.
- **ChatGPT art:** separate wheels on 13 vehicles (`VEH_M_*_Drive.glb`), 3 bug kit parts (front tube bumper, rear cage, race seat; not in the shops yet), shop sounds, the dark Classic front arches.
- **Repo:** raw art in `assets/` (2 GB, some files over GitHub's limit) is now ignored by git. **Back up `assets/` yourself** (drive or cloud): it is not on GitHub.

### Chris: please play and give feel notes (none of this is checked by hand yet)
1. Lift kit + 33s: buy, fit with the jack, drive hard on dirt and rocks. Too tippy? Too slow on climbs?
2. Buy a Classifieds truck for real (not in a dev session): delivery, getting in, driving, loading cargo in the bed.
3. Shop sounds: volume and feel (K mutes).
4. People: does the idle / talk motion look OK up close?
5. Spray cans on rims and seats.
6. Physics, ground per wheel: put two wheels on the road and two off it, brake and launch. Press F9 to see each wheel's ground. Does the ground it reports match what you see? (Grass near CA-111 reads as loose sand.)
7. Physics, wheel spin: full throttle on sand and dirt (is the tail catchable?), hard straight braking (lock and skid), braking while steering (should still turn), handbrake turns, climbing in soft ground. Too slippery, too tame, or right?

### Chris: decisions waiting on you
- **Dark pickup's door:** keep it hanging open (the cheap rough truck) or have ChatGPT close it?
- **Names for the two hireable workers** (needed before the hiring app).
- **Meshy:** remake the blue-coveralls worker in an A-pose (arms away from the body, hands out of pockets, feet apart). One model first; it fixes walk/work.
- **Meshy:** models still missing for Pastor Dale, Deputy Ruiz and the Hollises.

### Physics plan (Nov 28)
**Physics is Claude's job (Chris, Nov 28).** Active task: `docs/vehicle-physics/BAJA_PHYSICS_MECHANICS_HANDOFF.md`; results: `docs/vehicle-physics/PHYSICS_TEST_RESULTS.md`. Milestones 1 (test facility + F9 telemetry panel) 3 (ground under each wheel) and 4 (wheel spin and lock-up) done Nov 28. Next (Claude's rec): drive it first, then milestone 5 (better tire curve). The physics spec is saved at `docs/vehicle-physics/VEHICLE_PHYSICS_ENGINEERING.md`. Claude's Section 37 audit, 7-step plan and 5 questions are in [PHYSICS_AUDIT](./vehicle-physics/PHYSICS_AUDIT.md). Chris answered the 5 questions on Nov 28 (recorded in the audit). Say "go" to start milestone 5 after your feel notes (Opus, high effort).

### Claude's next jobs (in order, PROPOSAL)
1. **Add the 3 bug kit parts to the shops** (front tube bumper, rear cage, race seat) so they can be bought and fitted. Sonnet.
2. **Cargo in the Classifieds trucks' beds:** crates use the old '84 pickup's spots; check and fix per truck. Sonnet.
3. **Worker hiring** app for the two workers (needs Chris's names). Sonnet.
4. **Wire ChatGPT's other 9 `_Drive` vehicles:** race trucks and dune buggy for racing, tow rigs, trail rigs, the two bugs (Classifieds or races). Opus.
5. **Regearing part** so 33s can climb ledges (taller tires push less at the wheel). Opus.

### ChatGPT's next jobs
See the "START HERE" section at the top of [CHATGPT_HANDOFF](./CHATGPT_HANDOFF.md).

## Work log, Nov 26-27 (details; newest near the top)
- **People (Nov 26):** `assets/pipeline/export_people.py` -> `PERSON_M_*.glb` (no skeletons, static). Casting table `game/people.js` (PROPOSAL): Dusty (behind the store counter, away while the belt job is open), Al (office porch), Rosa; worker1/worker2 reserved for the two permanent hires (NOT hireable yet, no names: Chris names them); misc = young man, trekker, hi-vis. Pastor Dale, Deputy Ruiz, the Hollises keep the old stand-in until Chris adds models. Not used: T-pose man (needs a rig), first-person hands.
- **Spray cans (Nov 26):** 12 cans, one per customizer palette colour (`finishJobs.js` CANS), sold in the phone/PC supplies and off-road stores (Dusty still stocks white + black). A can also sprays the **rims** (aftermarket rims only; stock hubcaps refuse) and the **seats**: hold to blend to the can colour over one coat, all four rims / all seats together, no grind step (PROPOSAL). Saved at `home.tint[vehId]`, drawn by BuildModel.
- **Stage 2 parts on the Classic (Nov 26):** the 12 parts that only fit the Stage 2 body (cut/wide fenders, short hood, open rear deck, tube bumper, rear cage, rockers, trail shocks, 4 carbon) now also fit `classic` with the same GLB and `offset.classic = [0,-0.14,0]` (the Stage 2 body is the Classic raised exactly 0.14 m). So the game's bug can buy and fit them. Still not in the game: Stage 2 body itself, lift, tire size, dash/steering-wheel colours.
- **Classifieds trucks (Nov 27):** ChatGPT's four `VEH_M_*_Drive.glb` pickups (own wheel meshes) are buyable trucks: `game/classifiedCars.js` (names, prices, handling all PROPOSAL, no real makes; hubs from ChatGPT's table; DarkRustPickup shifted 18 cm so its hubs straddle x = 0). The phone's Classifieds posts 0-2 a day (`web.js` classifieds `cars`), a bought one is driven to Walt's yard in 6 game hours (`orders.js` carArrives, first clear spot near garage-local (6, 21)), then E gets in and it drives like the '84 pickup (`Truck.jsx` MeshyTruck, wheels spin and steer via the drive rig). The dark one's driver door is modelled open (Chris to decide). Cargo crates use the '84 pickup's bed spots (not checked per truck).
- **Lift kits + bigger tires (Nov 27):** new `lift` slot with a 2-inch and a 4-inch lift kit (procedural orange blocks at each hub, `ProcParts.jsx` LIFT_Kit; loose kits `KIT_LIFT_2in/4in` from `assets/pipeline/export_lift_kits.py`). New tire sets `tire-desert-31`, `tire-desert-33`, `tire-deep-33` (catalog `scale`). Clearance rules in `rules/clearance.js`: 31s need the 2-inch kit, 33s the 4-inch; you can't take the kit off (or swap to a smaller one) under big tires (`workshop.js` clearanceWhy). Lift raises ground clearance and the CG (tips sooner). Fit by hand with the jack; the suspension store stocks the kits. All numbers PROPOSAL. **Drive test (Nov 27, headless sim with the game's steering):** a kit raises 85% of the weight, taller tires all of it; big sets sit wider (catalog `widen`: 31s 3 cm, 33s 8 cm per side, Chris's pick). Now 33s + 4-inch roll on dirt at about 40 mph at half lock (27 mph before the wider stance); 31s + 2-inch at about 45 mph; stock size never. Lifted Bugs clear a 40 cm ridge the stock one grounds on, but 33s at half throttle stall on it (taller gear: less push at the wheel).
- **People animation (Nov 26):** ChatGPT rigged the eight `PERSON_M_*` (aad007c). `worlds/Person.jsx` plays **idle**, and **talk** within 2.5 m (PROPOSAL). `walk` and `work` clips are NOT used: bad skin weights (details in CHATGPT_HANDOFF).
- **White baja bug kit (Nov 26):** `assets/meshy/white_baja_bug_split_parts.glb` is an exploded sheet of 22 loose pieces (Meshy split). `assets/pipeline/export_bugkit.py` -> `TIRE_DesertRacer.glb` (wheel part4, rim cut off so every game rim fits): wheel set `tire-desert` "Desert racer" on all bug bodies, sold in the web shop like the other tires (grip numbers PROPOSAL). Still usable from the kit: front tube bumper + skid (part11), rear tube cage + plate (part10), bucket race seat (part15). Rest are fragments. The assembled `white_baja_bug_class_.glb` (5.4M tris, sponsor decals to check) is not used yet.
- **Meshy drop (Nov 26):** raw downloads in `assets/meshy/` (not committed); `assets/pipeline/export_meshy.py` makes `VEH_M_*.glb` (7-90k tris, wheels fused, our own names). Done: 8 trucks are customer rides (`game/custRides.js` `file`). Next: vehicles on the phone Classifieds (parked only until wheels are separate). Saved for racing: dune buggy, two race trucks. Not used yet: green jeep (government-style badge to paint out), workbenches, tool chests, toolboxes, crates, lift stacker, well, cash bag.

## Older notes (Nov 22-27; some are out of date)
Background: [README](./README.md) (which doc is current, which is history) and [CANON](./CANON.md) (locked, never invent lore). Labels: **PROPOSAL** = design guess.

## How we work now
- **The game is simulation-forward (Chris, Nov 22).** No click-and-choose for anything the player does to a vehicle: tires off rims, grinding rust, painting, buffing, hosing dirt off, fitting parts, servicing are all hands-on jobs with tools. Admin and the build-mode swatches are dev tools and are hidden at launch.
- **One branch: `main`.** Commit and push small, often. Only commit in this repo (`projectbaja`); never in `salvageroad` (it is a read-only reference, merge finished, see [SALVAGE_MERGE_PLAN](./SALVAGE_MERGE_PLAN.md)).
- **Two builders at once: Claude Code and ChatGPT.** Before editing, run `git status`: files that show as modified and are not yours belong to the other builder, so leave them alone. Whenever something is for ChatGPT, add it to [CHATGPT_HANDOFF](./CHATGPT_HANDOFF.md) (standing rule).
- Chris plays and judges how it feels. All physics, wear and world numbers are estimates (labelled in code and docs) to tune by feel.
- Dev server: `npx vite --port 3000` in `viewer/bug_viewer`. Tests: `npm test` (681 pass, Nov 27). `npm run build` fails on a locked `dist/review` folder (EPERM): build to a temp folder instead. Build check: `npx vite build --outDir <tmp> --emptyOutDir`.

## Where things stand (Nov 22)
All pushed to `main`. Details and numbers are in [REPAIR_AND_WORLD_PLAN](./REPAIR_AND_WORLD_PLAN.md) (the running record) and [PERFORMANCE_WORK](./PERFORMANCE_WORK.md).

- **Driving:** one rigid-body car (`src/rigid.js`): spring-damper wheels, friction-circle tires, engine with gears and heat, open/LSD/locker diff, tire pressure, handling profiles (`handlingProfiles.js`; the old loose balance is saved as `DRIFT_BASELINE` for a future drift car), long-travel suspension for upgraded builds, wet brakes, wading, river current, deep water drowns the engine. Controller support, speed FOV, eased steering wheel.
- **Wear and service:** `src/wear.js`: shocks, tires, alignment, engine wear slowly (quarter rate until dialled in); clues while driving, hold T to look the car over or service with the wrench / jack, workbench service, parts that change wear rates.
- **World features** (`worlds/offroadFeatures.js`, `wildFeatures.js`, `WildScenery.jsx`): whoops, low table-top jumps, berms, dirt tracks, strips beside highways, creek crossings, rivers (flowing look), forest trails, hill climbs, plank bridges, about 9,000 trees. Dust, tire ruts, landing and bottom-out feedback.
- **Mechanic loop:** tools in hand (wrench, jack), tool-gated removal, hold-click fit/remove, fiberglass panels flat white until painted, the fiberglass front clip, El Cajon as a restorable and drivable second vehicle.
- **Admin (phone):** a grid of vehicle and tool tiles; spawn a whole vehicle where you stand, parts, items, props, teleport to any city or spot with a vehicle, races, cheats. Archive of everything in the game. Hide it before any public build.
- **Perf:** draw cap (650 m), terrain streaming in slices, FPS counter (`PerfHud`); Chris sees about 30 FPS on his machine: the next perf pass needs his numbers.
- **Sound:** a first procedural pass (`src/audio.js`, K mutes, 50% default). Real recordings are better; see the handoff.
- **Big map (`?realmap`):** real border slice, real highways, junction signs, rest areas, gas stations. See [WORLD_MAP](./WORLD_MAP.md) and [ROAD_WORK_BACKLOG](./ROAD_WORK_BACKLOG.md). Road crossings, river crossings and driveways into places are ChatGPT's current job (Nov 22).

## NEXT BIG IDEA (Chris, Nov 27): benches and crafting
The build menu becomes benches you physically build (sawhorses, workbench, grinder, welding table, table saw, tube bender); storage goes anywhere; the starting garage gets dialed back; materials are bought, scrapped or found. Full plan: [CRAFTING_PLAN](./CRAFTING_PLAN.md). Chris picked all four recs (Nov 27): Walt's machines there but broken (B), physical material stacks, four materials, machines bought with benches you build. The phone now stays one size on every app (done Nov 27).
- **Phase 1, blueprints built by hand: built (Nov 27).** Tire shelving, supply shelving and the parts rack are blueprints now (`game/blueprints.js` rules + tests, `game/bpWork.js`). Build menu: "Place blueprint" (free) or "Buy ready-made". The blueprint stands as an amber hologram; E at it puts in the wood and scrap you have; hold left click with the wrench works it through three stages, and the real rack rises out of the floor as you go. Work only goes as far as the materials put in. Taking a blueprint or a hand-built rack down gives the materials back (canon #024). The workbench no longer makes racks. Materials are still the tally here; physical stacks come in Phase 4. Verified in the browser: place, feed, half-build, finish, it holds tires, take down refunds 3 wood + 4 scrap.
- **Walk-in stores, started (Nov 26).** Chris: stores should be walk-in and hands-on, Dusty's first. Piece 1 built: Dusty's is a real building with a doorway, window, shelves, cooler and a counter (`worlds/DustyStore.jsx`, sizes in `worlds/dustyLayout.js`, collision in `siteData.js`); E at the counter opens the same buy/sell menu. Next, piece 2: pick goods off the shelves and ring them up at the counter. The other stores come after. Sizes and layout are PROPOSALs.
- **Dusty's piece 2 (Nov 26): shopping by hand.** Take goods off the shelf (E or left click), E at the counter rings up everything unpaid; right click puts back; leaving unpaid returns it. With nothing to pay, E at the counter opens selling + car wash (the click-to-buy list is gone). Next: the other roadside shops and town buildings, one at a time. Shelf arrangement and these rules are PROPOSALs.
- **Several customers at once (Nov 26, garage plan step 1): built.** `game.jobs` is a list (was one `game.job`; old saves move over, `game/custQueue.js` + tests). Up to 2 wait at level 0 (bays + 1 + parking upgrades, PROPOSAL); each car parks in its own stall with its owner (CustomerPerson) standing at the back. Phone Jobs lists them all. Also fixed: a new game now resets the clock, uids and fuel flag (a comment had swallowed them). Names and person models are not matched yet. Next: step 2, cars drive in and out.
- **Customer vehicles (Nov 26, Chris: more than trucks, add dirt bikes and motorcycles).** Scratch models in `worlds/CustomerRides.jsx`: sedan, van, dirt bike, street motorcycle (plus the old pickup). Rolled per visit, never tied to a person (`game/custRides.js` + tests); bikes only for battery, bulb, tire plug, oil, tune. Mix and shapes are PROPOSALs. Rideable dirt bikes for the player are NOT built (needs its own physics, later).
- **Nov 26 asset drop, first models in.** Real dirt bike (`VEH_DirtBike`, plastics take the job colour), a 1970s-style blue pickup as a new customer ride (`VEH_OldPickup`, ride id `oldpickup`), a dumpster by the scrap tire pile and two stacks of old truck tires + a loose truck wheel by the side bay (`game/yardDressing.js`, bump circles in `propObstacles`). Converter: `assets/pipeline/export_nov26_drop.py`. Still to use: dry grass (`assets/grass/Grass.abc`, needs colours + cutting down), city kit roads/lamps/bridge (later), the heavy BIKEMODEL bike. Waiting on Chris: trophy truck re-export from SketchUp, the empty prerunner .obj, and where each pack came from (licences). Raw source files in `assets/` are NOT committed.
- Nov 26, ground cover and trees (PROPOSAL look): the Imperial/Mexicali valley is now farmland (crop fields, ditch-bank weeds, uneven windbreak tree rows you can hit); the desert has bunchgrass in patches, greener in washes, road ditches and tree shade. Rules in src/worlds/groundCover.js (pure, tested), live binding in src/worlds/cover.js, grass models public/models/ENV_Grass.glb (assets/pipeline/export_grass.py). Valley outline is hand-traced and approximate. Fields start about 60 m from the garage. Costs about 5 fps in open country on Chris's PC. Not done yet: grass and trees for the rest of the map (coast, mountains, Baja).
- **Inventory grouping (Nov 26):** matching things share one line with a count (`game/invGroups.js`).
- **Next (planned, not built):** customer cars, crew and a desert prep service: `docs/GARAGE_BUSINESS_PLAN.md`.
- **Carry space (Nov 26, Chris: generous room in everything).** Size units (small 1, medium 2, large 3, huge 4). Pack 4 -> 30 and now takes medium things (anything bigger than small goes to free hands first); gear locker +10. Bug cab 30, roof rack 30. El Cajon cab 16 (up to large) + bed 60; pickup cab 16 + bed 80. Roof draws 2 layers, beds 3 (`game/cargoStack.js`); the rest is stored but not drawn. Numbers are PROPOSALs.
- **Phase 2, materials: built (Nov 26).** Four materials now (`game/materials.js` + tests: wood, scrap metal, steel, fasteners). Hold the angle grinder at Walt's workbench (power on): 2 scrap become 1 steel. Hold left click on junk with the right tool to take it apart (crate + wrench = 3 wood + 2 fasteners; oil drum + grinder = 3 scrap) (`game/matWork.js`); the "Break it up" button is gone. Fasteners also come from the dead fridge (4), toolboxes (2-4), drawers (1-3), Dusty's (box of 4, $8) and the supply site (box of 10, $18). Racks need 3-4 fasteners too; shock hoops take 5 steel (was 10 scrap). The supply site and Dusty's sell real steel. All amounts, times and prices are PROPOSALs. The angle grinder is bought ($85, phone Parts Online or off-road stores).
- **Next: Phase 3** (stations one by one: sawhorses first, then the workbench, welding table, grinder station, table saw, tube bender).

## Nov 27 plan (Chris): materials, crafting and a phone that feels like the internet
Chris's words: start with few racks and craft more from scrap metal and wood; wood from the junk you clear and from Dusty's (both); things to pick up by the road and in the forests; more room in your vehicle; scrap and other materials scarce, bought in a store or as junk from sellers online; the phone's Internet should feel like browsing the web, GTA-phone style, with separate sites: a car forum / car-selling app, an auto parts store, a materials store, different sellers. Build order, one piece at a time (PROPOSAL numbers throughout):
1. **Wood + crafted racks + a leaner start: built (Nov 27).** `game.mats.wood` beside scrap. The workbench makes racks (tire shelving, supply shelving, parts rack) from scrap and wood; a made rack goes into Stored and is placed from build mode (B). A new game starts with one tire shelf and one supply shelf, no free LED bar, mud flaps or bumper pods, no cash in the tool chest, an empty engine stand instead of the spare engine. Old saves keep what they have. Also: one oil drum, not two. The old crate, held at the bench, breaks into 3 wood. Racks cost 3-4 scrap + 3-4 wood (PROPOSAL); a new game has about 7 scrap (yard scrap pile + dead fridge) and 3 wood (the crate), so one rack. Buying a ready rack in build mode still works. Build mode stays locked until the junk inside is cleared (as before). Known quirk (older): a shelf aimed at the shop's west wall snaps to the office side and is refused.
2. **Finds in the world: built (Nov 27)** (`game/matFinds.js`). Bundles of planks or scrap lie at about half the roadside stops (1-2 pieces) and on the verge of every forest trail (one or two bundles of 2-3, mostly wood): 55 finds on the big map, 86 wood and 27 scrap in all. E or click picks one up straight onto your materials. Put down once per save (`home.matV`), old saves too. Dusty sells lumber (2 planks, $14) and steel offcuts (2 pieces, $22). Junkyards and barns already sell old crates ($8), which break into 3 wood at the bench. All PROPOSAL numbers.
3. **More room in the vehicle: built (Nov 27).** The Bug's cab counts the back seat now (4 -> 6), its roof rack 6 -> 8; the trucks' cabs 3 -> 4, the El Cajon's bed 12 -> 16, the '84 pickup's bed 16 -> 20. Materials take no space (they are a tally). The pack stays at 4. PROPOSAL numbers.
4. **The phone browser: built (Nov 27)** (`game/web.js` rules, `game/webShop.js` buying, `game/BrowserApp.jsx`). Internet opens a browser: address bar, back, home, a page of bookmarks. Parts Online (the old parts app inside it), Building & Steel Supply (lumber 5/12 and steel 5/12 bundles, $10 delivery, to Walt's door), Classifieds (3-4 junk lots and 3-4 used parts at 45-70% of new, sellers in real towns, a new board every game day, bought posts disappear; lots dropped at Walt's door for $15, parts boxed at the pickup), Honest Al's (the old Car sales list). Cars on the classifieds wait for more car models. Was: a home page of sites. Auto parts store (today's Parts online), a materials store (scrap, wood), a classifieds board of cars and junk lots from different sellers around the real towns (the listings change), Al's lot. Site and seller names: PROPOSAL until Chris names them (no invented lore).
5. Then back to the service visit (step 4 below).

## CURRENT FOCUS (Nov 26): the new-game opening and living service visits
Chris refocused on everything from the start of a new game. The winch waits. His picks: **customers drive onto the lift while you wave them on; the Bug gets its own side bay (wider garage); the tire cleanup blocks opening, junk tires pay cash, some tires are still good.**
Build order, one at a time:
1. **Tire cleanup: built** (`game/yardTires.js`). 16 tires in small heaps against and near the building, as a shop left alone for a year (Chris: not strewn over the yard); 11 bald, 5 worth keeping, one of those holed. Bald ones go on the scrap pile beside the lot ($4, PROPOSAL); the others go on a tire rack. OPEN stays off until all are dealt with. The four old shelf tires are gone from a new game; the Bug's own wheels stay on its shelf. Older saves are unchanged. Needs Chris's feel notes.
2. **Minimal starting stock: built Nov 27** (see the Nov 27 plan above; the cartons on the supply shelf are real bin items, so they stay). Chris said "your rec" (Nov 26) to the 16-item list. Not built yet: cut the free LED bar, mud flaps and bumper pods; the $44 tool chest cash; the spare engine (keep its stand); one oil drum and the crate; one tire shelf; the fake cartons on the parts shelves. Keep the toolbox $40, the plug kit, the engine block, the jerry can, the compressor, bench, pegboard, lift and the parts shelves.
3. **Side bay: built** (`worlds/sideBay.js`, drawn by `SideBay` in `Sites.jsx`). A lean-to on the shop's east wall (x 7..13, z -6..6, roof 4.6 to 3.6 m) with its own roll-up opening to the yard; the back corner of the shop's east wall (openings segment R0) is a permanent walk-through. The Bug stands in it (`BUG_BAY`), her engine behind her and her seats along the outer wall. The lift is free. Old saves: a Bug still on the lift moves into the bay once (`ensureBugBay`); its loose parts stay where they were. The water tank moved east to (19.6, -8.6) and the planned drive round the east side for garage levels 1-3 moved to x 13.8..17.4. PROPOSAL sizes; needs Chris to walk it.
4. The visit: the car drives in off the road, onto the lift, and drives away.
5. Hands-on service jobs (oil first, then tire and belt).
6. People: walking, talking, waiting.
7. Garage atmosphere.

## Nov 27: Codex's garage-tier work reviewed and committed; the office finished
- Codex (ChatGPT) ran out mid-job. Its back-shop tier work is committed (73b91ae): service counter -> chassis setup -> race control, storage signs, Walt's bench moves to the back shop with what is on it. Claude removed invented story from its side-bay family board (only the Bug photo stays) and moved the rack signs off the posts.
- The office (Codex's next item) is done by Claude: one counter (Walt's), one stair (Walt's, into the team room through a doorway off his loft), plus two walking bugs fixed. Details in CHATGPT_HANDOFF "Office and stairs".
- **Chris's new idea (Nov 27), for step 2:** start with fewer racks, and let the player build more by crafting them from scrap metal, wood and the like (minor crafting). `home.js RECIPES` / `fabricate` (the workbench) already makes shock hoops from scrap, so racks would be new recipes there. Not built yet.

## START HERE (Nov 23)
Chris stopped for the night on Nov 22 after the getting-stuck build (commit `f2985d8`). Everything below is built, tested and pushed, but **none of it has been checked in the game yet**. No screenshot was possible (the headless browser freezes once the big map starts). First job tomorrow: Chris plays through the list, then Claude tunes.

**Built Nov 22, to check in the game:**
1. **Shops restock**: what you buy at a roadside shop comes back after 72 game hours (`game/shopStock.js`).
2. **Carry it or have it delivered**: every road-shop item has a "Deliver $X" button (price + 15% fee, hours by distance) to Walt's pickup area (`game/roadShop.js`).
3. **Units**: Settings has mph / km/h and °F / °C (`game/units.js`).
4. **Race towns**: start and finish towns on the race signs, the map and the discoveries (`worlds/raceCourses.js`).
5. **Finish work**: grinder, buffer, hose and spray cans for sale (Dusty's, off-road stores, junkyards, barns); spray cans run dry (shows "% left"); hitting rocks and cacti chips the paint on that corner (left/right side is a guess: check it); front and rear aprons can be ground and painted.
6. **Field kit**: 12 V tire pump plugs a flat (needs a plug kit) and fills tires anywhere.
7. **Phone Contacts app**: Dusty's store, Off-road parts, Tow truck. The tow brings you and the car to Walt's from anywhere: a fee plus distance, takes game hours (`game/tow.js`). Dusty's and Off-road "Call" open Internet ordering for now.
8. **Getting stuck** (`src/bogDown.js`, `src/worlds/softGround.js`, `game/recoveryWork.js`): silt (pale powder: open flats, a ring round the dry lakebed) and soft sand (deep washes, dune hearts); never near Walt's. Crawl or spin the wheels and you sink (the car sits lower, HUD says SOFT GROUND / BOGGING DOWN / STUCK); speed (~25 mph silt, ~20 soft sand) and aired-down tires float you. Out with a **shovel** ($25, hold-click each wheel 5 s) or **traction boards** ($95, lay at a wheel, drive out, walk back for them), or the tow. Y no longer frees a bogged car. Questions for Chris: can you see the silt? Too easy or too hard to get stuck? Does digging out feel right?

9. **Jerry can** (Nov 23): holds 20 L. Hold it, press E at a pump to fill it (80 cents a litre), hold left click on the car to pour it in the tank (`game/fuelCan.js`). Sold at Dusty's and gas marts ($12). Check it in the game.

**Next build: the winch** (Opus 5.5, high effort: physics). Chris: winches grab onto trees near you (`world.trunks(x, z)` already lists nearby trunks). Decide first: a **winch bolted to the car** (an installed part, powered by the car) or a **hand winch / come-along** you carry and crank? After that: tow strap between two vehicles.

**Waiting on Chris:** what Dusty's and the off-road shop should say or do when you call them (no lore invented, so they open ordering for now); the winch choice above; feel notes from playing.

**With ChatGPT** (in [CHATGPT_HANDOFF](./CHATGPT_HANDOFF.md)): paintable bumpers and a separate roof mesh; silt sections on trails, a silt ground texture, shovel and board models.

**Older backlog:** walk-in shop interiors, body work (dents, filler), towing with a strap / drivable tow truck, bumpers and roof finish once the model pieces exist, rain exposure (no weather system yet).

## Right now (Nov 22, late)
Chris paused the garage/office expansion (levels 1-3 of garage and office are built; living, mechanics, fuel room are not) to go back to **gameplay: the garage business, building and finding vehicles, and the story in levels 0 and 1**. See [EXPANSION_PLAN](./EXPANSION_PLAN.md) "Status, Nov 22".

## Next (in order, Chris's call)
1. Test the new handling, suspension and table tops by feel; tune.
2. **Lower the dirt roads just below the highway asphalt** so unpaved "flatish" roads sit in a natural shallow cut (jumps at crossings are fine); not on bump sections, jumps or turns. **Assigned to ChatGPT** (it owns `highways.js`; spec is item 0 in [CHATGPT_HANDOFF](./CHATGPT_HANDOFF.md)).
3. Performance on Chris's machine (about 30 FPS): thin trees and roadside strips if needed.
4. **Paint, rust and clean-up as hands-on jobs** (spec: [SYSTEMS_BLUEPRINT](./SYSTEMS_BLUEPRINT.md) section 6). Full tool and job checklist, including towing: [TOOLS_AND_JOBS](./TOOLS_AND_JOBS.md). Rules are built and tested (`src/rules/finish.js`: per-panel rust, paint coverage, gloss, dirt; grind, paint, buff, hose, weather, chip). Built (Nov 22): grinder, 5 spray cans, buffer and hose are held tools (Admin > Quick sets > Finish tools) that hold-click the aimed **fiberglass** panel; state saved per vehicle and panel (`home.finish`, `src/finishJobs.js`, `game/finishWork.js`). Steel body panels (doors, hood, engine lid, fenders) work too: they start painted, grinding takes them to bare steel, bare steel rusts as game hours pass, driving adds dirt (`game/finishTick.js`). The hose is now "Hose / power sprayer". Done Nov 22: spray cans run dry (four coats each) and all finish tools are for sale. Chips from hits done (rocks, cacti; hood, aprons, fenders). Front and rear aprons are finishable. Not yet (bumpers are chrome trim and the roof is not a separate model piece): rain exposure, real tool art, other body parts (bumpers, roof). Tires off rims comes after. The build-mode paint swatch is only a dev stand-in.
6. Older plan (Nov 8, still unverified item by item): see [GAMEPLAN](./GAMEPLAN.md) and [PROGRESS_TRACKER](./PROGRESS_TRACKER.md) (history). Cloud saves (Clerk + Vercel) stay last.

7. **Field kit and getting stuck** (Nov 22): tow truck in the phone's Contacts, 12 V pump + plug kit, and now silt beds / soft sand that bog a slow car (`src/bogDown.js`, `src/worlds/softGround.js`, `game/recoveryWork.js`) with a shovel and traction boards to get out. Next: winch that anchors to a tree (Chris: winches grab trees), then tow strap. Numbers are PROPOSAL: tune by feel.

## Open questions for Chris (still open as far as we know)
- Explorer: should unfound places show real names or "???".
- Is Phase 2+ open; lock cabin/boat into canon; does Al sell trailers; are the El Cajon and Dusty's gift canon (**CANON? not locked**).
- Prices in the shop are placeholders.

## Known rough edges
- Bridges have no solid rails (you can drive off the side); water ripples are cosmetic.
- Full-lock turns at high speed still roll the Bug and trucks (tall body, not the tires).
- Terrain mesh is 2.5 m at best, so whoops (7-19 m) look faceted (in the handoff for ChatGPT).
- Not tested by hand yet: long-travel soak, handling profiles, wet brakes, drowning, bridges, service by hand.
- Pre-existing: nearly-black truck material.
