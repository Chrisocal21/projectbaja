// Dirt roads take the soil they are cut through (PURE). A dirt road, track or trail is not one colour everywhere: it is the bare ground
// of where it runs, packed and dusty, with two wheel tracks. In the valley that is the farm soil, out west the pale desert ground,
// in a wash sand, on a lakebed clay, in the badlands red earth. Wet ground (a ford, later rain) is darker and shinier.

/** ground that grows something: the road is the bare soil under it */
const COVERED = new Set(['grass', 'meadow', 'forestFloor', 'dryGrass']);
/** made ground or water: the road shows plain dirt (a ford's bed is sand) */
const NOT_SOIL = { asphalt: 'dirt', concrete: 'dirt', curb: 'dirt', water: 'sand', mud: 'sand', hardpack: 'dirt', looseDirt: 'dirt', gravel: 'dirt' };

/** surface key of the natural ground -> the soil key a dirt road there is made of */
export function bareSoilKey(key) {
  if (COVERED.has(key)) return 'dirt';
  return NOT_SOIL[key] || key || 'dirt';
}

/** how the packed road differs from the bare soil beside it: a little lighter (dust) and a little greyer */
export const PACKED = { light: 1.04, grey: 0.12 };
/** wet ground: darker, more saturated, shiny (PROPOSAL numbers) */
export const WET = { dark: 0.55, roughness: 0.42 };

/** [r, g, b] 0..1 soil colour -> the packed road's colour (same hue, a touch lighter and greyer) */
export function packed([r, g, b]) {
  const m = (r + g + b) / 3, k = PACKED.grey, l = PACKED.light;
  return [Math.min(1, (r + (m - r) * k) * l), Math.min(1, (g + (m - g) * k) * l), Math.min(1, (b + (m - b) * k) * l)];
}

/** 0..1: how wet a road is `d` m from a ford (wheels carry the water out, fading over `reach` m) */
export const fordWet = (d, reach = 40) => Math.max(0, 1 - d / reach);
