// The upgrade track: Walt's place gets better in STAGES, in five tracks (Garage, Equipment, Office, Camper, Property). Bought with cash, never
// taken down. There is no build mode (Chris, Dec 5: the player builds vehicles, the place grows only through this menu). PURE data + the stage maths: no game state, no imports but lot.js, so it
// tests like structures.js and lot.js do. game/upgrades.js adds the stateful half (buy, what you own).
//
// A stage has an id, a name, a price, a note and `needs` (stage ids that must be owned before it can be bought). Some stages are older than this
// catalog and keep their old save keys (`store`), so saves from before the staged track still read correctly:
//   home.upgrades.lift2 / .parking (levels) / .office,  home.trailer (list of ids),  and for new stages  home.stages (list of ids).
// Effects (PROPOSAL numbers) come from `effectsOf(owned)`: faster hold-to-fit, faster order delivery, a bigger pack.
import { PARKING_LEVELS, rowsAtLevel } from './lot.js';

export const TRACKS = [
  { id: 'garage', name: 'Garage', blurb: 'The workshop: better tools and more bays.' },
  { id: 'equipment', name: 'Equipment', blurb: 'Shop machines and shelving, each set up in its own spot in the shop.' },   // PROPOSAL (tab name and blurb)
  { id: 'office', name: 'Office', blurb: 'The front office: suppliers answer faster and there is more floor.' },
  { id: 'camper', name: 'Camper', blurb: "Grandpa's 1966 trailer: fix it up to live in." },
  { id: 'property', name: 'Property', blurb: 'The yard and the customer lot.' },
];

const L = (track, id, name, price, note, extra = {}) => ({ track, id, name, price, note, needs: [], ...extra });
export const STAGES = [
  // Garage
  L('garage', 'airTools', 'Air tools', 900, 'An air line and impact wrenches: parts come off and go on 30% faster.', { effect: 'holdScale' }),
  L('garage', 'lift2', 'Second car lift', 2200, 'A second two-post lift, bolted down beside the first: two cars up at once.', { store: { key: 'upgrades', name: 'lift2', level: 1 } }),
  L('garage', 'proTools', 'Pro tool wall', 2400, 'A full set of pro tools: half the time at the car.', { needs: ['airTools', 'lift2'], effect: 'holdScale' }),
  // the garage itself grows backward (worlds/garageLevels.js); prices are PROPOSAL
  L('garage', 'garage1', 'Working shop (level 1)', 6000, 'The back wall comes down: a steel-framed extension with 4 bays and a bench wall.', { needs: ['lift2'] }),
  L('garage', 'garage2', 'Pro shop (level 2)', 15000, 'Epoxy floor, bright light rows, 6 bays.', { needs: ['garage1', 'proTools'] }),
  L('garage', 'garage3', 'Race warehouse (level 3)', 38000, 'The full race-team floor: 10 bays and wall racks for whole cars.', { needs: ['garage2'] }),
  // Equipment (was bought in the build menu, gone Dec 5): the same names and prices; buying one sets it up at a fixed spot in the old shop
  // (garage-local [id, x, z, ry], ry relative to the garage), clear of the lift's drive path, the roller door, the office doorway, the walk-
  // through to the side bay and Walt's supply stands on the right wall (game/stock.js). The three machines stand along the back wall right of
  // the compressor, which opens into the extension at garage level 1 (they stay where they are, as the compressor does). Spots and the
  // shelving stages are PROPOSAL.
  L('equipment', 'eq-tireChanger', 'Tire machine', 350, 'Hold a wheel, rim or tire up to it and hold left click: take a tire off, mount one, patch a puncture, inflate (with the compressor).', { props: [['tireChanger', 1.9, -5.1, 0]] }),
  L('equipment', 'eq-batteryCharger', 'Battery charger', 90, 'Set a battery beside it and it charges (needs the garage power on). Charging never fixes a worn-out battery.', { props: [['batteryCharger', 4.7, -5.4, 0]] }),
  L('equipment', 'eq-partsWasher', 'Parts washer', 120, 'Set a dirty part beside it: the pump scrubs the grime off so you can read its real condition. Needs the garage power on.', { props: [['partsWasher', 3.4, -5.3, 0]] }),
  L('equipment', 'eq-welder', 'MIG welder + cart', 450, 'Weld in shock hoops, cages, brackets.', { props: [['welder', -6.35, -4.3, Math.PI / 2]] }),
  L('equipment', 'eq-bender', 'Tube bender', 320, 'Bend tube for hoops and cages. With the welder, the workbench makes shock hoops.', { props: [['bender', -4.5, 5.35, Math.PI]] }),
  L('equipment', 'eq-toolChest', 'Rolling tool chest', 260, 'A tall rolling chest by the door.', { props: [['toolChest', 4.8, 5.4, Math.PI]] }),
  L('equipment', 'eq-tireShelves', 'More tire shelving', 140, "Another of Walt's tire & rim shelves on the left wall, where one of his used to stand.", { props: [['shelfTires', -6.5, -2.4, Math.PI / 2]] }),
  L('equipment', 'eq-supplyShelf', 'More supply shelving', 120, 'A second supply shelf on the right wall: oil, cans and paint.', { props: [['shelfSupplies', 6.5, -0.6, -Math.PI / 2]] }),
  // Office
  L('office', 'phoneLine', 'Business phone line', 500, 'A real line and a supplier contact: orders arrive in 2 hours, not 3.', { effect: 'orderHours' }),
  L('office', 'annex', 'Office back room', 1600, 'A back room off the office, through a cut doorway in its west wall: more floor to work with.', { needs: ['phoneLine'], store: { key: 'upgrades', name: 'office', level: 1 } }),
  L('office', 'supplierAccount', 'Supplier account', 1500, 'A standing account with the suppliers: orders arrive in 1 hour.', { needs: ['annex'], effect: 'orderHours' }),
  // the office grows into a wing west of the old office (worlds/office.js WING; docs/EXPANSION_PLAN.md); price is PROPOSAL
  L('office', 'office1', 'Customer office (level 1)', 3500, 'A new wing: customer door, waiting seats and the back room. The doorway widens so Walt\'s counter serves the wing.', { needs: ['supplierAccount'] }),
  L('office', 'office2', 'Parts counter (level 2)', 6500, 'The back room becomes a parts room with shelving, and a supplier desk goes in across from Walt\'s counter.', { needs: ['office1'] }),
  L('office', 'office3', 'Team room (level 3)', 14000, 'The wing grows a second floor, the team room with a race planning wall: up Walt\'s stair and through a doorway off his loft.', { needs: ['office2'] }),
  // Camper (older stages keep home.trailer; they unlock in the order you would fix a trailer up)
  L('camper', 'camper-roof', 'Patch the roof', 250, 'Stops the leaks. Then you can sleep here (skips ahead to the next customer).', { store: { key: 'trailer', name: 'roof' } }),
  L('camper', 'camper-porch', 'Build a porch', 220, 'Wooden deck and steps.', { needs: ['camper-roof'], store: { key: 'trailer', name: 'porch' } }),
  L('camper', 'camper-paint', 'Fresh paint', 180, 'Cream and turquoise, like it was in 1966.', { needs: ['camper-roof'], store: { key: 'trailer', name: 'paint' } }),
  L('camper', 'camper-ac', 'Window A/C unit', 380, 'It is the desert.', { needs: ['camper-roof'], store: { key: 'trailer', name: 'ac' } }),
  L('camper', 'camper-lights', 'String lights', 60, 'For the porch. Purely morale.', { needs: ['camper-porch'], store: { key: 'trailer', name: 'lights' } }),
  L('camper', 'camper-locker', 'Gear locker', 300, 'A steel locker by the door: ten more units of room in your pack.', { needs: ['camper-roof'], effect: 'packBonus', store: { key: 'trailer', name: 'locker' } }),
  // Property
  L('property', 'parking1', 'Customer lot, first expansion', 650, `+2 bays (${rowsAtLevel(1) * 2} total)`, { store: { key: 'upgrades', name: 'parking', level: 1 } }),
  L('property', 'parking2', 'Customer lot, second expansion', 950, `+2 bays (${rowsAtLevel(2) * 2} total)`, { needs: ['parking1'], store: { key: 'upgrades', name: 'parking', level: 2 } }),
];
if (PARKING_LEVELS !== 2) throw new Error('upgrades.js: the property stages assume 2 parking levels');
export const stageById = Object.fromEntries(STAGES.map(s => [s.id, s]));
export const stagesOf = track => STAGES.filter(s => s.track === track);

/** the set of stage ids a save owns: new stages from home.stages, older ones from their old keys */
export function ownedStages(home = {}) {
  const out = new Set(home.stages || []), u = home.upgrades || {}, trailer = home.trailer || [];
  for (const s of STAGES) {
    const st = s.store; if (!st) continue;
    if (st.key === 'upgrades' && (u[st.name] || 0) >= st.level) out.add(s.id);
    if (st.key === 'trailer' && trailer.includes(st.name)) out.add(s.id);
  }
  return out;
}
/** why a stage cannot be bought right now ('' = it can). owned: Set of stage ids. */
export function whyNot(id, owned, cash, free = false) {
  const s = stageById[id]; if (!s) return 'Unknown upgrade.';
  if (owned.has(id)) return 'Already built.';
  const need = s.needs.filter(n => !owned.has(n));
  if (need.length) return `First: ${need.map(n => stageById[n].name).join(' and ')}.`;
  if (!free && cash < s.price) return `Not enough cash ($${s.price}).`;
  return '';
}
/** the next stage in a track that can be bought (or the first not yet owned), or null when the track is done */
export const nextStage = (track, owned) => stagesOf(track).find(s => !owned.has(s.id) && s.needs.every(n => owned.has(n))) || stagesOf(track).find(s => !owned.has(s.id)) || null;

export const ORDER_HOURS_BASE = 3;
/** what the owned stages do (PROPOSAL numbers) */
export function effectsOf(owned) {
  return {
    orderHours: owned.has('supplierAccount') ? 1 : owned.has('phoneLine') ? 2 : ORDER_HOURS_BASE,
    holdScale: owned.has('proTools') ? 0.5 : owned.has('airTools') ? 0.7 : 1,   // multiplies how long the hold bar takes
    packBonus: owned.has('camper-locker') ? 10 : 0,
  };
}
