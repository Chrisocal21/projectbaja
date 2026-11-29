// The ground of a build site (spliced into terrainMaterial.js): land you have saved looks under construction, with a graded
// gravel pad, a rim of turned dirt, blade passes and truck tracks. It shows whether or not the property tape is on. PROPOSAL look.
import * as THREE from 'three';

export const MAX_SITES = 24;   // the nearest this many are drawn
export const siteUniforms = { uSites: { value: Array.from({ length: MAX_SITES }, () => new THREE.Vector4()) }, uSiteCount: { value: 0 } };
/** hand the shader the sites nearest (x, z): each as centre and half size */
export function setSiteUniforms(claims, x, z) {
  const near = claims.map(c => [c, Math.hypot(c.x - x, c.z - z)]).sort((a, b) => a[1] - b[1]).slice(0, MAX_SITES);
  near.forEach(([c], i) => siteUniforms.uSites.value[i].set(c.x, c.z, c.w / 2, c.d / 2));
  siteUniforms.uSiteCount.value = near.length;
}

export const SITE_PARS = `
  uniform vec4 uSites[${MAX_SITES}]; uniform int uSiteCount;
`;

export const SITE_GLSL = `
  for (int s = 0; s < ${MAX_SITES}; s++) {
    if (s >= uSiteCount) break;
    vec4 site = uSites[s]; vec2 q = vGXZ - site.xy;
    if (abs(q.x) > site.z + 5.0 || abs(q.y) > site.w + 5.0) continue;
    float fp = clamp(max(length(gx), length(gy)), 0.04, 60.0);
    vec4 big = textureGrad(tDetail, vGXZ * 0.031, gx * 0.031, gy * 0.031), fine = textureGrad(tDetail, vGXZ * 0.27, gx * 0.27, gy * 0.27);
    float rim = min(site.z - abs(q.x), site.w - abs(q.y)) + (big.r - 0.5) * 3.0;                       // ragged edge
    float on = smoothstep(-1.5, 0.5, rim); if (on <= 0.0) continue;
    vec3 turned = pow(vec3(137.0, 101.0, 70.0) / 255.0, vec3(2.2)) * (0.72 + 0.56 * fine.g);             // freshly turned dirt
    vec3 graded = pow(vec3(176.0, 143.0, 103.0) / 255.0, vec3(2.2)) * (0.86 + 0.28 * big.g);
    vec3 stone = pow(vec3(158.0, 151.0, 138.0) / 255.0, vec3(2.2)) * (0.62 + 0.76 * fine.r);
    float blade = cos(6.28318 * q.y / 5.5) * (1.0 - smoothstep(0.22, 0.5, fp / 5.5));
    vec3 dirt = graded * (1.0 + 0.11 * blade);
    float pad = smoothstep(3.5, 6.0, rim) * smoothstep(0.36, 0.58, big.b + 0.2 * (1.0 - abs(q.x) / site.z));   // gravel laid in patches, most in the middle
    vec3 col = mix(dirt, stone, pad);
    col = mix(turned, col, smoothstep(2.0, 4.0, rim));
    // truck tracks: two looping pairs of ruts
    float loop = length(q / vec2(max(site.z * 0.62, 4.0), max(site.w * 0.55, 4.0))), scale = min(site.z, site.w) * 0.58;
    float off = abs(loop - 1.0) * scale, rut = (1.0 - smoothstep(0.25, 0.25 + fp, abs(off - 0.9))) * (1.0 - smoothstep(0.5, 1.4, fp));
    col = mix(col, turned * 0.72, rut * 0.7);
    diffuseColor.rgb = mix(diffuseColor.rgb, col, on);
    for (int i = 0; i < 8; i++) ws[i] *= 1.0 - on;
    ws[4] += on * pad; ws[2] += on * (1.0 - pad);
  }
`;
