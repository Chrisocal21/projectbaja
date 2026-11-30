// The part of the terrain shader that draws the farmland (spliced into terrainMaterial.js). It reads which field each 2 m cell is in
// and how far it is from a road and a built place (landLayout.js, uploaded by farmTexture.js), then draws the field in its own frame,
// lined up with the roads round it: crop rows, flood-irrigation borders, weedy banks, round pivot fields, orchards, yards and pens,
// the farm tracks and canals along its piece's sides, and the dirt shoulder and ditch bank along every road. Past the farmland's
// straight edge it draws nothing (the desert shows). Fine lines fade into their average with distance, so nothing shimmers from far
// off. All colours and sizes are PROPOSALs.
import { TRACK, CANAL, BANK, SHOULDER, VERGE, FALLOW, LANE, LANE_CLEAR } from './landLayout.js';
import { PER_ROW, TEXELS } from './farmTexture.js';

const f = n => n.toFixed(2);

export const FARM_PARS = `
  uniform sampler2D tLand; uniform sampler2D tParcel; uniform vec4 uLand; uniform vec2 uLandN;
  vec3 farmRGB(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
  // how much of a pattern with this spacing can still be drawn when one pixel covers px metres
  float farmFine(float px, float spacing) { return 1.0 - smoothstep(0.22, 0.5, px / spacing); }
  // 1 inside [a, b], softened by a pixel
  float farmBand(float v, float a, float b, float px) { return clamp((v - a) / px + 0.5, 0.0, 1.0) * clamp((b - v) / px + 0.5, 0.0, 1.0); }
`;

export const FARM_GLSL = `
  float farmW = 0.0, farmGreen = 0.0;
  vec2 farmCell = (vGXZ - uLand.xy) / uLand.z;
  if (uLand.w > 0.5 && vMisc.z > 0.01 && farmCell.x >= 0.0 && farmCell.y >= 0.0 && farmCell.x < uLandN.x && farmCell.y < uLandN.y) {
    vec2 p = vGXZ;
    vec4 cell = texelFetch(tLand, ivec2(farmCell), 0);
    vec2 dd = texture(tLand, farmCell / uLandN).ba * 63.75;       // smooth: metres to a road's edge, to a built place or creek
    float roadE = dd.x, siteE = dd.y;
    int id = int(cell.r * 255.0 + 0.5) + 256 * int(cell.g * 255.0 + 0.5);
    float px = clamp(max(length(gx), length(gy)), 0.04, 60.0);
    vec4 n1 = textureGrad(tDetail, p * 0.019, gx * 0.019, gy * 0.019), n2 = textureGrad(tDetail, p * 0.11, gx * 0.11, gy * 0.11);
    vec3 soil = farmRGB(104.0, 76.0, 52.0), sand = farmRGB(184.0, 153.0, 112.0), weeds = farmRGB(142.0, 138.0, 82.0);
    vec3 trackCol = farmRGB(176.0, 146.0, 106.0) * (0.86 + 0.28 * n2.g);
    vec3 col = weeds * (0.74 + 0.52 * n2.g);                     // a road's verge among the fields: weeds
    float on = roadE < ${f(VERGE + 1)} || id == ${FALLOW} ? 1.0 : 0.0;   // a road's verge, or a corner too small for a field: weeds
    farmGreen = 0.3;
    if (id > 0 && id < ${FALLOW}) {
      ivec2 tb = ivec2((id % ${PER_ROW}) * ${TEXELS}, id / ${PER_ROW});
      vec4 P0 = texelFetch(tParcel, tb, 0), P1 = texelFetch(tParcel, tb + ivec2(1, 0), 0), P2 = texelFetch(tParcel, tb + ivec2(2, 0), 0);
      vec4 A = texelFetch(tParcel, tb + ivec2(3, 0), 0), P4 = texelFetch(tParcel, tb + ivec2(4, 0), 0);
      float u = dot(p, P0.xy), v = dot(p, vec2(-P0.y, P0.x));      // the field's frame, lined up with its roads
      int info = int(P0.z + 0.5), flags = int(P0.w + 0.5), shape = info - (info / 8) * 8, style = int(P4.x + 0.5);
      bool alongU = info >= 8;
      vec4 ds = vec4(u - P1.x, P1.z - u, v - P1.y, P1.w - v);       // to its piece's sides: low u, high u, low v, high v
      // past a side with no farm track the farmland ends in a straight edge (the verge goes on along a road)
      float past = 0.0;
      for (int s = 0; s < 4; s++) if ((flags & (1 << s)) == 0) past = max(past, clamp(-ds[s] / px + 0.5, 0.0, 1.0));
      on = max(on, 1.0 - past);

      vec2 sz = max(P2.zw - P2.xy, vec2(1.0)), loc = vec2(u, v) - P2.xy;
      vec4 de = vec4(loc.x, sz.x - loc.x, loc.y, sz.y - loc.y);   // to the field's own sides
      float flane = 0.0, frut = 0.0;   // a dirt lane down each side it shares with the next field (each field draws its half)
      for (int s = 0; s < 4; s++) if ((flags & (256 << s)) != 0) {
        flane = max(flane, clamp((${f(LANE / 2)} - de[s]) / px + 0.5, 0.0, 1.0) * clamp((siteE - ${f(LANE_CLEAR)}) / px + 0.5, 0.0, 1.0)); frut = max(frut, farmBand(de[s], 0.55, 1.25, px)); de[s] -= ${f(LANE / 2)};
      }
      float edge = min(min(de.x, de.y), min(de.z, de.w));
      edge = min(edge, min(roadE - ${f(VERGE)}, siteE - 2.0));
      float tone = P4.y, cover = A.a;
      float across = alongU ? v : u;
      vec3 fc = A.rgb;
      bool bare = cover < 0.08;
      // rows: soil shows between the plants until the canopy closes
      float row = cos(6.28318 * across / 3.4), fine = farmFine(px, 3.4);
      if (style == 2) {          // cut hay lying in windrows
        float wr = cos(6.28318 * across / 7.0);
        fc = mix(fc, fc * mix(0.86, 1.5, smoothstep(0.35, 0.85, wr)), farmFine(px, 7.0));
      } else if (style == 1) {   // ripe grain: even, with drill streaks
        fc *= 1.0 + 0.07 * row * fine;
      } else if (bare) {         // worked ground: furrows
        fc *= 1.0 + 0.2 * row * fine;
      } else {
        float gap = mix(0.5, smoothstep(-0.35, 0.65, -row), fine);
        fc = mix(fc, soil, gap * (1.0 - cover) * 0.95);
      }
      float fg = (style == 0 && !bare) ? cover : 0.0;
      // the low earth borders that hold flood water, and the tractor's path round the end of the field
      fc *= 1.0 - 0.2 * farmBand(mod(across, 21.0), 0.0, 0.9, px) * farmFine(px, 12.0);
      fc = mix(fc, mix(fc, soil, 0.45), farmBand(edge, ${f(BANK)}, ${f(BANK + 3)}, px) * 0.6);
      // uneven growth: wet and thin patches
      fc *= 0.86 + 0.28 * n1.g;
      fc *= 0.93 + 0.14 * tone;
      // dry end of some fields: the water did not quite reach
      if (!bare && tone > 0.7) fc = mix(fc, weeds * 1.15, smoothstep(0.62, 0.85, n1.r) * 0.5);

      if (shape == 1) {          // a center-pivot circle: rings, wheel tracks, the pipe arm and dry corners
        vec2 q = loc - sz * 0.5; float rad = min(sz.x, sz.y) * 0.5 - 6.0, d = length(q), ang = tone * 6.28318;
        vec2 arm = vec2(cos(ang), sin(ang));
        fc = A.rgb * (0.86 + 0.28 * n1.g);
        if (!bare && style == 0) fc = mix(fc, soil, (1.0 - cover) * 0.5);
        fc *= 1.0 + 0.1 * cos(6.28318 * d / 5.0) * farmFine(px, 5.0);
        float behind = mod(atan(q.y, q.x) - ang + 6.28318, 6.28318) / 6.28318;
        fc *= mix(0.86, 1.08, smoothstep(0.0, 0.7, behind));                      // darkest where the arm has just watered
        fc = mix(fc, soil, farmBand(mod(d, 30.0), 28.6, 30.0, px) * 0.55);        // the towers' wheel tracks
        float aim = dot(q, arm), off = abs(q.x * arm.y - q.y * arm.x);
        if (aim > 0.0 && d < rad) fc = mix(fc, farmRGB(205.0, 205.0, 198.0), farmBand(off, 0.0, 0.9, px));
        fc = mix(fc, farmRGB(120.0, 112.0, 100.0), farmBand(d, 0.0, 3.5, px));
        float outside = clamp((d - rad) / px + 0.5, 0.0, 1.0);
        fc = mix(fc, sand * (0.8 + 0.4 * n2.g), outside);
        fc = mix(fc, farmRGB(152.0, 122.0, 86.0), farmBand(d, rad, rad + 3.5, px));   // the track round the circle
        fg *= 1.0 - outside;
      } else if (shape == 2) {   // farmstead yard: packed dirt
        fc = farmRGB(172.0, 148.0, 112.0) * (0.84 + 0.32 * n2.g) * (0.9 + 0.2 * n1.r); fg = 0.0;
      } else if (shape == 3) {   // cattle pens
        fc = farmRGB(120.0, 96.0, 72.0) * (0.72 + 0.56 * n1.g) * (0.85 + 0.3 * n2.r);
        vec2 pen = mod(loc, vec2(21.0, 16.0));
        fc = mix(fc, farmRGB(176.0, 164.0, 140.0), max(farmBand(pen.x, 0.0, 0.45, px), farmBand(pen.y, 0.0, 0.45, px)) * farmFine(px, 6.0));
        fc = mix(fc, farmRGB(163.0, 156.0, 138.0), farmBand(mod(loc.y, 32.0), 12.0, 14.4, px) * 0.8);   // feed alleys
        fg = 0.0;
      } else if (shape >= 4) {   // orchards: trees in a grid (the field's frame) over bare, swept ground
        float gap = shape == 5 ? 9.0 : 7.0;
        float dist = length((fract(vec2(u, v) / gap) - 0.5) * gap), r = shape == 5 ? 2.9 : 2.5;
        float tree = mix(0.42, 1.0 - smoothstep(r - px, r + px, dist), farmFine(px, gap));
        vec3 leaf = shape == 5 ? farmRGB(92.0, 112.0, 58.0) : farmRGB(46.0, 84.0, 40.0);
        fc = mix(farmRGB(160.0, 132.0, 94.0) * (0.88 + 0.24 * n2.g), leaf * (0.8 + 0.4 * n2.r), tree);
        fg = tree;
      }
      if (shape != 1 && shape != 2) {   // weedy bank round the field
        float bank = clamp((${f(BANK)} - edge) / px + 0.5, 0.0, 1.0);
        fc = mix(fc, weeds * (0.74 + 0.52 * n2.g), bank);
        fc = mix(fc, soil * 0.8, farmBand(edge, 0.0, 0.7, px) * 0.7);
        fg = mix(fg, 0.35, bank);
      }
      // the farm tracks along the piece's sides (each piece draws its half), with an irrigation canal beside some
      float lane = 0.0, canal = 0.0, wet = 0.0, rut = 0.0;
      for (int s = 0; s < 4; s++) {
        if ((flags & (1 << s)) == 0) continue;
        float d = abs(ds[s]);
        lane = max(lane, clamp((${f(TRACK / 2)} - d) / px + 0.5, 0.0, 1.0));
        rut = max(rut, farmBand(d, 0.55, 1.25, px));
        if ((flags & (16 << s)) != 0) {
          canal = max(canal, farmBand(ds[s], ${f(TRACK / 2)}, ${f(TRACK / 2 + CANAL)}, px));
          wet = max(wet, farmBand(ds[s], ${f(TRACK / 2 + 1.1)}, ${f(TRACK / 2 + CANAL - 1.1)}, px));
        }
      }
      lane = max(lane, flane); rut = max(rut, frut);
      if (canal > 0.0) fc = mix(fc, mix(farmRGB(184.0, 176.0, 158.0), farmRGB(78.0, 112.0, 108.0) * (0.9 + 0.2 * n2.g), wet), canal);
      fc = mix(fc, trackCol * (1.0 - 0.17 * rut * farmFine(px, 2.4)), lane);
      fg *= (1.0 - lane) * (1.0 - canal);
      col = mix(fc, col, past); farmGreen = mix(fg, farmGreen, past);
    }
    // along every road: a dirt shoulder, then the ditch bank (no crop, canal or track runs up to a road)
    float rbank = clamp((${f(VERGE)} - roadE) / px + 0.5, 0.0, 1.0), rshoulder = clamp((${f(SHOULDER)} - roadE) / px + 0.5, 0.0, 1.0);
    col = mix(col, weeds * (0.74 + 0.52 * n2.g), rbank);
    col = mix(col, trackCol * (0.94 + 0.12 * n1.r), rshoulder);
    farmGreen = mix(farmGreen, 0.3, rbank) * (1.0 - rshoulder);
    farmW = on * smoothstep(0.35, 0.75, vMisc.z);
    diffuseColor.rgb = mix(diffuseColor.rgb, col, farmW);
    // which ground photo adds the close-up grain: grass on the green parts, bare dirt on the rest
    for (int i = 0; i < 8; i++) ws[i] *= 1.0 - farmW;
    ws[6] += farmW * farmGreen; ws[2] += farmW * (1.0 - farmGreen);
  }
`;
