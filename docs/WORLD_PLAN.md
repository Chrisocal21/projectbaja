# World plan: lovable, livable, recognizable

**Chris (Nov 28, 2026):** "we need to take our world up a notch, make it feel lovable and livable and recognizable. Let's work on this topic as much as possible without detouring a lot." Codex is out for the week, so Claude does this work with Chris.

**Focus:** one stretch first, **Walt's garage to El Centro** (about 700 m). Make it excellent, then spread the same kit outward.

**Stay on topic:** anything off this topic (water depth decision, shop kit parts, physics) waits unless Chris asks.

## What the three words mean
- **Recognizable:** you know you are in El Centro, and you can find your way without the map.
- **Livable:** people clearly live and work here today.
- **Lovable:** small things worth stopping for.

## First look (Nov 28): what feels fake or empty
Seen in screenshots from the garage to El Centro. Causes are not yet investigated.

### Looks broken
1. Solid black sign boards beside grandpa's driveway.
2. A boulder that looks to be floating beside the driveway.
3. Dots hanging in the sky along the horizon.
4. The ground ends in white at the far edge when seen from the air.

### Missing
5. **No El Centro.** The HUD names it, but there is only a crossroads in fields. (Centre: x -49, z 699.)
6. No signs of life: no homes near the road, parked vehicles, mailboxes, yard fences or moving things.
7. The sky is a flat pale blank in daytime: little colour or depth.

### Looks fake
8. Walt's garage sits on a pale circle that looks stamped onto the fields.
9. Many dirt trails cross the farmland at odd angles; crossroads are dark square patches.
10. Farm buildings, trees and props are plain blocks.

## Build order (PROPOSAL; one at a time, screenshot each, then Chris says go)
- **A. Fix what looks broken** (1-4).
- **B. Sky and light:** colour in the day sky, soft clouds, haze toward the mountains, warm mornings and evenings. First version built Nov 30 (PROPOSAL, `worlds/skyLook.js`, `DayNightSky.jsx`): our own sky dome (deep blue overhead, pale dusty haze at the horizon, a white halo round a high sun and a big orange one round a low sun, the sun disc, soft drifting clouds lit on the sun side, stars at night); the fog takes the sky's horizon colour where you look, so far hills fade into the sky; a low sun is weaker and orange, with warm sky light.
- **C. El Centro, first version:** a main street with storefronts, blocks of homes with yards, a water tower with the town name, street lights where people are. Check real references first. No real business names. First version done (below).
- **D. Walt's place:** replace the stamped circle with a real yard: edges, driveway, fence line, trees. First version built Nov 30 (PROPOSAL, `worlds/waltsYard.js`, `WaltsYard.jsx`, real map): the yard is packed dirt going weedy in a ragged band along its edge (it was a circle of dirt on a square of sand); a post-and-wire fence right round it (solid) with an open pipe gate where the driveway goes out (and wherever a road would cross); a windbreak of tall trees behind the garage and down the west side toward the highway; three shade trees by the front. Nothing on the property (the build grid) or the customer lot.
- **E. Signs of life:** parked vehicles (El Centro: done, Nov 29; few on purpose, no people on the sidewalks), mailboxes, fences, irrigation gates, lit windows at night, birds, ambient sound. E1, farmsteads lived in (Nov 30, PROPOSAL, `worlds/farmYards.js`, `FarmScenery.jsx`): every farmstead has a mailbox by the road at the way in, one or two everyday vehicles parked by the house (a faded white or a dull red pickup, a tan car, or both; low-poly, no makes, solid), and in four yards of five the house windows and porch light glow after dark (El Centro's glow). E2, canal gates and birds (Dec 4, PROPOSAL): every field beside a canal has a turnout (a concrete headwall, steel slide gate, threaded stem and red handwheel; `FarmScenery.jsx` `canalGates`), each canal run has a check gate across it near its start (solid); flocks of small dark birds wheel low over the farmland and turkey vultures circle high everywhere, by day only, each flock tied to its own patch of ground (`worlds/birds.js`, `Birds.jsx`). Sound is ON HOLD (Chris, Dec 4: no sounds, no placeholders): E3 only marks where each ambient sound will come from (`worlds/soundSpots.js`: workshop, farmyards, canal water, flocks, highways, town, race track, shacks; crickets on the valley floor at night and desert wind as areas). Data only, nothing plays.
- **F. Landmarks:** check the southern skyline against real references; border fence, rail line, packing sheds, hay yards. Chris (Nov 29): landmarks come soon, and ball fields (baseball, football or soccer) belong round most towns as standard structures, like El Centro's school fields: make them a reusable piece any town can place, not a one-off.
  F1, packing sheds and hay yards (Dec 4, PROPOSAL, `worlds/farmYards.js` `yardUse` / `WORK`, shapes in `FarmScenery.jsx`): some farmstead yards are work sites instead of homes, same yard and ground so no field moves. About one yard in seven is a hay yard (four long stacks of big bales, a pole barn full of hay, a loaded flatbed, a tractor); road-facing yards within 2.6 km of El Centro can be packing sheds (a long open shed on a loading dock with a cold room at one end, refrigerated trailers backed up to it, produce bins). Today's map: one of each (packing shed on CA-86 north-west of Walt's, hay yard south-west of El Centro). Open: the rail line (below).
  F2, the rail line (Dec 4, PROPOSAL, Chris: "your rec"; `worlds/railLine.js` route + tests, `Rail.jsx`, the bed in `county.js` `RAIL` / `railBed`): the real Imperial Valley main line (Natural Earth railroads 21012 / 20919, public domain, projected like the highways) from a small freight yard just north of El Centro (two sidings with boxcars and covered hoppers) up the real side of CA-86, then swung east round Walt's (about 60 m past the yard fence, 105 m from the garage; the real data ran through the yard), across the county gravel road (crossbucks) and the CA-111 loop (signal masts with lamps, gates up), and north-west to a buffer stop 2.2 km past Walt's. Stone bed, ties and rails; the bed is part of the ground (wheels ride up onto it, gravel), it sinks into the road at each crossing. Fields, trees and buildings keep 9 m off it. Curves no tighter than 150 m. No creek or water crossing touched. A field wrapped right round Walt's yard was being thrown away once the rail made its block smaller: fixed in `landLayout.js` (such a field is judged by its own ground, not its middle). On the big map (zoom 3 and in) and the GPS as a dark line with cross-ties.
  F3, the train (Dec 5, PROPOSAL, `worlds/train.js` + tests, `Train.jsx`): a local freight, a plain blue-grey diesel at each end (no railroad's colours or name) and twelve boxcars, covered hoppers and tank cars between. It waits in the yard about 4 minutes, runs up past Walt's at about 36 mph to the buffer stop, waits 2.5 minutes and comes back. It speeds up and brakes like a heavy train and stops 12 m short of you or your car on the track (goes on once you move). Solid. The CA-111 crossing's gates swing down and its lamps flash while it is near. Silent (sound on hold). Dec 6: both diesels now face outward (their cabs had faced into the train), and the leading one's headlight is on: by day a lit lamp, after dark a glow you see across the fields and a beam down the track (standing at an end, the one that leads next). FPS the same (garage 29-32 / 31-31.5, beside the train 50-54 / 50-53.5, at night). Dec 6, later: it now runs on south through El Centro too (F4).
  F4, the line through El Centro to Calexico (Dec 6, PROPOSAL, `railLine.js` RAIL_CTRL, `elCentro.js` nearRail, `county.js` railBridges): the real line again (Natural Earth 21012 down the east side of CA-86 to the junction just south of Main Street, then 21077 toward Calexico), 664 m from the freight yard to a buffer stop on the north edge of Calexico, short of CA-111 (the real line goes on through Calexico to the border). It crosses two side streets (crossbucks), Main Street, I-8 and CA-86 (signal masts and gates). Through town it cuts the block east of CA-86 on a diagonal: 13 lots in its way are gone (four shopfronts on the north side of Main, three on the south, six houses), with no trees or parked cars within 9 m and 12 m and the sidewalks stopping at the bed. Between town and Calexico it crosses the creek on a 34 m girder bridge (concrete abutments, a pier; the bed stops at the banks so the water runs under; solid, nothing drives under or along it). The train now goes on past the yard, down through town to Calexico, stops 20 s to change ends and runs back up to the yard; the long waits stay in the yard and at the far end, since at Calexico it stands across the CA-86 crossing. The gate arms are one piece each now (they were a mesh per stripe: 150 draws with eight masts). FPS: garage the same (25-26.5 / 26.5-26.7), Main St the same (33.7-34 / 31.5-36), the creek about 2 lower (32.8-34.5 / 32.5-38.5: the track is in view there now). Not yet: up the valley past the stub, the branch west to Plaster City (Natural Earth 21119).
- **G. Better building and tree models.** Survey (Dec 6, Claude): every building is still boxes in code. Order (Chris said go to Claude's rec): (1) El Centro's 42 storefronts and 46 houses, (2) Walt's trees (the 3 front shade trees now use the real tree model, done Dec 6; the 300 faceted windbreak trees map-wide wait for a model), (3) the Proving Grounds HQ, (4) rest stops (later). **Done Dec 6:** the ~300 windbreak trees (ENV_Windbreak.glb), El Centro's 42 shops and 46 homes (baked into one mesh; ?oldtown / ?oldwb show the old ones), the PG HQ (PG_HQ.glb); frame rate the same everywhere. Also done Dec 6: El Centro's yard shade trees use the real tree model; signs read the right way from behind. The palms (ENV_Palm.glb) and the rest stops (RS_*.glb, baked per map square by worlds/bakeModels.js) done too. **G's first list is done (Dec 6).** ChatGPT models them (`docs/CHATGPT_HANDOFF.md` Steps 9-12: windbreak trees, 6 storefronts, 2 houses, the HQ), Claude places them. Good enough for now: Walt's garage, the barn, the warehouse, Dusty's, the roadside stations, the shacks, Al's office, the parts shop.
- **PG. The Proving Grounds playground** (Chris, Nov 29; plan below).

## PG. The Proving Grounds playground (Chris, Nov 29): "Glen Helen on crack", "100% proving grounds"
One racing playground round the Proving Grounds (x 1900 z -1760, level ground 38.7 m, hills rising west and south). It mixes
rallycross with a circuit, a trophy-cross / dirt-bike MX compound and buggy stomping grounds, using both the flats and the hills.
It is to racing and off-road testing what Glamis is to dunes. Chris's reference pictures are described one by one in Claude's
memory (race-reference-images). No real brands, series or track names. Layout PROPOSAL, a screenshot of each step.
- **PG1. Rallycross crossover** (on the flat): the paved circuit stays; a dirt sector runs through its infield and crosses the
  asphalt at grade twice, with a joker loop, a gap jump (tarp on the face), a start grid under a light gantry, tire walls, concrete
  barrier lines and red/white kerbs where dirt meets asphalt.
  **Built Nov 30 (PROPOSAL layout, worlds/rallycross.js):** a 1.15 km dirt line leaves the start straight, loops the east flats
  (rollers, a banked hairpin), crosses the circuit into the infield (gap jump with a chicken line on the right), crosses out to the
  back flats (tabletop, 140 m joker cut) and back in, and rejoins the asphalt 15 m before the line; three at-grade crossings that
  follow the circuit's banking. 212 tire-wall stacks (every 4th painted white) and apex stacks, all solid; a joker sign; five red
  start lights under the gantry. Still to do: tarp on the gap face, concrete barrier lines, grid boxes painted on the asphalt.
- **PG2. MX / trophy-cross compound** (cut into the hillside west of the HQ): one big loop with many crossing lines, tall berms,
  tabletops and step-ups, a whoop section, a water/mud pit, a perimeter road, pit buildings on the flat below.
  **Built Nov 30 (PROPOSAL layout, worlds/mx.js; dev teleport key ;):** a 1.25 km loop graded into the hillside (cut and fill, 30%
  grade cap): start arch on the flat, big climb with two step-ups, banked top turn, esses and a 2 m tabletop on the top bench, the big
  downhill (30 m drop, rollers) into a mud pit, home straight with whoops, a 2.2 m finish table and a chicane; a 238 m mid line across
  the slope (step-down, double). Orange/white course stakes on the bends. Perimeter road and pit buildings built with PG6 (Nov 30).
- **PG3. Buggy stomping grounds**: an open free-ride area of bowls, hills and sand between the courses, no fixed line.
  **Built Nov 30 (PROPOSAL, worlds/stomp.js; dev teleport key '):** a 480 x 500 m oval of loose sand east of the PG flat, taking in the
  real 14 m escarpment down to the lower flat and the rocky knobs on its north edge; a 5 m sand bowl, four sand hills (3-5.5 m), three
  kickers launching off the escarpment edge, a 60 m spine and a mogul field. Rocks, cacti and trees cleared out; no roads inside.
- **PG4. Stadium short course**: a tight dirt loop with jumps inside a ring of grandstands (the "X Games" arena feel).
  **Built Nov 30 (PROPOSAL, worlds/stadium.js; dev teleport key /):** a 220 x 132 m hard-packed arena floor on the flat south of the
  circuit, an 860 m lap: four lanes joined by three hairpins (berms on the outside only) and a return lane up the west side. Start
  straight with a gap jump, a rhythm section and a tabletop, a 2.2 m tabletop, whoops and a double. K-rails between the lanes, a
  wall with catch fence round the floor (gates west toward the HQ and east toward the stomping grounds), six grandstands (the main one
  roofed), four light towers, a STADIUM start arch. Stands are empty (no crowds until races run, PG7).
- **PG5. Hill climb**: a switchback road up the nearest real slope, half gravel and half paved, with drop-offs, guardrails, a start
  line and spectator spots on the rocks.
  Built Nov 30 (PROPOSAL, `worlds/hillclimb.js`, teleport `,`): up the rocky escarpment south of the Proving Grounds (the nearest real
  slope: about 60 m from the apron to the ridge top). A 380 m gravel access road leaves county highway 0 (x 852) east to the start
  arch; 760 m start to finish, climbing 17 m to 75 m: paved with a double yellow line up the apron to hairpin 1 at the foot of a gully,
  gravel from half way, across the cliff band to hairpin 2 and onto the ridge top, the FINISH arch, then a run-off to a gravel
  turnaround pad under the rock knob (89 m). Graded into the real ground (only climbs; 14% max, 7% in the hairpins; cuts and fills
  up to about 6 m). Guardrails wherever the ground 4 m past the edge is 1.8 m or more below the road (187 posts). Four spectator
  spots on the rocks (above hairpin 1, west of hairpin 2, the crest above the top leg, the knob) with hay bales and a sign; no crowds
  until races run (PG7).
- **PG6. The place round it**: paddock tents, pit garages, haulers, grandstands, light poles, an RV/camping field, parking.
  Built Nov 30 (PROPOSAL, `worlds/paddock.js`, teleport `.`): all on the PG flat between the circuit pits, the stadium and the MX.
  The paddock is a 157 x 155 m hard-packed pad west of the HQ -> off-road track road, with a gate lane in from that road. It has two
  pit garages (16 bays) on its north edge, two rows of 12 team haulers (cabs facing across a lane, awnings out) and three rows of
  pop-up tents. On its west edge an 80 m MX grandstand and the RACE CONTROL tower look across the dirt strip at the MX home straight.
  Spectator parking (about 120 cars) lies between the circuit pit building and the stadium, with a lane along its south edge to the
  stadium's west gate. An RV and camping field sits north of the paddock on a 500 m loop lane, with a spur in from the paddock:
  motorhomes, trailers with pickups, vans, dome tents and fire rings. The MX pits are a pad beside the MX start straight with
  SIGN-UP, TECH and RESTROOMS buildings, pickups and tents. The MX perimeter road (949 m, gravel, 12% max, cuts and fills within
  2.3 m) leaves the PG access road at x 1150, climbs the slope west of the MX, runs along its north side, crosses the dirt strip and
  joins the camping loop. 17 light poles and four signs (PADDOCK, PARKING, RV CAMPING, MX PITS). Every prop is solid. Rocks,
  cacti and trees are cleared off it all. Empty of people until races run (PG7).
- **PG7. Race timing** (once races run): a timer, lap, position and gaps on the HUD, and pace-note arrows on stages.
  Built Nov 30 (PROPOSAL, `worlds/raceTiming.js`, panel `game/raceHud.js`): every Proving Grounds course is timed: the circuit, the
  rallycross, the MX and the stadium as laps, the hill climb as a stage. Crossing a start line starts the clock; invisible checkpoints
  across the track (every 80-130 m, none on the joker or the MX mid line, so either line counts) must be taken in order, or the lap is
  not counted. The circuit and the rallycross share their start line: the clock runs for both until the car leaves one. A panel at the
  top centre shows the course, lap, running time, last and best, checkpoints, the joker (rallycross) and the gap to your best at each
  checkpoint (green ahead, red behind). There are no other racers yet, so "position" is where a finished time lands among your own ten
  best on that course (saved in the browser per course). The hill climb shows pace notes: the next two corners as arrows with their
  grade (1 slowest to 6 fastest, or HAIRPIN), read off the road. A teleport, getting out, flying or 5 s more than 45 m off the course
  stops the clock. Near a start line the panel says so. People and other racers in the stands and paddock: still to come.
- **Then the map:** the same pieces (hill climbs, stages, stomping grounds) placed round the map wherever the ground suits, off the
  land claims, to make the map more of an explore mode. Steps (PROPOSAL order, Nov 30):
  - **M1. Stomping grounds round the map.** Built Nov 30 (PROPOSAL, `worlds/stomp.js` `MAP_STOMPS`): eight more 200 m circles
    of loose sand with the Proving Grounds kit (a bowl, 3-4 sand hills, 3 kickers, a spine, a mogul field; shapes laid out from a
    seed, so a site keeps its layout). The sites came from a search of the whole real map every 400 m: open desert with no road,
    water, farmland, town, built place, roadside jump or tree inside, 3-40 m of relief, gentle on average, little bare rock, and a
    road 40-600 m from the edge; the best of each 4 km kept. They are 3.6 to 11.7 km from Walt's: x -2000 z 3000 (nearest),
    -5600 -1400, 2000 -5800, -2800 -5800, 9600 1800, 8400 -5800, 8800 5800, 11600 -1800. Each has a STOMPING GROUNDS board
    about 14 m off the nearest road, facing it, saying how far straight on (50-450 m). Rocks and cacti are cleared out of them;
    nothing on the classic map. Chris's own staked claims live only in his browser, so they were not checked: if one sits on a
    site, say so and it moves.
  - **M2. Hill climbs on more real slopes.** Built Nov 30 (PROPOSAL, `worlds/hillclimb.js` `MAP_CLIMBS`, `planClimb`): a search of the
    real map within the painted 12 km square found slopes with 35 m or more of relief, open land and a road in reach; a planner (a
    hybrid A* that carries the road's own height: never falling, 12% on the ground, 7% in the tightest turns, at most 5 m of cut or
    fill) laid a road up each from the nearest road. Four kept: WEST (x -2400 z -300, 1.08 km, 119 m up), NORTH (-1900 -3550, 0.99 km,
    111 m), NORTHWEST (-3400 -3050, 1.22 km, 134 m, hairpins, starts off CA-74), SOUTH (-3150 5200, 0.98 km, 86 m, off the Baja 1000
    road). Each uses the PG5 kit: graded gravel road (14% at most), guardrails where the ground drops away, start and finish arches,
    spectator spots with hay bales off the tightest bends, a turnaround pad, stage timing with pace notes. They are painted on a layer
    of their own laid over the highways' banks (a paved road's bank reaches up to 130 m and dragged one climb 8 m down), except on a
    highway's own width. Drivability audit: no new problem paths. Names are proposals.
  - **M3. Rally stages:** a search of every dirt road on the map (Nov 30) found them too straight for a stage: the best 1.5-3 km
    stretch had three gentle bends (all grade 5-6). So stages need new roads, built like the hill climb: a twisting gravel road
    graded through hills, 2-4 km, start and finish arches, timed with pace notes. Every new road is checked drivable.
    **Built Nov 30 (PROPOSAL, `worlds/rallyStage.js` `STAGES`):** the bends are designed first (waypoints about every 200 m, swung
    60-220 m to alternate sides of the line between two dirt roads), then the hill climb planner fits each leg to the ground (12% up or
    down at most, 4 m of cut or fill at most, carrying on in the same direction from leg to leg), loops are cut out and the line
    smoothed. Two found across the hilly ground west and north of Walt's that need no road crossing: SOUTHWEST STAGE (Baja 400 road to
    Baja 400 road, x -3471 z 2745 to -2535 3886, 2.1 km timed, 4 hairpins and 18 more corners) and NORTH STAGE (creek crossing trail to
    a dirt road, x -873 z -5161 to 1310 -3658, 4.1 km timed, 6 hairpins and 21 more corners). Graded up and down (12% at most, 8% in
    the tightest turns), gravel, guardrails only at drops of 3.5 m or more, spectator spots, start and finish arches ("RALLY STAGE"),
    stage timing and pace notes; painted on the same layer as the map hill climbs. Crests and dips are rounded (the grade turns at most
    13% in 20 m: a +12% to -12% crest in 20 m threw a test car off the bend below it). Drivability audit: no new problem paths.
    Banks: the shoulder widens to 4x the cut or fill beside the road (6-20 m, never past half way to another leg), so a car that
    slides off can drive back up; the southwest stage was then driven end to end by autopilot (5:36.89), recovering from a 12 m slide.
  - **M4. Explore:** each piece marked on the big map and the GPS once you have found it (driven within sight of it), its name
    on the HUD area line, and your best times on the phone. **Built Nov 30 (PROPOSAL, `worlds/playSpots.js`, `game/playSpotsLive.js`):**
    the 11 timed courses (PG circuit, rallycross, MX, stadium, the five hill climbs, the two stages) and the 9 stomping grounds are a
    new Explorer kind ("Tracks, climbs, stages, stomping grounds"): found within 60 m of a start line or inside a stomping ground (plus
    30 m); unfound ones give a direction from the nearest town, never a pin. Once found: a lettered dot on the big map (C course,
    H hill climb, S stage, X stomping ground) with its line drawn from zoom 5 and its name and your best time from zoom 6; a dot on the
    GPS with its name within 700 m; your best time in the phone's Explorer list. The HUD place line names the one you are on (within
    18 m of its line, or inside a stomping ground). All 20 are in the Admin teleport list (stomping grounds as "x km <direction> of
    Walt's").
Done before it (Nov 29): the Proving Grounds' tracks sit on the real ground (they were in 37 m cuts); the trail drivability audit
(49 problem paths down to 7).

## Roads (Chris, Nov 29): "smooth transitions, connections, endings, gradual height gain, terrain smoothing, road intersections"
Seen in Chris's screenshots (Ocotillo I-8, Tijuana Mex 1D / Mex 2D, San Diego I-8) and measured over the whole map:
- 562 places where paved roads cross; 68 met more than 1 m apart in height (worst 25 m): the staircase of tilted slabs at Tijuana.
- Every crossing was drawn as a dark square of plain asphalt over both roads (the "crossing" texture).
- 77 stretches where one road lies on top of another (I-8's two lines near Ocotillo, Mex 2 under Mex 2D, ramps on freeways).
- 29 paved roads stop dead, with a black blob at the end (I-8 at the San Diego coast, a Mex 1D stub at Tijuana).

Order (PROPOSAL, one at a time):
- **R1. Junctions meet at one height; no dark squares.** Done (below).
- **R2. Intersections look real:** rounded corners, the main road's edge line opens at the side road, stop lines. Done (below).
- **R3. Road ends:** no black blobs; pavement fades out properly; near misses join the road beside them. Done (below).
- **R4. Smoother ground** beside and between roads (gentler cut and fill banks, no stretched-texture walls). Done (below).

## Land layout (Chris, Nov 29): "roads, water, dirt roads take precedence; everything built off the roads"
Chris: dirt roads run on top of the fields instead of between them; the fields should make sense round the roads (not cookie
cutter) and leave room for the towns to grow. Asked "what is this line?": an irrigation canal from the field pattern, which ran
straight into Walt's yard and faded out. Found in the code:
- The fields are one fixed square grid (336 x 256 m blocks, `worlds/farmLayout.js`) that knows nothing about the roads; farm tracks
  and canals run along every block edge, through the garage and up to highways, a few metres beside a parallel road.
- About 7 km of dirt road crosses farmland: race-course legs (MDR Plaster City and The Flats loops) and wild trails (a forest trail
  with pine trees, a hill climb) that were placed without knowing it is farmland.

Order (PROPOSAL, one at a time):
- **L1. Roadside garage** (Chris chose "C"): the highways pass right by Walt's place. Done (below).
- **L2. Fields built from the roads:** roads, canals and built places come first; the land between them is cut into blocks and
  the fields are laid out along the roads round each block. Dirt roads become field edges; farm tracks meet roads at a T; whole
  fields at the valley's edge (no blobs); farmsteads face a road; towns can take over blocks later. Done (below).
- **L3. Dirt roads that belong:** no forest or hill-climb trails in the fields; race legs through farmland follow field edges.
  Water crossings stay exactly as they are.
- **L4. Water first:** canals start at a main canal or river and end at the fields they water; rivers get banks; nothing runs
  into a yard.
- **L5. Built off the roads:** stores and gas stations get square lots with a driveway (no round pads); buildings line the street.

## Dirt roads reset (Chris, Nov 29): "these trails, dirt roads, tracks need to be reset ... they look first thought, not finalized"
Measured (garage to El Centro and the whole valley): about 8 km of dirt road ran through the farmland from systems that never knew
it was farmland: forest trails with pine rows (2.5 km), MDR Plaster City and The Flats race legs spread 3x over the valley (3.8 km),
a desert wash and shelf trail, a hill climb, a river ford trail; 42 roadside whoops and jumps sat in fields. On top of that the
old Baja County roads are still drawn on the real map: Old Mill Rd (a wavy gravel road east-west across all the fields in front of
the garage), Lakebed Rd (diagonal, to where the old lake was), Canyon Rd (curving south past El Centro), the Hollis farm lane and
"Highway 9" (a made-up north-south highway at x 800).

Order (PROPOSAL, one at a time):
- **D1. Clear the fields.** Race legs, desert trails, trail features and jumps keep out of the farmland. Done (below).
- **D2. The hand-built roads belong.** On the real map the old county roads become straight roads that run along field edges and
  meet the real roads at a T; each built place (Walt's, Dry Wells, Hollis farm, the warehouse, the Proving Grounds) keeps a road in.
  Done (below).
- **D3. One dirt road look, soil by region, wet.** Chris (Nov 29): "not all areas have the same dirt right? plus when wet they're
  different." Every dirt road has the same shape (two wheel tracks, crown, windrow, crisp edge) but is made of the soil it
  crosses, and is darker and shinier when wet. Done (below).
- **D2b. Highway 9** (Chris, Nov 29: "not sure what makes sense" ... "do what needs to be done"). Done (below).
- **D4. Every dirt road tidy, whole map.** Chris (Nov 29, screenshot of the old build's field roads): "clean up all trails, dirt
  roads, and make them not look weird ... not all dirt roads need to connect, some connect from one to another." Done (below).

## Parked: other businesses and owning more (Chris, Nov 29)
Chris: "there should be other businesses that need a slight overhaul that we can use for good of selling and buying" and "the
player should also be able to buy another business - not Dusty's but any of the other non locked down lore ... buy a plot of land
next to them and turn it into a vehicle storage or a new garage ... expansion after Walt's original is completely expanded".
- Fits CANON: Phase 2 already lists "selling, simple garage expansion"; "other garages prosper, struggle and compete without the
  player"; "no overnight rise from junkyard to empire" (so this comes after Walt's upgrade track is complete). Land claims
  (`worlds/landClaims.js`, kind 'business') and the upgrade track (`worlds/upgrades.js`) are the starting points.
- Buying a business is not in CANON yet: Chris to add it. Open questions for Chris: which businesses are for sale (CANON names
  Walt's, Dusty's, Salvage & Surplus, Honest Al's, Baja Parts, Rosa's diner, the Rusty Piston, Hollis Farm and the co-driver's
  son's shop in Iron Flats; the roadside barn, junkyard and off-road store are unnamed stand-ins); what "a slight overhaul" means
  for each (the run-down look, or what they buy and sell); what owning one does (income, storage, a second workshop).
- Chris (Nov 29, answer): "idk what businesses, idk if it would be like passive or you having to manage them like the garage - i
  want the garage and racing to be the main - but i just think we have so many opportunities with a map like this and a story like
  this - its ceiling is so tall." So: the garage and racing stay the core; anything owned beyond Walt's must not compete with them
  (lean passive). Still undecided which businesses; still parked.
- Not started: the current topic is the world. This waits for Chris to pick it.

## Rules
- No invented lore; made-up names are PROPOSALs for Chris. `docs/CANON.md` is locked. No real brands.
- Every dirt road stays drivable by Chris's car and race vehicles; nothing solid within 5 m of a road (`onShoulder` in `worlds/cover.js`). No road through a field.
- Keep scenery off claimed land. Don't change water crossings (Chris has not chosen their depth).
- Measure frame rate at the same spot before and after each piece.

## Done
### C. El Centro, first version (Nov 29)
Real references checked first: downtown El Centro is about four blocks of Main Street with one- and two-storey storefronts from
the 1910s-1950s that reach out over the sidewalk; the town's water tower stands on farmland on the south-east side, its name seen
from I-8. The game squeezes distances 25x but not buildings, so this is a small town at game scale on the real centre (x -49,
z 699), just north of I-8 with CA-86 running through it. All PROPOSAL (layout, sizes, colours, shop words).
- **Streets** (`worlds/elCentro.js`): Main St (z 690) and two more east-west streets across CA-86, and four north-south side
  streets: paved roads in the real road network, so they get junctions, stop lines, street lights and asphalt that drives like it.
  They have concrete sidewalks with a curb instead of the dirt shoulder strip.
- **Main St:** 42 storefronts both sides, wall to wall in the middle two blocks, a few parking lots further out; one and two
  storeys, parapets and cornices, overhangs over the sidewalk, display windows, and a sign with a generic word (HARDWARE, CAFE,
  BARBER, PANADERIA ...; no business names). Fan palms along the sidewalks.
- **Homes:** 46 single-storey houses facing the side streets: lawns (some green, some dry), driveways, carports, gable, hip or flat
  roofs, some with a low yard wall or a chain-link fence, shade trees and palms.
- **Water tower** on the farmland south-east of town by I-8, "EL CENTRO" on the tank facing I-8 and facing town.
- After dark most shop windows and about half the homes' windows are lit.
- The fields, crop clumps and farm buildings keep out of the town; walls, fences, trees and the tower legs are solid.
- Unchanged: every road and race course outside the town (I-8 and CA-86 moved by millimetres where the new streets meet them).
  Frame rate driving through town 43 FPS (44 before), same median frame time.
- Not yet: people, parked cars and moving traffic (E), the backs of the shops along I-8 are plain walls, no store you can enter.

### Lake shore, field lanes, fewer clumps (Nov 29)
- **Salton Sea shore:** a smooth beach instead of the data's 20 m staircase (`border.js` lake field); no chequerboard ripples;
  Lakebed Rd ends on the beach (it ran 600 m on under the water); the shack there moved 60 m up the shore onto dry ground.
- **Lanes between fields** (Chris: "a dirt road between them so a car can easily get through"): every two fields side by side in
  a piece now have a 4.5 m dirt lane between them (firm hardpack to drive), not just the farm tracks every 336 / 256 m. Not round a
  farmyard or pens, and they stop 30 m short of built places and creeks. Fields that reach the water or the beach are left out
  whole, so the farmland ends in straight edges there.
- **Grass clumps** (Chris: "get rid of these in most places"): no clumps on low crops (the ground draws their rows); tall crops
  and ripe grain keep half; open ground keeps 42% (ditch banks and verges keep all); the old map's grass patchwork round the
  Hollis barn is gone from the real map (it put green clumps on golden ground).
### D4. Every dirt road tidy (Nov 29)
Measured over the whole real map (35 x 50 km): 258 dirt roads, 265 km before; 214 roads, 237 km after.
- **Desert washes:** each of the 21 wash loops had a second "shelf" trail humped beside it, both leaving and rejoining the same
  highway, and a round red mound up to 490 m across built for the shelf (the cone). The shelf trails and their mounds are gone
  (23 km); the wash trail stays as the one road between its low red banks, at the same places (`regionalRoads.js` shelf: false).
- **Race dirt legs** (Baja 400/500/1000, San Felipe 250, the three MDR loops; `raceCourses.js`): they weaved back and forth across
  the highway they followed (within 80 m of it, crossing it every few hundred m) with 70-85 degree kinks. Now running beside a paved
  road costs the router more, so a leg crosses a highway and keeps its own line; a waypoint beside a highway whose neighbours are on
  the same side is left out (the track only dipped to it); one that turns the track back on itself (over 140 degrees) is left out;
  each run of dirt legs is one road, its spikes and folds cut off where the shortcut is dry and under 15 %, then smoothed (about
  100 m radius corners, never into water); legs keep out of the built places (Ocotillo had a perfect circle round the Hollis farm).
  40 race pieces, 59 km before; 14 roads, 54 km after; sharp kinks 7 -> 0.
- **Dune loop:** the Sidewinder Dunes loop (Algodones, east of the valley) had no road within 1 km; a straight dirt road now runs
  east to it off Highway 9 (830 m).
- **Highway 9 (D2b):** the made-up highway ran 7.9 km north-south and on into Mexico across Mex 2, Mex 2D and Mex 5. On the real map
  it is now a short local highway, 2.4 km: off I-8 (a T where it used to cross) north past Dry Wells, Old Mill Rd and the warehouse,
  curving into the Proving Grounds access road at the gate. Same name (the game text says "down Highway 9"), same junctions.
- **Left as they are:** the long "Dirt road" trails (they follow the real ground between highways), the short spurs to creeks, fords,
  forests and hill climbs (dead ends at a place are fine: "not all dirt roads need to connect"), the farm tracks.
- **Water crossings:** 44 -> 43. The two shelf-trail crossings went with the shelf trails (one of those streams is now crossed by its
  wash trail instead); Ocotillo's three wiggles through one creek are one crossing; the Baja 1000 now crosses one river at that
  river's built shallow ford (0.19 m deep, far south at 15177, 32695).
- Frame rate, same spots: south of the garage 42 -> 54, desert wash 61 -> 60. 727 tests pass.

### D3. One dirt road look, soil by region, wet (Nov 29)
- **Shape:** one neutral texture for every dirt road on the real map (`worlds/dirtRoad.js`): two packed wheel tracks, a loose
  lighter crown and shoulders, a windrow of graded-off stones along each edge, a crisp ragged edge. Gravel is the same with more
  stones. Replaces the yellow-tan texture with dark blotches and wide blurred edges.
- **Soil by region:** the road takes its colour per vertex from the bare soil it was cut through (`county.js` soilAt,
  `worlds/dirtLook.js`, `County.jsx` roadSoil): the terrain's own colour with grass and crops taken off, averaged over about 30 m so
  patchy ground does not stripe it, a touch lighter and greyer (dust). Pale pinkish desert, red earth in the red country, sand in
  washes, clay on lakebeds, the valley's tan farm dirt. Measured along all the dirt roads: scrub 463 samples, dirt 372, sand 301,
  rock 57, silt 56, soft sand 52, red earth 49, clay 21.
- **Wet:** darker, more saturated, shinier. Out of a ford the road is wet for 40 m either side, fading (wheels carry the water).
  `ROAD_WET` wets every dirt road at once for when weather exists (Phase 3); `window.__game.roadWet = 1` shows it now. Grip is
  unchanged (wet grip comes with weather).
- **Verge:** dirt roads lose the fixed tan shoulder strip (it was the pale halo beside desert roads).
- **Bends:** a dirt road runs on 6 m past its end, fading, so where two dirt roads meet at a bend no wedge of ground shows.
- Applies to the highway-network dirt roads (trails, race legs, desert loops), the hand-built county gravel/dirt roads and the old
  trails, on the real map only. Farm tracks are drawn by the field shader and were left as they are. Water crossings unchanged.
  725 tests pass. Frame rate at the same spots: 64-66 on Old Mill Rd before and after.

### D2. The hand-built roads belong (Nov 29)
- On the real map the old county gravel and dirt roads run straight along the field lines and cross the real highways at grade
  (`county.js` REAL_CTRL). Same names, same jobs; the off-map county layout is unchanged.
- **Old Mill Rd:** one straight east-west gravel road from Highway 9 past the end of Walt's driveway (z 125) to x -1500, crossing
  CA-111 and CA-86 square (was a wavy road over every field in front of the garage). The garage signs and poles follow it.
- **Lakebed Rd:** straight north from Old Mill Rd at x -300 (was a diagonal to where the old lake was).
- **Canyon Rd:** now leaves CA-86 south of El Centro and goes on south as before (its north half ran beside CA-111 and wove across
  CA-111, I-8 and CA-86 from the garage). Its river ford is the same crossing.
- **Hollis farm lane:** straight to the barn. **Old Mill end:** goes to the shack west of it (the dune loop it led to moved east).
- Dirt and gravel from these in the farmland: 4.4 km of wandering road before, 3.6 km of straight road now. Water crossings 13,
  unchanged. Every race course unchanged. 722 tests pass.
- **Not changed then (done since, D2b in D4 below):** "Highway 9", the made-up paved highway at x 800 that serves Dry Wells, the warehouse and the
  Proving Grounds, runs 7.9 km north-south and on into Mexico across Mex 2, Mex 2D and Mex 5 with no border crossing.

### D1. Clear the fields (Nov 29)
- Farmland here is the valley outline (`groundCover.js` makeValley), with a margin. Nothing below changes away from the farmland.
- **Race loops:** a loop whose waypoints land on the farmland slides the shortest way off it at full size, to the first spot where
  every leg routes round the fields and the rivers (`raceCourses.js` keepOut / fence / wet). Plaster City now 9.4 km (was 5.9,
  2.3 km of it in fields), The Flats 3.9 km (was 3.7, 1.6 in fields), both west of the farmland. Ocotillo and the SCORE races are
  routed exactly as before.
- **Trail features** (`offroadFeatures.js` planFeatures okTrail): no forest, hill-climb or creek-ford trail whose trail would cross
  the farmland (5 forest, 1 hill climb, 1 ford gone); a river there stays as water with no trail to it. Whoops, jumps, berms and
  mini tracks keep out too (42 gone from fields).
- **Desert loops** (`regionalRoads.js` keepOut): a wash/shelf loop that would cross the farmland is left out but keeps its place,
  so every other loop is exactly where it was (1 wash + 1 shelf gone).
- Dirt road in the farmland from these: 8.1 km before, 0 after. The farm tracks are now the only dirt roads in the fields (plus
  the old county roads: D2).
- **Water crossings:** 16 before, 13 after. The 11 far away are identical; Ocotillo's river ford and Canyon Rd's are the same
  crossings. Gone: two forest trails fording the river south of El Centro (1.1 and 0.9 m deep, in fields) and one creek ford at the
  farmland's edge (0.27 m, at -120, 1506). No new crossings.

### A. Fix what looks broken (Nov 28)
- **Black signs:** the dark backs of the "Walt's Garage" signs. Now weathered wood with two battens (`worlds/RoadSigns.jsx`).
- **Floating boulder:** a large rock in a plowed field. Rocks and cacti are now cleared from farmland (131 and 141 removed), and rocks are bedded on the lowest ground under them (`siteData.js`, `Desert.jsx`).
- **Sky dots:** far rocks, trees and bushes (up to 2.4 km) drawn before their ground had loaded. They now stop at 650 m (big rocks 950 m).
- **White edge:** the far ground takes about a minute to load. New `worlds/TerrainBackdrop.jsx`: a rough sheet just under the real ground. Sampled at three places, none of it pokes above the real ground.
- **Frame rate** at the driveway, fully loaded: about 50 FPS before, 48 after. Loading: about 29 both. The stand-in ground on or off made no difference; the rest of the gap is not pinned down (29 more small meshes, mostly sign battens).
- **Noticed, not fixed:** pale grey-green domes sitting in the crop fields.

### R1. Junctions meet at one height (Nov 29)
- New `worlds/roadNetwork.js` (+ tests): finds every place two paved roads touch (446 meetings, 256 junctions, 116 overlaps), solves one height per spot (firmer roads move less, each road keeps its rise between spots), bends each road through its spots, easing in over a longer stretch where the road already climbs.
- Overlapping stretches (80) join the upper road's centre line and leave it again in an easy S; the part on top of the other road is not drawn twice.
- Crossing gaps over 1 m: 68 before, 0 after (largest left 0.28 m). Steepest paved grade unchanged (21 % at La Rumorosa, as mapped).
- The higher road (wider, then firmer, then longer) is drawn on top with its lines: no dark crossing squares.
- Trail warnings and all 16 water crossings unchanged (checked). Road build +0.1 s at load (3.3 s total).

### R2. Intersections look real (Nov 29)
- 263 junction mouths (`worlds/roadNetwork.js` junctionMouths, mouthCover; drawn by `JunctionMouths` in `County.jsx`): rounded corners (radius about 8 to 9 m, PROPOSAL), the through road's edge line opened where the side road joins, a stop line on the side road (not on freeways), in asphalt matched to the roads. The corners are paved for the tires too.
- A road that ends on another line of the same road, or a freeway ending on a road, at a slant now curves in to join it: a smooth Y (21 places, e.g. I-8's two halves near Ocotillo), not a T with a stop line.
- Joined stretches ease over more gently and their points are evened out again (no bunched points, no kinks). Kinks in paved roads: 92 before, 77 after.
- **Walt's garage:** the paved roads used to be pushed round a 260 m keep-clear circle point by point. CA-86 ran east along it, back west and round, and CA-111 hooked on with a spike: a ring of highway round the garage. Now each paved road takes one smooth arc the short way round: CA-86 passes west of the garage; CA-111 now stops at the circle south-east of it (it ended inside it in the map data). Dirt roads keep the old way (their race lines and creek crossings were laid out on it). **Chris to choose** how the highways should pass the garage (see the report).
- Checks: water crossings unchanged; 4 steep-section warnings near the Ocotillo I-8 Y moved by 1 to 3 % of grade. Frame rate at the busiest Tijuana junction from above: 54.8 to 52.4 (the corners cover a lot of screen there; 2 draw calls).
- Seen in testing, not caused by this: an 11 s freeze when a new shader first compiles in the headless test browser (software rendering); Chris's screenshots show no such hitch.

### R3. Road ends (Nov 29)
- Paved roads that crossed another road and ran on a little way to nothing are cut back to the junction (now T-junctions with R2 corners); short loose stubs are dropped (13 in all, e.g. the Mex 1D stub at Tijuana, CA-67 past I-8, Mex 3 past Mex 1D). Two ends that stopped 75 m short of each other (AZ-587, AZ-87) now join.
- Paved roads that really end (19, e.g. I-8 at the San Diego coast, CA-111 south-east of Walt's garage, Mex 15 in the desert) fade out over their last 30 m into packed dirt: no square end, no black blob. The ground past the tip is no longer painted as asphalt or kept at the road's grade; the last 24 m drive as packed dirt.
- Loose paved ends: 32 before, 19 after (all real ends). Water crossings unchanged; road build 3.6 s.

### L2. Fields built from the roads (Nov 29)
- New `worlds/landLayout.js` (pure, tested). Roads (every road, track and drive), creeks with their banks, water, Walt's yard and
  the game's own places come first. The farmland between them is cut into blocks (38): the land the roads go round. Each block
  lines its fields up with the roads along its edge (30 of the 38 are turned to match a road that is not north-south).
- Farm tracks cross a block about every 336 m / 256 m, on lines that carry on across a road into the next block, never within
  about 140 m of the block's edge (no slivers) and never into a yard. Canals run beside some tracks, from road to road: no canal
  runs into Walt's yard any more (that was "the line").
- Fields: flood strips, squares, big fields, a pivot, orchards. Farmsteads (16) and cattle pens open onto a road (else a track) with
  their buildings lined up with it; none within 200 m of the game's own places. A field a road cuts in two is two fields with
  their own crops. Corners too small for a field are weedy fallow, not desert.
- The farmland ends in whole fields with straight edges at the desert, not a soft blur.
- The ground shader draws each field in its own frame from a 2 m map of the layout (one texture, 4.7 million cells, built in
  about 0.6 s at load) and a small table of fields. The old square grid and the canvas that split fields under roads are gone.
- Frame rate the same within noise (garage 31-43 FPS before, 33-43 after; El Centro 42-44 before, 40-44 after); the ground
  lookups per terrain point got faster. All 16 water crossings identical. 720 tests pass.
- Seen, not caused by this: flying fast, far terrain tiles take seconds to build (the surface lookup costs about 90 microseconds a
  point), so the plain stand-in ground shows in a band for a while.

### L1. Roadside garage (Nov 29)
- The highways keep clear of the yard and customer lot only (70 m from the garage, was a 260 m circle). Trails, features and
  roadside stops keep the old room, so nothing else moved (all 16 water crossings identical).
- CA-86 used to double back in a hairpin right beside the yard (the map squeezes Brawley's streets into 100 m). It now runs
  straight past the west side, about 80 m from the garage. CA-111 carries on north past the east side and meets CA-86 at a T
  125 m behind the garage, so it no longer stops in a field (free paved ends 19 -> 18).
- The yard is a square of dirt with the fields right up to it, not a round sand clearing. The canals still run into it: L2.

### R4. Smoother ground beside and between roads (Nov 29)
- Two paved roads side by side at different heights (e.g. Mex 1D above Mex 1 at Rosarito, 16 m apart) met in a sheer wall at the upper road's edge. Now each paved road's bank reaches as far as the drop to the other needs, and the ground between ramps evenly from one edge to the other; each road keeps its own grade on its surface. A lone paved road and the dirt roads blend exactly as before.
- Banks beside paved roads steeper than 60 degrees: 41 before, 26 after (not counting the map's own edge); steeper than 45: 120 to 100. Most left are natural cliffs.
- The ground texture on steep faces (road cuts, banks, ridges) is now also taken from the side (triplanar), so it is no longer stretched into vertical streaks. Frame rate on steep ground: 65.0 to 64.7.
- Water crossings unchanged.
