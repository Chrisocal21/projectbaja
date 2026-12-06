// Grandpa's place: the run-down garage you inherit, the mess you clear out of it, and what stands on your property (no build mode since Dec 5:
// the old build code stays for the Build Lab and for pieces already standing in saves; equipment comes from Upgrades > Equipment)
// (yard + garage upgrades, fences, decor). Pure data + state changes; the 3D lives in worlds/Home.jsx.
import { game, save, say, addCash } from './store.js';
import { creative } from './settings.js';
import { SITES, PROPERTY, toWorld, height, groundHeight, dynFloors } from '../worlds/county.js';
import { OPENING_PRICE, snapCut, openWhy, wallCircles, segByKey, SEGMENTS } from '../worlds/openings.js';
import { MATERIALS, DEFAULT_MAT, matOf, matName, piecePrice, PIECES, isPiece, inBuilding, snap as snapPiece, supported, conflicts, dependents, circles as pieceCircles, probePoints, floorRect } from '../worlds/structures.js';
import { startCheck, fuelOf } from '../rules/fuel.js';
import { engineStartCheck, pieceClue } from './engineRules.js';
import { OFFICE, inOffice, wingFree, annexWallCircles, wingWallCircles, officeLevelOf, WING, WING_UP } from '../worlds/office.js';
import { LANE, STALL, lotZ1 } from '../worlds/lot.js';
import { garageLevelOf, nearestBay, inExtension, levelOpenings, extensionWallCircles, extension } from '../worlds/garageLevels.js';
import { ownedStages, STAGES } from '../worlds/upgrades.js';
import { upgradeLevel, stageWhy, setStageRule, setStageBuilt } from './upgrades.js';
import { MORNING_HOUR } from './clock.js';
import { passFarmTime } from './farmDate.js';
import { allocUid } from './saveFormat.js';
import { storedOf, refundOf, seededV, storeMove, unstoreMove } from './stash.js';
import { wallSnap } from './wallhang.js';
import { passTime } from './orders.js';
import { spillBin } from './bins.js';
import { haul as haulLoad, loadsOf, leftOf } from './junkRules.js';
import { STARTER_FIXTURES_V3, LIFT_POSTS, localCircles, onBench, benchDrops, pegDrops } from './fixtures.js';   // Stage 4d: workbench, car lift and pegboard are props
import { wornTires } from './tires.js';
import { SIDE_BAY, BUG_BAY, OLD_BUG_SPOT, inSideBay, onBugSpot } from '../worlds/sideBay.js';
import { yardTires, yardBlocks, yardCheck, yardLeft, isScrapTire, settleStacks, YARD_TOTAL, JUNK_TIRE_PAY, TIRE_PILE } from './yardTires.js';
import { dressingCircles } from './yardDressing.js';
import { dropRackTires } from '../placement/garageStore.js';
import { addMats, shortOf } from './materials.js';
import { isBlueprintable, newBp, refundMats, matsText, costText } from './blueprints.js';   // shop furniture you build by hand (Phase 1, docs/CRAFTING_PLAN.md)   // Stage 4c: tires on a rack fall to the floor when it is stored / sold

const G = SITES.garage;
// ---------------- the mess ----------------
// garage-local positions (the roller door is at local z = +6, the yard runs out to z = +25)
export const JUNK = [
  { id: 'j-boxes', lx: 1.6, lz: -4.1, kind: 'boxes', cash: 0, inside: true, label: 'rotten cardboard boxes' },
  { id: 'j-cans', lx: -4.6, lz: -2.4, kind: 'cans', cash: 6, inside: true, label: 'paint cans and old oil' },
  { id: 'j-papers', lx: -3.0, lz: 3.8, kind: 'papers', cash: 0, inside: true, label: 'decades of newspapers' },
  { id: 'j-scrap', lx: -11, lz: 9, kind: 'scrap', cash: 0, scrap: 5, inside: false, label: 'scrap metal' },
  { id: 'j-fridge', lx: 9, lz: 15, kind: 'fridge', cash: 5, scrap: 2, bolts: 4, inside: false, label: 'a dead fridge' },
  { id: 'j-brush', lx: -16, lz: 18, kind: 'brush', cash: 0, inside: false, label: 'tumbleweeds and brush' },
];
export const junkWorld = JUNK.map(j => { const [x, z] = toWorld(G, j.lx, j.lz); return { ...j, x, z }; });
export const isCleared = id => game.home.cleared.includes(id);
export const garageClean = () => JUNK.filter(j => j.inside).every(j => isCleared(j.id));
setStageRule(st => (st.props && !garageClean() ? 'Clear the junk out of the garage first.' : ''));   // the equipment's spots are under Walt's junk (as the old build menu waited for it)
export function clearJunk(id) {
  const j = JUNK.find(x => x.id === id); if (!j || isCleared(id)) return;
  game.home = { ...game.home, cleared: [...game.home.cleared, id] };
  if (j.cash) addCash(j.cash, 'Cleared junk');
  if (j.scrap) addScrap(j.scrap, true);
  if (j.bolts) game.mats = addMats(game.mats, { bolts: j.bolts });
  const left = JUNK.filter(x => !isCleared(x.id)).length;
  const tail = !left ? ' The place is finally clean.' : j.inside && garageClean() ? ' Garage floor is clear — the Upgrades (U) can fix the place up now.' : ` ${left} piles left.`;
  const kept = matsText({ scrap: j.scrap, bolts: j.bolts });
  say(`Hauled out ${j.label}${j.cash ? ` (+$${j.cash})` : ''}${kept ? ` — kept ${kept}` : ''}.${tail}`);
  save();
}
/** one held haul: a load goes out, the pile shrinks, and the last load clears it for good (progress is saved) */
export function haulJunk(id) {
  const j = JUNK.find(x => x.id === id); if (!j || isCleared(id)) return;
  const h = haulLoad(game.home, j);
  if (h.last) { clearJunk(id); return; }
  game.home = { ...game.home, junkLoads: { ...(game.home.junkLoads || {}), [id]: h.n } };
  const left = loadsOf(j.kind) - h.n;
  say(`You haul a load of ${j.label} out. ${left} load${left === 1 ? '' : 's'} left.`); save();
}
export function flipBreaker() {
  if (!game.home.power && game.home.tripped) { game.home = { ...game.home, power: true, tripped: false }; save(); say('*clunk* You reset the breaker. The lights come back. Run fewer machines at once.'); return; }
  if (game.home.power) { say('The lights are on. Grandpa wired this panel himself — best not to touch it again.'); return; }
  game.home = { ...game.home, power: true }; save(); say('*clunk* ... the old fluorescent tubes flicker on. The lights inside are just lights: flip the OPEN switch by the roller door when you want customers.');
}
/** open for business = power is on AND the sign light is switched on. Only this brings customers. */
export const isOpen = () => !!(game.home?.open && game.home?.power);
export function toggleOpen() {
  if (!game.home.open && !game.dev && yardBlocks(game.home)) { say(`Nobody is pulling into a yard like this. ${yardLeft(game.items)} old tires still to clear: bald ones go on the scrap pile, good ones on a tire rack.`); return; }
  if (!game.home.power) { say('The sign light needs power: flip the main breaker inside the garage first.'); return; }
  const open = !game.home.open; game.home = { ...game.home, open }; save();
  say(open ? 'The light over the sign is on, and so are the road signs: you are open for business.' : 'Sign light off: you are closed. No new customers until you open again.');
}
// PLACEHOLDER: canon says Chris writes Walt's letter (under 150 words; OPEN_QUESTIONS F10). Only the last line is canon.
export const LETTER = [
  'Kid —',
  "If you're reading this, the garage is yours. Don't let your mother sell it.",
  "The Bug in the garage was your grandma's. She quit on me in '09 and I never did figure out why. I started pulling things off looking for it, then figured while she was apart I'd fix the rust and repaint her, pulled the seats to do the runners... and here we are. Every piece is there: on the red shelf, the tire rack and the floor. Battery's been sitting, so charge it. Put her back together and give her a few cranks; she'll wake up.",
  "Al in Dry Wells will sell you anything with wheels. Count your fingers after. Dusty at the gas station is good people.",
  'The old Proving Grounds down Highway 9 are closed, but nobody checks the fence.',
  "Once she runs, the big shocks and tires you can order won't clear the stock body - you'll have to weld in shock hoops first. Plenty of scrap around. Buy a welder and a bender, do it right.",
  'Folks around here will bring you their little jobs if the lights are on. Take them. That garage paid for itself one oil change at a time.',
  'Fix her up. Then fix the place up. Then go fast.',
  '— Walt',
];

// ---------------- build mode: your property ----------------
/** place-able things. `zone`: 'yard' (outside the garage) or 'garage' (inside). r = collision radius (0 = walk-through) */
const STRUCTURE_ITEMS = Object.values(PIECES).map(p => ({ id: p.id, name: p.name, price: p.price, zone: 'yard', r: 0, cat: 'Structure', struct: true, note: p.note }));
const ALL_BUILD_ITEMS = [
  { id: 'fenceWood', name: 'Wooden fence (3 m)', price: 40, zone: 'yard', r: 0, cat: 'Fences', len: 3 },
  { id: 'fenceChain', name: 'Chain-link fence (3 m)', price: 60, zone: 'yard', r: 0, cat: 'Fences', len: 3 },
  { id: 'gate', name: 'Ranch gate', price: 110, zone: 'yard', r: 0, cat: 'Fences', len: 4 },
  ...STRUCTURE_ITEMS,
  { id: 'wallOpening', name: 'Doorway through an original wall (2 m)', price: OPENING_PRICE, zone: 'yard', r: 0, cat: 'Structure', cut: true, note: "Needs a foundation slab against the garage's right or back wall" },
  { id: 'floodlight', name: 'Floodlight pole', price: 120, zone: 'yard', r: 0.3, cat: 'Yard' },
  { id: 'partsBin', name: 'Parts bin', price: 45, zone: 'any', r: 0.4, cat: 'Storage', note: 'Stow parts in it (E with a part in hand); E with empty hands takes the last one out. It remembers what is inside.' },
  { id: 'partsRack', name: 'Parts rack (2.4 m)', price: 130, zone: 'any', r: 0.5, len: 2.4, cat: 'Storage', note: 'Three open boards for parts: set things on them. To move it, aim at it and click' },
  { id: 'yardRack', name: 'Steel parts rack', price: 150, zone: 'any', r: 0.6, cat: 'Storage', note: 'More shelf room for parts' },
  { id: 'shelfTires', name: 'Tire & rim shelving (2.4 m)', price: 140, zone: 'any', r: 0.45, len: 2.4, cat: 'Storage', note: "Walt's wall shelving: to move it, aim at it and click" },
  { id: 'shelfSupplies', name: 'Supply shelving (2.4 m)', price: 120, zone: 'any', r: 0.45, len: 2.4, cat: 'Storage', note: 'Oil, cans and paint. To move it, aim at it and click (Shift+X stores it, X sells it)' },
  { id: 'toolChest', name: 'Rolling tool chest', price: 260, zone: 'garage', r: 0.5, cat: 'Storage' },
  { id: 'partsWasher', name: 'Parts washer', price: 120, zone: 'garage', r: 0.5, cat: 'Garage', note: 'Set a dirty part beside it: the pump scrubs the grime off so you can read its real condition. Needs the garage power on.' },
  { id: 'batteryCharger', name: 'Battery charger', price: 90, zone: 'garage', r: 0.4, cat: 'Garage', note: 'Set a battery beside it and it charges (needs the garage power on). Charging never fixes a worn-out battery.' },
  { id: 'engineStand', name: 'Engine stand', price: 140, zone: 'garage', r: 0.5, cat: 'Garage' },
  { id: 'workbench', name: 'Workbench (5.2 m)', price: 400, zone: 'garage', r: 0.5, pickR: 1.5, len: 5.2, cat: 'Garage', note: "Walt's workbench: E to fabricate. To move it, aim at it and click (Shift+X stores it, X sells it)" },
  { id: 'carLift', name: 'Two-post car lift', price: 1500, zone: 'garage', r: 0, carBay: true, pickR: 1.7, posts: LIFT_POSTS, cat: 'Garage', note: "Walt's lift: the car drives in between the posts. To move it, aim at it and click (Shift+X stores it, X sells it)" },
  { id: 'pegboard', name: 'Pegboard (5.4 m)', price: 60, zone: 'garage', r: 0, wallMount: true, wallLen: 5.4, pickR: 2, cat: 'Garage', note: 'Hang tools on it: E. To move it, aim at it and click (Shift+X stores it, X sells it)' },
  { id: 'tireChanger', name: 'Tire machine', price: 350, zone: 'garage', r: 0.6, pickR: 1.1, cat: 'Garage', note: 'Hold a wheel, rim or tire up to it and hold left click: take a tire off, mount one, patch a puncture, inflate (with the compressor). To move it, aim at it with empty hands and click' },
  { id: 'portableGenerator', name: 'Portable generator', price: 220, zone: 'any', r: 0.48, cat: 'Garage', note: 'Portable generator display' },
  { id: 'compressor', name: 'Air compressor', price: 220, zone: 'garage', r: 0.4, cat: 'Garage', note: "Walt's compressor: to move it, aim at it and click" },
  { id: 'engineOnStand', name: 'Spare engine on a stand', price: 300, zone: 'garage', r: 0.5, cat: 'Garage', note: "An engine Walt was rebuilding. To move it, aim at it and click (Shift+X stores it, X sells it)" },
  { id: 'welder', name: 'MIG welder + cart', price: 450, zone: 'garage', r: 0.45, cat: 'Fabrication', note: 'Weld in shock hoops, cages, brackets' },
  { id: 'bender', name: 'Tube bender', price: 320, zone: 'garage', r: 0.5, cat: 'Fabrication', note: 'Bend tube for hoops and cages' },
  { id: 'computer', name: 'Office desk + old PC', price: 320, zone: 'garage', r: 0.6, cat: 'Office', note: 'E: parts cart, vehicle lookup, records and files' },
  { id: 'couch', name: 'Busted couch', price: 35, zone: 'any', r: 0.8, cat: 'Office' },
  { id: 'neon', name: '"OPEN" neon sign', price: 75, zone: 'any', r: 0, cat: 'Decor' },
  { id: 'flamingo', name: 'Pink flamingo', price: 15, zone: 'yard', r: 0, cat: 'Decor' },
  { id: 'gnome', name: 'Giant garden gnome', price: 90, zone: 'yard', r: 0.5, cat: 'Decor' },
  { id: 'dinosaur', name: 'Roadside dinosaur', price: 2500, zone: 'yard', r: 2.2, cat: 'Decor', note: 'Visible from the highway. Probably.' },
  { id: 'tireStack', name: 'Tire stand', price: 20, zone: 'any', r: 0.5, cat: 'Decor', note: 'A low stand: set real tires on top of it' },
  { id: 'drum', name: 'Oil drum', price: 10, zone: 'any', r: 0.4, cat: 'Decor' },
  { id: 'picnic', name: 'Picnic table', price: 60, zone: 'yard', r: 1.0, cat: 'Yard' },
  { id: 'grill', name: 'Barbecue grill', price: 80, zone: 'yard', r: 0.5, cat: 'Yard' },
];
/** the build menu is DECORATIONS AND FURNISHINGS ONLY (fences, yard, storage, garage equipment, office, decor). Walls, floors, roofs, foundations and wall cuts are no longer for sale:
 *  what you already built stays standing (and can still be moved, stored or sold); the house itself grows through the staged upgrades (U, worlds/upgrades.js). */
export const BUILD_ITEMS = ALL_BUILD_ITEMS.filter(b => !b.struct && !b.cut);
export const isDecoration = id => BUILD_ITEMS.some(b => b.id === id);
export const buildById = Object.fromEntries(ALL_BUILD_ITEMS.map(b => [b.id, b]));   // (everything, so old pieces still resolve)
/** build categories in menu order, and the item to land on when you jump to one */
export const BUILD_CATS = [...new Set(BUILD_ITEMS.map(b => b.cat))];
export const nextCatItem = (itemId, d) => { const c = Math.max(0, BUILD_CATS.indexOf(buildById[itemId]?.cat)), n = BUILD_CATS[(c + d + BUILD_CATS.length) % BUILD_CATS.length]; return BUILD_ITEMS.find(b => b.cat === n).id; };
/** the next item within the same category (mouse wheel while placing) */
export const nextInCat = (itemId, d) => { const list = BUILD_ITEMS.filter(b => b.cat === buildById[itemId]?.cat), i = list.findIndex(b => b.id === itemId); if (!list.length) return BUILD_ITEMS[0].id; return list[(i + d + list.length) % list.length].id; };
/** build hotbar (keys 1-8): [{ id, mat? } | null] x 8, saved with the home. Building pieces fill it until you rebind slots. */
export const HOTBAR_N = 8;
const HOTBAR_DEFAULT = ['workbench', 'shelfSupplies', 'toolChest', 'neon', 'flamingo', 'picnic', 'fenceWood', 'drum'];
export const hotbar = () => Array.from({ length: HOTBAR_N }, (_, i) => { const h = game.home?.hotbar; if (h && h[i] !== undefined) return h[i] && isDecoration(h[i].id) ? h[i] : null; return isDecoration(HOTBAR_DEFAULT[i]) ? { id: HOTBAR_DEFAULT[i] } : null; });
export function bindHotbar(i, id, mat) {
  const h = hotbar().map(e => (e && e.id === id && (e.mat || null) === (mat || null) ? null : e));   // one slot per piece+material: binding it again moves it
  h[i] = { id, ...(mat ? { mat } : {}) };
  game.home = { ...game.home, hotbar: h }; save(); say(`Hotbar ${i + 1}: ${buildById[id].name.replace(/ \(.*\)/, '')}${mat ? ` (${MATERIALS.find(m => m.id === mat)?.name})` : ''}`);
}
/** garage-local coordinates of a world point */
export function homeLocal(x, z) { const dx = x - G.x, dz = z - G.z, c = Math.cos(G.rot), s = Math.sin(G.rot); return { lx: dx * c - dz * s, lz: dx * s + dz * c }; }
/** inside the garage building or its attached office (m > 0 shrinks the box, m < 0 grows it) */
const insideGarage = (lx, lz, m = 0) => (Math.abs(lx) < 7 - m && Math.abs(lz) < 6 - m) || inOffice(lx, lz, m) || inSideBay(lx, lz, m) || inExtension(garageLevelOf(ownedStages(game.home)), lx, lz, m);
export const onProperty = (x, z) => { const { lx, lz } = homeLocal(x, z); return Math.abs(lx) < PROPERTY.w / 2 && Math.abs(lz - 8) < PROPERTY.d / 2 + 6; };
/** can this item go here? → '' or why not */
/** why a building piece can't go here ('' = it can). x, z, ry are world values (the snapped ones); the rules run in garage-local metres. */
function structWhy(item, x, z, ry) {
  const l = homeLocal(x, z), ryl = ry - G.rot;
  for (const [px, pz] of probePoints(item.id, l.lx, l.lz, ryl)) {
    if (!(Math.abs(px) < PROPERTY.w / 2 && Math.abs(pz - 8) < PROPERTY.d / 2 + 6)) return "That's past your property line.";
    if (px > 18 && px < 26 && pz > -6 && pz < 8) return 'Keep the camper and its porch clear.';
    if (Math.abs(px) < STALL.inner + STALL.d + 1 && pz > LANE.z0 - 0.01 && pz < lotZ1(upgradeLevel('parking')) + 1) return 'Keep the customer lot clear: the drive lane and the parking bays.';
    if (Math.abs(px) < LANE.half + 1 && pz > LANE.z0 && pz < LANE.z1) return 'Keep the driveway clear.';
  }
  if (inBuilding(item.id, l.lx, l.lz)) return "That's where the garage already is.";
  const existing = game.props.filter(q => isPiece(q.id)).map(q => { const m = homeLocal(q.x, q.z); return { id: q.id, x: m.lx, z: m.lz, ry: (q.ry || 0) - G.rot }; });
  if (conflicts(item.id, l.lx, l.lz, ryl, existing)) return 'Something is already built there.';
  if (!supported(item.id, l.lx, l.lz, ryl, existing)) return 'Build a foundation slab there first.';
  return '';
}
/** snap a free world point to a building piece's grid → { x, z, ry } in world terms */
export function snapWorld(item, x, z) {
  const l = homeLocal(x, z), s = snapPiece(item.id, l.lx, l.lz), [wx, wz] = toWorld(G, s.x, s.z);
  return { x: wx, z: wz, ry: G.rot + s.ry };
}
/** garage-local points of the placed foundation slabs */
const foundationsLocal = () => game.props.filter(q => q.id === 'foundation').map(q => { const m = homeLocal(q.x, q.z); return { x: m.lx, z: m.lz }; });
export const openingKeys = () => { const own = game.home?.openings || [], lv = [SIDE_BAY.cut, ...levelOpenings(garageLevelOf(ownedStages(game.home)))]; return [...new Set([...own, ...lv])]; };   // the side bay's walk-through is always open
/** the original-wall opening nearest a world point → { key, x, z, ry } in world terms, or null */
export function snapCutWorld(x, z) {
  const l = homeLocal(x, z), s = snapCut(l.lx, l.lz); if (!s) return null;
  const [wx, wz] = toWorld(G, s.x, s.z); return { key: s.key, x: wx, z: wz, ry: G.rot + s.ry };
}
function cutWhy(item, x, z) {
  const l = homeLocal(x, z), s = snapCut(l.lx, l.lz);
  if (!s) return "Aim at the garage's right wall or its back wall.";
  return openWhy(s, foundationsLocal(), openingKeys()) || (!creative() && game.cash < item.price ? `Not enough cash ($${item.price}).` : '');
}
/** the garage level this save has (0 = Walt's shop, worlds/garageLevels.js) */
export const garageLevel = () => garageLevelOf(ownedStages(game.home));
/** a wall item (the pegboard) whose wall is gone (the back wall opens at garage level 1) moves to the bench wall on the extension's west side */
export function ensureWallItemsOnWalls() {
  const level = garageLevel(); let moved = 0;
  if (level && !game.home.rearBenchLayout) {
    const [oldX, oldZ] = toWorld(G, -3, -5.2);
    const bench = game.props.find(p => p.starter && p.id === 'workbench' && Math.hypot(p.x - oldX, p.z - oldZ) < 0.05 && Math.cos(p.ry - G.rot) > 0.999);
    if (bench) {
      const [x, z] = toWorld(G, -12.35, -10);
      // Rotate the benchtop contents with the bench, including the inherited letter.
      game.items = game.items.map(item => {
        if (!onBench(item, bench)) return item;
        const nx = x + item.z - bench.z, nz = z - (item.x - bench.x);
        const dy = groundHeight(nx, nz) - height(nx, nz) - groundHeight(item.x, item.z) + height(item.x, item.z);
        return { ...item, x: nx, z: nz, y: item.y + dy, ry: (item.ry || 0) + Math.PI / 2 };
      });
      game.props = game.props.map(p => p === bench ? { ...p, x, z, ry: bench.ry + Math.PI / 2 } : p);
      game.propsV = (game.propsV || 0) + 1;
    }
    game.home = { ...game.home, rearBenchLayout: true };
    save();
  }
  game.props = game.props.map(p => {
    const item = buildById[p.id]; if (!item?.wallMount) return p;
    const opt = { ...WALL_MOUNT, along: (item.wallLen || 0) / 2, level }, here = wallSnap(G, p.x, p.z, { ...opt, reach: WALL_MOUNT.offset + 0.1 });
    if (here) return p;
    const [bx, bz] = toWorld(G, -12.6, -10), s = wallSnap(G, bx, bz, { ...opt, reach: 3 }); if (!s) return p;
    moved++; return { ...p, x: s.x, z: s.z, ry: s.ry };
  });
  if (moved) { game.propsV = (game.propsV || 0) + 1; save(); say("Walt's pegboard went up on the new bench wall (the old back wall is open now)."); }
}
/** a lift snaps to the nearest bay spot within reach of where you aim (worlds/garageLevels.js) → { x, z, ry } in world terms, or null */
export function snapLiftWorld(x, z) {
  const l = homeLocal(x, z), b = nearestBay(garageLevel(), l.lx, l.lz, 3.5, true); if (!b) return null;
  const [wx, wz] = toWorld(G, b.x, b.z); return { x: wx, z: wz, ry: G.rot + b.ry };
}
/** wall-mounted furniture (the pegboard) stands this far off the wall and snaps to the nearest one within `reach` of where you aim */
export const WALL_MOUNT = { offset: 0.15, reach: 3 };
export function placeWhy(item, x, z, moving = false, ry = 0, mat) {
  if (item.cut) return cutWhy(item, x, z);
  const { lx, lz } = homeLocal(x, z);
  if (!onProperty(x, z)) return "That's past your property line.";
  if (item.struct) { const price = piecePrice(item.id, mat || DEFAULT_MAT); return structWhy(item, x, z, ry) || (!moving && !creative() && game.cash < price ? `Not enough cash ($${price}).` : ''); }
  if (inOffice(lx, lz, -0.4) && item.zone !== 'yard' && !['Office', 'Decor', 'Storage'].includes(item.cat)) return 'Shop tools belong in the garage bay, not the office.';
  if (inOffice(lx, lz, -0.4) && !(item.zone !== 'yard' && wingFree(lx, lz, item.r))) return item.zone === 'yard' ? 'That goes outside, in the yard.' : 'No room there: keep reception, the bathroom, stairs and walkways clear. The back office under the loft is free.';
  if (lx > 18 && lx < 26 && lz > -6 && lz < 8) return 'Keep the camper and its porch clear.';
  if (Math.abs(lx) < STALL.inner + STALL.d + 1 && lz > LANE.z0 && lz < lotZ1(upgradeLevel('parking')) + 1) return 'Keep the customer lot clear: the drive lane and the parking bays.';
  const inG = insideGarage(lx, lz, item.wallMount ? 0 : 0.5), wall = insideGarage(lx, lz, -0.6) && !inG;
  if (wall) return 'Too close to the garage wall.';
  if (item.zone === 'garage' && !inG) return 'That goes inside the garage.';
  if (item.wallMount && !wallSnap(G, x, z, { ...WALL_MOUNT, along: (item.wallLen || 0) / 2, reach: WALL_MOUNT.offset + 0.1, level: garageLevel() })) return 'That mounts on a garage wall: aim at one.';
  if (item.zone === 'yard' && insideGarage(lx, lz, -0.6)) return 'That goes outside, in the yard.';
  if (inG && item.zone !== 'yard' && !item.carBay && Math.abs(lx) < 1.6 && lz > -3 && lz < 2) return "Keep the lift bay clear for customers' cars.";
  if (inG && item.zone !== 'yard' && onBugSpot(lx, lz)) return "Keep the Bug's spot clear.";
  if (Math.abs(lx) < LANE.half && lz > LANE.z0 && lz < LANE.z1 && item.r > 0) return 'Keep the driveway clear.';
  if (!moving && !creative() && game.cash < item.price) return `Not enough cash ($${item.price}).`;
  return '';
}
/** build mode is holding a blueprint (something you can build by hand), not a ready-made piece to buy: the build menu's "Buy ready-made" sets bm.buy to that item */
export const asBlueprint = bm => !!bm && isBlueprintable(bm.item) && bm.buy !== bm.item && !bm.moving;
export function placeProp(id, x, z, ry, mat, bp = false) {
  if (!isDecoration(id)) { say('Building is for decorations now. The house itself grows through Upgrades (U).'); return false; }
  const item = buildById[id], why = placeWhy(item, x, z, bp, ry, mat); if (why) { say(why); return false; }   // (a blueprint costs no cash: the moving flag skips the cash check)
  if (bp && isBlueprintable(id)) {   // a blueprint: the ghost stays where you put it until you bring the materials and build it (game/bpWork.js)
    game.props = [...game.props, { uid: allocUid(game.nextUid, 'props', game.props, storedProps()), id, x, z, ry, bp: newBp(), paid: 0 }];
    game.propsV = (game.propsV || 0) + 1; save(); say(`Blueprint down: ${item.name.replace(/ \(.*\)/, '').toLowerCase()}. It needs ${costText(id)}: press E at it to put them in, then hold left click with the wrench.`); return true;
  }
  if (item.cut) {   // cut a doorway through an original wall: no prop, just an entry in the opening list
    const l = homeLocal(x, z), seg = snapCut(l.lx, l.lz);
    const free = creative(); if (!free) addCash(-item.price, `Built: ${item.name}`);
    game.home = { ...game.home, openings: [...openingKeys(), seg.key], ...(free ? { freeOpenings: [...(game.home.freeOpenings || []), seg.key] } : {}) }; game.propsV = (game.propsV || 0) + 1; save();
    say(`Cut a doorway through the garage's ${seg.wall === 'R' ? 'right' : 'back'} wall (${free ? 'creative: free' : `−$${item.price}`})`); return true;
  }
  const m = item.struct ? (mat || DEFAULT_MAT) : undefined, price = item.struct ? piecePrice(id, m) : item.price;
  const free = creative(); if (!free) addCash(-price, `Built: ${item.name}`);
  game.props = [...game.props, { uid: allocUid(game.nextUid, 'props', game.props, storedProps()), id, x, z, ry, ...(m ? { mat: m } : {}), ...(free ? { free: true } : { paid: price }) }];
  game.propsV = (game.propsV || 0) + 1; save(); say(`Built: ${item.name}${m ? `, ${matName(m).toLowerCase()}` : ''} (${free ? 'creative: free' : `−$${price}`})`); return true;
}
/** nearest cut doorway to a world point: { key, d } or null */
export function nearestOpening(x, z) {
  const l = homeLocal(x, z); let best = null;
  for (const k of openingKeys()) { if (k === SIDE_BAY.cut) continue; const s = segByKey(k), d = Math.hypot(s.x - l.lx, s.z - l.lz); if (!best || d < best.d) best = { key: k, d }; }
  return best;
}
/** wall a cut doorway back up (50% back) */
export function closeOpening(key) {
  const wasFree = (game.home.freeOpenings || []).includes(key);
  game.home = { ...game.home, openings: openingKeys().filter(k => k !== key), freeOpenings: (game.home.freeOpenings || []).filter(k => k !== key) }; game.propsV = (game.propsV || 0) + 1;
  const back = wasFree ? 0 : OPENING_PRICE; addCash(back, 'Doorway refund'); save(); say(`Closed the doorway (+$${back})`);
}
/** Walt's own fixtures: you can move them, never scrap them (nothing of the inherited garage gets erased).
 *  Batched by when each batch was added, so old saves pick up new batches without re-seeding what's already there. */
const STARTER_FIXTURES_V1 = [
  ['shelfTires', -6.5, -2.4, Math.PI / 2], ['shelfTires', -6.5, 0, Math.PI / 2], ['shelfTires', -6.5, 2.4, Math.PI / 2],
  ['shelfSupplies', 6.5, -3.0, -Math.PI / 2], ['shelfSupplies', 6.5, -0.6, -Math.PI / 2],
];
// compressor, engine-on-a-stand and the loose tire stack: the workbench stays put (loose parts and a toolbox sit on it, see game/loot.js BENCH_TOP)
const STARTER_FIXTURES_V2 = [
  ['compressor', 0.3, -5.4, 0], ['engineOnStand', -4.3, 0.9, Math.PI / 2],
];
export const STARTER_FIXTURES = [...STARTER_FIXTURES_V1, ...STARTER_FIXTURES_V2, ...STARTER_FIXTURES_V3];
/** a NEW game (home.lean, Chris Nov 26-27: start minimal, craft more racks at the bench): one tire shelf (the Bug's wheels), one supply shelf (her loose parts),
 *  and an empty engine stand where Walt's spare engine stood (her engine goes on it to get the plugs in) */
const STARTER_LEAN_V1 = [['shelfTires', -6.5, 0, Math.PI / 2], ['shelfSupplies', 6.5, -3.0, -Math.PI / 2]];
const STARTER_LEAN_V2 = [['compressor', 0.3, -5.4, 0], ['engineStand', -4.3, 0.9, Math.PI / 2]];
// ---------------- equipment stages (Upgrades > Equipment; worlds/upgrades.js `props`) ----------------
const SPOT_NEAR = 0.6;   // a prop of the right kind this close to a stage's spot fills it
const spotsOf = st => st.props.map(([id, lx, lz, ry]) => { const [x, z] = toWorld(G, lx, lz); return { id, x, z, ry: G.rot + ry }; });
const fills = (q, sp) => q.id === sp.id && !q.bp && Math.hypot(q.x - sp.x, q.z - sp.z) < SPOT_NEAR;
/** set a bought equipment stage's pieces up at their spots (a spot that already has one is left as it is) */
setStageBuilt(st => placeStageProps(st));
export function placeStageProps(st) {
  const add = spotsOf(st).filter(sp => !game.props.some(q => fills(q, sp))).map(sp => ({ uid: allocUid(game.nextUid, 'props', game.props, storedProps()), ...sp }));
  if (!add.length) return 0;
  game.props = [...game.props, ...add]; game.propsV = (game.propsV || 0) + 1; save(); return add.length;
}
/** how many of a kind a save started with (Walt's shelves are counted per spot instead, see ensureEquipmentStages) */
const starterCount = id => [...(game.home.lean ? [...STARTER_LEAN_V1, ...STARTER_LEAN_V2] : [...STARTER_FIXTURES_V1, ...STARTER_FIXTURES_V2]), ...STARTER_FIXTURES_V3].filter(f => f[0] === id).length;
/** saves from before Dec 5 bought equipment in the build menu (gone): a stage counts as bought when its spots are already filled, or when the
 *  save has as many extra of that kind as the stage sets up; one of those sitting in storage (which only the build menu could empty) is set up
 *  at the stage's spot. Never charges, never takes anything away. */
export function ensureEquipmentStages() {
  const owned = ownedStages(game.home), got = [];
  for (const st of STAGES) {
    if (!st.props || owned.has(st.id)) continue;
    const spots = spotsOf(st), all = [...game.props, ...storedProps()];
    const enough = [...new Set(spots.map(sp => sp.id))].every(id => all.filter(q => q.id === id && !q.bp).length - starterCount(id) >= spots.filter(sp => sp.id === id).length);
    if (!spots.every(sp => game.props.some(q => fills(q, sp))) && !enough) continue;
    got.push(st.id);
    for (const sp of spots) {
      if (game.props.some(q => fills(q, sp)) || game.props.filter(q => q.id === sp.id && !q.bp).length - starterCount(sp.id) >= spots.filter(o => o.id === sp.id).length) continue;
      const box = storedProps().find(q => q.id === sp.id); if (!box) continue;
      const r = unstoreMove(game.props, storedProps(), box.uid, sp.x, sp.z, sp.ry, () => allocUid(game.nextUid, 'props', game.props, storedProps()));
      if (r) { game.props = r.props; game.home = { ...game.home, stored: r.stored }; game.propsV = (game.propsV || 0) + 1; }
    }
  }
  if (got.length) { game.home = { ...game.home, stages: [...new Set([...(game.home.stages || []), ...got])] }; save(); }
}
/** the pile of bald tires and the decorative tire stack are gone: four real worn tires lie where they were (once per save; skipped if the old pile was already hauled off) */
export function ensureShopTires() {
  if ((game.home.tiresV || 0) >= 1) return;
  game.home = { ...game.home, tiresV: 1 };
  if (!isCleared('j-tires')) for (const t of wornTires()) {
    const { lx, lz, ry, ...item } = t, [x, z] = toWorld(G, lx, lz);
    game.items.push({ uid: allocUid(game.nextUid, 'items', game.items), ...item, loc: 'world', x, z, y: 0, ry: G.rot + ry });
  }
  save();
}
/** once per save: a Bug still standing where it used to be (on the lift) moves to its side bay, so the lift is free for customers */
export function ensureBugBay() {
  if (game.home.bugBayV) return;
  game.home = { ...game.home, bugBayV: 1 };
  const [ox, oz] = toWorld(G, OLD_BUG_SPOT.x, OLD_BUG_SPOT.z), [nx, nz] = toWorld(G, BUG_BAY.x, BUG_BAY.z), there = p => !!p && Math.hypot(p.x - ox, p.z - oz) < 1.5;
  const bp = game.fleet?.bug?.pose;
  if (there(bp)) game.fleet = { ...game.fleet, bug: { ...game.fleet.bug, pose: { ...bp, x: nx, z: nz, h: G.rot } } };
  if (game.active === 'bug' && there(game.pose)) game.pose = { ...game.pose, x: nx, z: nz, h: G.rot };
  save();
}
// ---------------- the yard cleanup (rules: yardTires.js) ----------------
export const tirePileWorld = (() => { const [x, z] = toWorld(G, TIRE_PILE.lx, TIRE_PILE.lz); return { x, z }; })();
/** a NEW game: the old tires lie all over the property (this takes the place of the four that used to wait on the front shelf) */
export function spawnYardTires() {
  if (game.home.yard) return;
  game.home = { ...game.home, tiresV: 1, yard: { done: false } };
  for (const t of yardTires()) {
    const { lx, lz, ry, ...item } = t, [x, z] = toWorld(G, lx, lz);
    game.items.push({ uid: allocUid(game.nextUid, 'items', game.items), ...item, loc: 'world', x, z, ry: G.rot + ry });
  }
  game.items = [...game.items]; save();
}
/** throw the bald tire in your hands on the pile */
export function scrapTire() {
  const it = game.items.find(i => i.loc === 'hand'); if (!it) return;
  if (!isScrapTire(it)) { say(it.cust ? 'That is a customer wheel. Better not.' : 'That one still has rubber on it: set it on a tire rack.'); return; }
  game.items = game.items.filter(i => i !== it);
  game.home = { ...game.home, tiresScrapped: (game.home.tiresScrapped || 0) + 1 };
  addCash(JUNK_TIRE_PAY, 'Scrap tire'); say(`Onto the pile (+$${JUNK_TIRE_PAY}).`); save();
}
/** run now and then while playing: notices when the last yard tire is dealt with */
export function tickYard() {
  if (settleStacks(game.items)) { game.items = [...game.items]; save(); }
  const next = yardCheck(game.home, game.items); if (next === game.home) return;
  game.home = next; save(); say('That is the last of the old tires. Flip the OPEN switch when you are ready for customers.');
}
export const yardProgress = () => (yardBlocks(game.home) ? { left: yardLeft(game.items), total: YARD_TOTAL, pay: JUNK_TIRE_PAY } : null);

/** grandpa's letter is a normal item now (once per save): it lies on the workbench where the old fixed letter was. Skipped if one already exists. */
export function ensureLetterItem() {
  if ((game.home.letterV || 0) >= 2) return;
  game.home = { ...game.home, letterV: 2 };
  const [x, z] = toWorld(G, -2.6, -5.25), top = groundHeight(x, z) - height(x, z) + 0.985;   // the bench top stands on the garage slab (V1 put the paper 0.12 m inside it)
  const have = game.items.find(i => i.kind === 'memento' && i.id === 'letter');
  if (!have) game.items.push({ uid: allocUid(game.nextUid, 'items', game.items), kind: 'memento', id: 'letter', loc: 'world', x, z, y: top, ry: G.rot + 0.2 });
  else if (have.loc === 'world' && !have.wall && have.y === 0.98) { have.y = top; game.items = [...game.items]; }   // V1 letter still where it spawned: lift it onto the bench top
  save();
}
/** the loose drums and jerry can (once per save): real items in the garage's front-left corner, not scenery */
export function ensureJunkItems() {
  if ((game.home.junkV || 0) >= 2) return;
  const had = (game.home.junkV || 0) >= 1;
  game.home = { ...game.home, junkV: 2 };
  for (const [id, lx, lz] of [['drum', -5.6, 3.5], ['drum', -5.0, 3.9], ['jerrycan', -5.5, 2.8], ['crate', -5.5, 1.6], ['engineblock', -5.3, 0.6]].slice(had ? 3 : 0).filter(([, lx]) => !(game.home.lean && lx === -5.0))) {   // a new game has one drum, not two (minimal stock)
    const [x, z] = toWorld(G, lx, lz);
    game.items.push({ uid: allocUid(game.nextUid, 'items', game.items), kind: 'junk', id, loc: 'world', x, z, y: groundHeight(x, z) - height(x, z), ry: G.rot });
  }
  save();
}
/** pieces built before the grid was aligned to the garage (grid version 1) move 1 m along x, once, so they sit on the new grid */
export function migrateGrid() {
  if (game.home.gridV >= 2) return;
  const had = game.props.some(p => isPiece(p.id));
  if (had) { game.props = game.props.map(p => (isPiece(p.id) ? { ...p, x: p.x + Math.cos(G.rot) } : p)); game.propsV = (game.propsV || 0) + 1; }
  game.home = { ...game.home, gridV: 2 }; save();
}
/** seed Walt's movable fixtures once per save, in batches: old saves (fixtures: true, from before V2 existed) only get the new batch */
export function ensureStarterFixtures() {
  const v = seededV(game.home); if (v >= 3) return;
  const lean = !!game.home.lean, batch = [...(v < 1 ? (lean ? STARTER_LEAN_V1 : STARTER_FIXTURES_V1) : []), ...(v < 2 ? (lean ? STARTER_LEAN_V2 : STARTER_FIXTURES_V2) : []), ...STARTER_FIXTURES_V3];
  const add = batch.map(([id, lx, lz, ry]) => { const [x, z] = toWorld(G, lx, lz); return { uid: allocUid(game.nextUid, 'props', game.props, storedProps()), id, x, z, ry: G.rot + ry, starter: true }; });
  game.props = [...game.props, ...add]; game.propsV = (game.propsV || 0) + 1;
  game.home = { ...game.home, fixtures: true, fixturesV: 3 }; save();
}
const propHit = (x, z, max) => game.props.filter(q => !isPiece(q.id)).map(q => [q, Math.hypot(q.x - x, q.z - z)]).filter(([, d]) => d < max).sort((a, b) => a[1] - b[1])[0]?.[0];
/** build mode, V: pick the nearest placed thing up to move it (free). It stays where it is until you put it down. */
export function startMove(x, z) {
  const p = propHit(x, z, 3.5); if (!p) { say('Nothing to move here. (Building pieces stay put: take one down with X for 50% back and rebuild it.)'); return false; }
  game.buildMode = { ...game.buildMode, item: p.id, ry: p.ry || 0, moving: { uid: p.uid, x: p.x, z: p.z, ry: p.ry || 0 } };
  say(`Moving the ${buildById[p.id].name.toLowerCase()}: look where it goes, E to put it down, B to cancel`); return true;
}
/** Stage 4a: stored props live in game.home.stored (saved with home; absent in old saves) */
export const storedProps = () => storedOf(game.home);
/** Admin (testing): put a prop down for free, 2 m in front of you. Returns true if it landed inside the garage. */
export function adminAddProp(id, dist = 2) {
  const x = game.pos.x + game.face.x * dist, z = game.pos.z + game.face.z * dist;
  game.props = [...game.props, { uid: allocUid(game.nextUid, 'props', game.props, storedProps()), id, x, z, ry: 0, free: true }];
  game.propsV = (game.propsV || 0) + 1; save(); return hasInGarage(id);
}
/** the bench / pegboard is going away: what lay on it falls to the floor (items.js world items; hung tools become loose tools) */
function dropFixtureItems(p) {
  const moves = p.id === 'workbench' ? benchDrops(game.items, p) : p.id === 'pegboard' ? pegDrops(game.items, p) : [];
  if (!moves.length) return;
  const by = new Map(moves.map(m => [m.uid, m.patch]));
  game.items = game.items.map(i => { const q = by.get(i.uid); if (!q) return i; const n = { ...i, ...q }; delete n.spot; delete n.peg; return n; });
  save(); say(`${moves.length === 1 ? 'Something fell' : `${moves.length} things fell`} to the floor`);
}
export function storeProp(uidN) {
  const p = game.props.find(q => q.uid === uidN); if (!p) return false;
  if (isPiece(p.id)) { say('Building pieces cannot be stored: take them down with X.'); return false; }
  if (p.bp) { say('That is still a blueprint: finish it, or take it down with X (what you put in comes back).'); return false; }
  dropRackTires(uidN, game.props, buildById, G, groundHeight); dropFixtureItems(p); spillBin(p);
  const r = storeMove(game.props, storedProps(), uidN); game.props = r.props; game.home = { ...game.home, stored: r.stored };
  game.propsV = (game.propsV || 0) + 1; save(); say(`Stored the ${buildById[p.id].name.toLowerCase()} (take it out from the build menu, B)`); return true;
}
/** put a stored prop back on the property; returns '' on success or the reason it cannot go there */
export function unstoreProp(uidN, x, z, ry) {
  const p = storedProps().find(q => q.uid === uidN); if (!p) return 'Not in storage.';
  const why = placeWhy(buildById[p.id], x, z, true); if (why) return why;
  const r = unstoreMove(game.props, storedProps(), uidN, x, z, ry, () => allocUid(game.nextUid, 'props', game.props, storedProps())); game.props = r.props; game.home = { ...game.home, stored: r.stored };
  game.propsV = (game.propsV || 0) + 1; save(); return '';
}
/** build menu: pick a stored item to place; reuses the move ghost (E / click sets it down) */
export function startPlaceStored(uidN) {
  const p = storedProps().find(q => q.uid === uidN); if (!p) return false;
  game.buildMode = { ...game.buildMode, item: p.id, ry: p.ry || 0, moving: { uid: p.uid, x: 0, z: 0, ry: p.ry || 0, stored: true } };
  say(`Placing the ${buildById[p.id].name.toLowerCase()} from storage: E to put it down, B to cancel`); return true;
}
export function movePropTo(uidN, x, z, ry) {
  if (storedProps().some(q => q.uid === uidN) && !game.props.some(q => q.uid === uidN)) { const w = unstoreProp(uidN, x, z, ry); if (w) { say(w); return false; } say('Placed from storage'); return true; }
  const p = game.props.find(q => q.uid === uidN), item = p && buildById[p.id]; if (!item) return false;
  const why = placeWhy(item, x, z, true); if (why) { say(why); return false; }
  game.props = game.props.map(q => (q.uid === uidN ? { ...q, x, z, ry } : q)); game.propsV = (game.propsV || 0) + 1; save();
  say(`Moved the ${item.name.toLowerCase()}`); return true;
}
export function removeProp(uidN) {
  const p = game.props.find(q => q.uid === uidN); if (!p) return;
  if (isPiece(p.id)) {
    const l = homeLocal(p.x, p.z), all = game.props.filter(q => isPiece(q.id)).map(q => { const m = homeLocal(q.x, q.z); return { id: q.id, x: m.lx, z: m.lz, ry: (q.ry || 0) - G.rot, uid: q.uid }; });
    if (dependents(all.find(q => q.uid === p.uid), all).length) return say('Take the walls, floor and roof off that foundation first.');
  }
  dropRackTires(uidN, game.props, buildById, G, groundHeight); dropFixtureItems(p); spillBin(p);
  if (p.bp || (p.made && typeof p.made === 'object')) {   // built by hand: the materials come back, not cash (canon #024)
    const mb = refundMats(p);
    game.mats = addMats(game.mats, mb); game.props = game.props.filter(q => q.uid !== uidN); game.propsV = (game.propsV || 0) + 1; save();
    return say(`Took down the ${p.bp ? 'blueprint for the ' : ''}${buildById[p.id].name.replace(/ \(.*\)/, '').toLowerCase()}${matsText(mb) ? ` (${matsText(mb)} back)` : ''}`);
  }
  const back = refundOf(p, isPiece(p.id) ? piecePrice(p.id, matOf(p)) : buildById[p.id].price);   // 100% back (canon #024)   // built in creative mode: nothing back
  game.props = game.props.filter(q => q.uid !== uidN); game.propsV = (game.propsV || 0) + 1; addCash(back, 'Took down a prop (refund)'); save(); say(`Took down the ${buildById[p.id].name.toLowerCase()} (+$${back})`);
}
const DRESS_C = dressingCircles().map(([cx, cz, r]) => { const [wx, wz] = toWorld(G, cx, cz); return [wx, wz, r, 99]; });   // dumpster + truck tires
let cache = { v: -1, list: [] };
/** colliders for props you have built: [x, z, r, top]. Long things (shelving) get a row of circles along their length. */
export function propObstacles() {
  const v = game.propsV || 0, mv = game.buildMode?.moving?.uid || 0, office = upgradeLevel('office') >= 1;
  const ud = officeLevelOf(ownedStages(game.home)) >= 3 ? WING_UP.door : null;   // office level 3: Walt's loft opens into the team room at loft height
  const wc = wallCircles(openingKeys()).map(([cx, cz, r]) => { const [wx, wz] = toWorld(G, cx, cz), upper = ud && Math.abs(cx - OFFICE.x0) < 0.01 && cz > ud.z0 + 0.01 && cz < ud.z1 - 0.01; return [wx, wz, r, upper ? G.y + 2.7 : 99]; });
  const extC = extensionWallCircles(garageLevelOf(ownedStages(game.home))).map(([cx, cz, r]) => { const [wx, wz] = toWorld(G, cx, cz); return [wx, wz, r, 99]; });
  const ol = officeLevelOf(ownedStages(game.home)), wing = ol >= 1;
  // tops and bottoms in office.js are above the garage slab; the walker compares them with its own height in the world, so they are lifted by G.y here
  const annexC = office ? (wing ? wingWallCircles(ol) : annexWallCircles()).map(([cx, cz, r, top = 99, bottom]) => { const [wx, wz] = toWorld(G, cx, cz), t = top === 99 ? 99 : G.y + top; return bottom == null ? [wx, wz, r, t] : [wx, wz, r, t, G.y + bottom]; }) : [];
  if (cache.v !== v || cache.nOpen !== openingKeys().length || cache.nExt !== extC.length || cache.n !== game.props.length || cache.mv !== mv || cache.office !== office || cache.wing !== ol) cache = { v, mv, office, wing: ol, nExt: extC.length, nOpen: openingKeys().length, n: game.props.length, list: [...wc, ...extC, ...annexC, ...DRESS_C, ...game.props.filter(p => p.uid !== mv && (isPiece(p.id) || buildById[p.id]?.r > 0)).flatMap(p => {
    if (isPiece(p.id)) { const m = homeLocal(p.x, p.z); return pieceCircles(p.id, m.lx, m.lz, (p.ry || 0) - G.rot).map(([cx, cz, r]) => { const [wx, wz] = toWorld(G, cx, cz); return [wx, wz, r, 99]; }); }
    const it = buildById[p.id], ry = p.ry || 0;
    const furniture = circles => circles.map(c => Object.assign(c, { furniture: true }));
    if (it.posts) return furniture(localCircles(p, it.posts));   // car lift: just the two posts, the car drives between
    if (it.wallMount) return [];   // wall-mounted (pegboard): nothing to bump into
    if (!it.len) return furniture([[p.x, p.z, it.r, 99]]);
    const n = Math.ceil(it.len / 0.8), c = Math.cos(ry), s = Math.sin(ry);
    return furniture(Array.from({ length: n + 1 }, (_, i) => { const t = (i / n - 0.5) * (it.len - 0.4); return [p.x + c * t, p.z - s * t, it.r, 99]; }));
  })] };
  const gl = garageLevelOf(ownedStages(game.home));
  const fkey = `${v}|${game.props.length}|${gl}|${wing}`;
  if (cache.floorsV !== fkey) {   // the walkable pieces follow the same cache (rotation 0 only: the garage is not rotated)
    dynFloors.length = 0;
    const ext = extension(gl);   // the extension's slab (county.js FLOORS only knows Walt's): feet and wheels stand on it, not 12 cm inside it
    if (ext) { const [x0, z0] = toWorld(G, -13.6, ext.z0 - 0.6), [x1, z1] = toWorld(G, 7.6, -6.3); dynFloors.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), top: G.y + 0.12 }); }
    if (wing) { const [x0, z0] = toWorld(G, WING.x0, WING.z0), [x1, z1] = toWorld(G, WING.x1, WING.z1); dynFloors.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), top: G.y + 0.12 }); }   // the wing's floor
    for (const p of game.props) { if (!isPiece(p.id)) continue; const m = homeLocal(p.x, p.z), f = floorRect(p.id, m.lx, m.lz); if (!f) continue; const [x0, z0] = toWorld(G, f.x0, f.z0), [x1, z1] = toWorld(G, f.x1, f.z1); dynFloors.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), top: height(p.x, p.z) + f.top }); }
    cache.floorsV = fkey;
  }
  return cache.list;
}

// ---------------- scrap metal (a stack, not sized items) ----------------
export function addWood(n, quiet = false) { game.mats = { ...game.mats, wood: (game.mats?.wood || 0) + n }; save(); if (!quiet) say(`+${n} wood (${game.mats.wood} total)`); }
export function addScrap(n, quiet = false) { game.mats = { ...game.mats, scrap: (game.mats?.scrap || 0) + n }; save(); if (!quiet) say(`+${n} scrap metal (${game.mats.scrap} total)`); }
/** scrap heaps lying around the county: each gives its metal once. [id, site, lx, lz, amount] */
export const SCRAP_HEAPS = [['h-barn', 'barn', 9.5, 4, 3], ['h-ware', 'warehouse', -9, 6, 4], ['h-ware2', 'warehouse', 9, -5.5, 3], ['h-shack2', 'shack2', 4.5, 2, 2], ['h-pg', 'proving', 9, -2, 4], ['h-shack3', 'shack3', -4, 2.5, 2]]
  .map(([id, site, lx, lz, n]) => { const [x, z] = toWorld(SITES[site], lx, lz); return { id, x, z, n, site }; });
export const heapTaken = id => !!game.home.heaps?.includes(id);
export function takeHeap(id) {
  const h = SCRAP_HEAPS.find(x => x.id === id); if (!h || heapTaken(id)) return;
  game.home = { ...game.home, heaps: [...(game.home.heaps || []), id] }; addScrap(h.n);
}

// ---------------- grandpa's race car (back-right corner of the garage, under a tarp and a pile of boxes) ----------------
export const RACECAR = { lx: 4.3, lz: -2.7, ry: 0, ly: 0.12 };   // ly: stands on the garage slab
export const raceCarWorld = (() => { const [x, z] = toWorld(G, RACECAR.lx, RACECAR.lz); return { x, z, h: G.rot + RACECAR.ry }; })();
export const raceCarStage = () => game.home.raceCarStage ?? (game.home.raceCar ? 1 : 0);
export function uncoverRaceCar() {
  const stage = raceCarStage(); if (stage >= 2) return;
  const next = stage + 1;
  game.home = { ...game.home, raceCarStage: next, raceCar: next === 2 }; save();
  say(next === 1
    ? "You shift the boxes and pull the tarp halfway back. Grandpa's old #7 desert racer is underneath. The rear is still covered."
    : "You pull the rest of the tarp free. The #7 has seized from decades of sitting, but its race shocks and beadlock tires are still there.");
}

// ---------------- waking grandma's Bug: the first start takes a few cranks ----------------
/** has the Bug run since you inherited it? Until then the gas does nothing and E turns the key. */
export const bugAsleep = () => game.active === 'bug' && !game.home.bugFired && !game.dev;
const CRANKS = [
  'Rrr-rrr-rrr-rrr… nothing. Fuel\'s been sitting in there since \'09.',
  'Rrr-rrr-rrr… *pop* — she coughs once and dies. Getting closer.',
];
export function crankBug() {
  if (!bugAsleep() || game.cranking) return;
  const sc = startCheck({ battery: !(game.build?.stripped || []).includes('battery'), litres: fuelOf(game.home, 'bug'), engine: engineStartCheck(game.build?.engineParts), charge: game.build?.batteryCharge });   // the start depends on the real car (rules/fuel.js)
  if (!sc.ok) { say(sc.why); return; }
  game.cranking = true; say('*click* … rrr-rrr-rrr…');
  setTimeout(() => {
    game.cranking = false;
    const n = (game.crankTries = (game.crankTries || 0) + 1);
    if (n <= CRANKS.length) { say(CRANKS[n - 1]); return; }
    game.home = { ...game.home, bugFired: true }; save();
    const clue = pieceClue(game.build?.engineParts);
    say("*BRRRAAAP* — she fires! Grandma's Bug is running for the first time since '09. Walt took half the car apart, and it was the spark plugs the whole time." + (clue ? ' ' + clue : ' Let her warm up, then take her out.'));
  }, 1400);
}

// ---------------- fabrication at the workbench ----------------
/** is this build item placed inside the garage? */
export const hasInGarage = id => game.props.some(p => { const l = homeLocal(p.x, p.z); return p.id === id && !p.bp && insideGarage(l.lx, l.lz); });   // (a blueprint is not there yet)
// Amounts are PROPOSALs.
// The racks and shelves moved off the bench (Phase 1): they are blueprints now, built by hand where they stand (game/blueprints.js).
export const RECIPES = [
  { id: 'shockHoops', name: 'Shock hoops (front + rear)', mats: { steel: 5 }, tools: ['welder', 'bender'], note: 'Tube hoops that carry long-travel shocks and clear big tires. Weld them into the Bug with the welder.' },
];
export function fabricate(id, giveToPlayer, canCarry) {
  const r = RECIPES.find(x => x.id === id); if (!r) return;
  const miss = r.tools.filter(t => !hasInGarage(t)); if (miss.length) return say(`You need a ${miss.map(t => buildById[t].name.toLowerCase()).join(' and a ')} in the garage (Upgrades, U: Equipment).`);
  const short = shortOf(game.mats, r.mats); if (matsText(short)) return say(`Still short ${matsText(short)}.${short.steel ? ' Cut scrap into steel with the angle grinder at the workbench, or order it on the phone.' : ''}`);
  if (!canCarry('fab', id)) return say('Hands full — put that down first.');
  game.mats = addMats(game.mats, r.mats, -1);
  giveToPlayer('fab', id); say(`Cut, bent and tacked together: ${r.name}. Now weld them into the Bug.`);
}

// ---------------- grandpa's trailer: fix it up to live in ----------------
export const TRAILER_UPGRADES = [
  { id: 'roof', name: 'Patch the roof', price: 250, note: 'Stops the leaks. Then you can sleep here (skips ahead to the next customer).' },
  { id: 'porch', name: 'Build a porch', price: 220, note: 'Wooden deck and steps.' },
  { id: 'paint', name: 'Fresh paint', price: 180, note: 'Cream and turquoise, like it was in 1966.' },
  { id: 'ac', name: 'Window A/C unit', price: 380, note: 'It is the desert.' },
  { id: 'lights', name: 'String lights', price: 60, note: 'For the porch. Purely morale.' },
  { id: 'locker', name: 'Gear locker', price: 300, note: 'A steel locker by the door: ten more units of room in your pack.' },
];
export const trailerHas = id => !!game.home.trailer?.includes(id);
/** why a camper stage cannot be bought now ('' = it can): the same rules as the Upgrades screen (worlds/upgrades.js) */
export const trailerWhy = id => (trailerHas(id) ? 'Already done.' : stageWhy('camper-' + id));
export function upgradeTrailer(id) {
  const u = TRAILER_UPGRADES.find(x => x.id === id); if (!u || trailerHas(id)) return;
  const why = trailerWhy(id); if (why) return say(why);
  addCash(-u.price, `Trailer: ${u.name}`); game.home = { ...game.home, trailer: [...(game.home.trailer || []), id] }; save(); say(`Trailer: ${u.name.toLowerCase()} — done.`);
}
export function sleep() {
  if (!trailerHas('roof')) return say('The roof leaks right onto the bed. Patch it first.');
  passFarmTime(((MORNING_HOUR - (game.clock ?? 9) + 24) % 24) || 24); game.home = { ...game.home, jobClock: 1e6 }; game.clock = MORNING_HOUR; passTime(8); save(); say('You sleep like a rock. Morning.');   // (a night's sleep also delivers any ordered parts)
}
