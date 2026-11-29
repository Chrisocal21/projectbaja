// The part of the terrain shader that draws the farmland (spliced into terrainMaterial.js). It reads one texel per farm cell
// (farmTexture.js) and draws the field from its rectangle: crop rows, flood-irrigation borders, weedy banks, round pivot fields,
// orchards, yards and pens, dirt farm tracks and irrigation canals. Fine lines fade into their average with distance, so
// nothing shimmers from far off. All colours and sizes are PROPOSALs.
import { CELL, BLOCK, LANE, CANAL, BANK } from './farmLayout.js';
import { FARM_TEX } from './farmTexture.js';

const f = n => n.toFixed(1);

export const FARM_PARS = `
  uniform sampler2D tFarmA; uniform sampler2D tFarmB; uniform sampler2D tFarmC; uniform sampler2D tFarmD; uniform float uFarmOn;
  uniform sampler2D tFarmRoad; uniform vec3 uFarmRoad;
  vec3 farmRGB(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
  // how much of a pattern with this spacing can still be drawn when one pixel covers px metres
  float farmFine(float px, float spacing) { return 1.0 - smoothstep(0.22, 0.5, px / spacing); }
  // 1 inside [a, b], softened by a pixel
  float farmBand(float v, float a, float b, float px) { return clamp((v - a) / px + 0.5, 0.0, 1.0) * clamp((b - v) / px + 0.5, 0.0, 1.0); }
`;

export const FARM_GLSL = `
  float farmW = uFarmOn * smoothstep(0.35, 0.75, vMisc.z), farmGreen = 0.0;
  if (farmW > 0.001) {
    const vec2 CELLS = vec2(${f(CELL.w)}, ${f(CELL.d)}), BLOCKS = vec2(${f(BLOCK.w)}, ${f(BLOCK.d)});
    vec2 p = vGXZ, cell = floor(p / CELLS);
    ivec2 tc = ivec2(mod(cell, vec2(${f(FARM_TEX.w)}, ${f(FARM_TEX.h)})));
    vec4 A = texelFetch(tFarmA, tc, 0);
    ivec4 B = ivec4(texelFetch(tFarmB, tc, 0) * 255.0 + 0.5), C = ivec4(texelFetch(tFarmC, tc, 0) * 255.0 + 0.5);
    float px = clamp(max(length(gx), length(gy)), 0.04, 60.0);
    vec2 lo = (cell - vec2(B.xy)) * CELLS, sz = max(vec2(B.zw), vec2(1.0)) * CELLS, loc = p - lo;
    float edge = min(min(loc.x, sz.x - loc.x), min(loc.y, sz.y - loc.y));
    int shape = C.r, flags = C.g, style = C.b % 4;
    // roads (farmRoadTexture.js): shoulder, ditch bank, and which side of a field cut in two this is
    vec2 ruv = (p - uFarmRoad.xy) * uFarmRoad.z;
    vec3 road = uFarmRoad.z > 0.0 && ruv == clamp(ruv, 0.0, 1.0) ? textureLod(tFarmRoad, ruv, 0.0).rgb : vec3(0.0);
    bool alongX = (flags & 1) == 1;
    if (shape == 0 && road.b > 0.5) { A = texelFetch(tFarmD, tc, 0); style = C.b / 4; alongX = !alongX; }   // the far side of a road is its own field
    float tone = float(C.a) / 255.0, cover = A.a;
    float across = alongX ? p.y : p.x, along = alongX ? p.x : p.y;
    vec4 n1 = textureGrad(tDetail, p * 0.019, gx * 0.019, gy * 0.019), n2 = textureGrad(tDetail, p * 0.11, gx * 0.11, gy * 0.11);
    vec3 soil = farmRGB(104.0, 76.0, 52.0), sand = farmRGB(184.0, 153.0, 112.0), weeds = farmRGB(142.0, 138.0, 82.0);
    vec3 col = A.rgb;
    bool bare = cover < 0.08;

    // rows: soil shows between the plants until the canopy closes
    float row = cos(6.28318 * across / 3.4), fine = farmFine(px, 3.4);
    if (style == 2) {          // cut hay lying in windrows
      float wr = cos(6.28318 * across / 7.0);
      col = mix(col, col * mix(0.86, 1.5, smoothstep(0.35, 0.85, wr)), farmFine(px, 7.0));
    } else if (style == 1) {   // ripe grain: even, with drill streaks
      col *= 1.0 + 0.07 * row * fine;
    } else if (bare) {         // worked ground: furrows
      col *= 1.0 + 0.2 * row * fine;
    } else {
      float gap = mix(0.5, smoothstep(-0.35, 0.65, -row), fine);
      col = mix(col, soil, gap * (1.0 - cover) * 0.95);
    }
    farmGreen = (style == 0 && !bare) ? cover : 0.0;
    // the low earth borders that hold flood water, and the tractor's path round the end of the field
    col *= 1.0 - 0.2 * farmBand(mod(across, 21.0), 0.0, 0.9, px) * farmFine(px, 12.0);
    col = mix(col, mix(col, soil, 0.45), farmBand(edge, ${f(BANK)}, ${f(BANK)} + 3.0, px) * 0.6);
    // uneven growth: wet and thin patches
    col *= 0.86 + 0.28 * n1.g;
    col *= 0.93 + 0.14 * tone;
    // dry end of some fields: the water did not quite reach
    if (!bare && tone > 0.7) col = mix(col, weeds * 1.15, smoothstep(0.62, 0.85, n1.r) * 0.5);

    if (shape == 1) {          // a center-pivot circle: rings, wheel tracks, the pipe arm and dry corners
      vec2 q = loc - sz * 0.5; float rad = min(sz.x, sz.y) * 0.5 - 6.0, d = length(q), ang = tone * 6.28318;
      vec2 arm = vec2(cos(ang), sin(ang));
      col = A.rgb * (0.86 + 0.28 * n1.g);
      if (!bare && style == 0) col = mix(col, soil, (1.0 - cover) * 0.5);
      col *= 1.0 + 0.1 * cos(6.28318 * d / 5.0) * farmFine(px, 5.0);
      float behind = mod(atan(q.y, q.x) - ang + 6.28318, 6.28318) / 6.28318;
      col *= mix(0.86, 1.08, smoothstep(0.0, 0.7, behind));                      // darkest where the arm has just watered
      col = mix(col, soil, farmBand(mod(d, 30.0), 28.6, 30.0, px) * 0.55);       // the towers' wheel tracks
      float aim = dot(q, arm), off = abs(q.x * arm.y - q.y * arm.x);
      if (aim > 0.0 && d < rad) col = mix(col, farmRGB(205.0, 205.0, 198.0), farmBand(off, 0.0, 0.9, px));
      col = mix(col, farmRGB(120.0, 112.0, 100.0), farmBand(d, 0.0, 3.5, px));
      float outside = clamp((d - rad) / px + 0.5, 0.0, 1.0);
      col = mix(col, sand * (0.8 + 0.4 * n2.g), outside);
      col = mix(col, farmRGB(152.0, 122.0, 86.0), farmBand(d, rad, rad + 3.5, px));   // the track round the circle
      farmGreen *= 1.0 - outside;
    } else if (shape == 2) {   // farmstead yard: packed dirt
      col = farmRGB(172.0, 148.0, 112.0) * (0.84 + 0.32 * n2.g) * (0.9 + 0.2 * n1.r); farmGreen = 0.0;
    } else if (shape == 3) {   // cattle pens
      col = farmRGB(120.0, 96.0, 72.0) * (0.72 + 0.56 * n1.g) * (0.85 + 0.3 * n2.r);
      vec2 pen = mod(loc, vec2(21.0, 16.0));
      col = mix(col, farmRGB(176.0, 164.0, 140.0), max(farmBand(pen.x, 0.0, 0.45, px), farmBand(pen.y, 0.0, 0.45, px)) * farmFine(px, 6.0));
      col = mix(col, farmRGB(163.0, 156.0, 138.0), farmBand(mod(loc.y, 32.0), 12.0, 14.4, px) * 0.8);   // feed alleys
      farmGreen = 0.0;
    } else if (shape >= 4) {   // orchards: trees in a grid over bare, swept ground
      float gap = shape == 5 ? 9.0 : 7.0;
      float dist = length((fract((p) / gap) - 0.5) * gap), r = shape == 5 ? 2.9 : 2.5;
      float tree = mix(0.42, 1.0 - smoothstep(r - px, r + px, dist), farmFine(px, gap));
      vec3 leaf = shape == 5 ? farmRGB(92.0, 112.0, 58.0) : farmRGB(46.0, 84.0, 40.0);
      col = mix(farmRGB(160.0, 132.0, 94.0) * (0.88 + 0.24 * n2.g), leaf * (0.8 + 0.4 * n2.r), tree);
      farmGreen = tree;
    }
    if (shape != 1 && shape != 2) {   // weedy bank round the field
      float bank = clamp((${f(BANK)} - edge) / px + 0.5, 0.0, 1.0);
      col = mix(col, weeds * (0.74 + 0.52 * n2.g), bank);
      col = mix(col, soil * 0.8, farmBand(edge, 0.0, 0.7, px) * 0.7);
      farmGreen = mix(farmGreen, 0.35, bank);
    }
    // farm tracks along the north and west of every block, with an irrigation canal beside some
    vec2 bl = p - floor(p / BLOCKS) * BLOCKS;
    float lane = max(clamp((${f(LANE)} - bl.x) / px + 0.5, 0.0, 1.0), clamp((${f(LANE)} - bl.y) / px + 0.5, 0.0, 1.0));
    float canalN = (flags & 2) != 0 ? farmBand(bl.y, ${f(LANE)}, ${f(LANE + CANAL)}, px) : 0.0, canalW = (flags & 4) != 0 ? farmBand(bl.x, ${f(LANE)}, ${f(LANE + CANAL)}, px) : 0.0;
    float canal = max(canalN, canalW);
    if (canal > 0.0) {
      float wetN = (flags & 2) != 0 ? farmBand(bl.y, ${f(LANE)} + 1.1, ${f(LANE + CANAL)} - 1.1, px) : 0.0, wetW = (flags & 4) != 0 ? farmBand(bl.x, ${f(LANE)} + 1.1, ${f(LANE + CANAL)} - 1.1, px) : 0.0;
      vec3 water = farmRGB(78.0, 112.0, 108.0) * (0.9 + 0.2 * n2.g);
      col = mix(col, mix(farmRGB(184.0, 176.0, 158.0), water, max(wetN, wetW)), canal);
    }
    vec3 track = farmRGB(176.0, 146.0, 106.0) * (0.86 + 0.28 * n2.g);
    float ruts = max(farmBand(min(bl.x, bl.y), 1.0, 1.7, px), farmBand(min(bl.x, bl.y), 2.9, 3.6, px)) * farmFine(px, 2.4);
    col = mix(col, track * (1.0 - 0.17 * ruts), lane);
    farmGreen *= (1.0 - lane) * (1.0 - canal);
    // along every road: a ditch bank, then a dirt shoulder (no crop, canal or fence line runs up to the road)
    float rbank = smoothstep(0.3, 0.7, road.g), rshoulder = smoothstep(0.3, 0.7, road.r);
    col = mix(col, weeds * (0.74 + 0.52 * n2.g), rbank);
    col = mix(col, track * (0.94 + 0.12 * n1.r), rshoulder);
    farmGreen = mix(farmGreen, 0.3, rbank) * (1.0 - rshoulder);

    diffuseColor.rgb = mix(diffuseColor.rgb, col, farmW);
    // which ground photo adds the close-up grain: grass on the green parts, bare dirt on the rest
    for (int i = 0; i < 8; i++) ws[i] *= 1.0 - farmW;
    ws[6] += farmW * farmGreen; ws[2] += farmW * (1.0 - farmGreen);
  }
`;
