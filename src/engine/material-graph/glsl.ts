/** Библиотека бесшовных узоров: любой узел периодичен на плитке [0,1)², поэтому стыков нет. */
export const PATTERN_GLSL = /* glsl */ `
float g_hash(vec2 p, float s) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973) + s * .1379); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 g_hash2(vec2 p, float s) { return vec2(g_hash(p, s), g_hash(p + 71.7, s + 3.1)); }
float g_perlin(vec2 p, float period, float s) {
  vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.);
  #define G(o) dot(normalize(g_hash2(mod(i + o, period), s) * 2. - 1. + 1e-4), f - o)
  return mix(mix(G(vec2(0, 0)), G(vec2(1, 0)), u.x), mix(G(vec2(0, 1)), G(vec2(1, 1)), u.x), u.y);
}
float g_fbm(vec2 uv, float scale, float detail, float rough, float s) {
  float period = max(1., floor(scale + .5)), sum = 0., amp = 1., total = 0.;
  for (int i = 0; i < 8; i++) {
    if (float(i) >= detail) break;
    sum += g_perlin(uv * period, period, s + float(i) * 7.) * amp;
    total += amp; amp *= clamp(rough, .05, .95); period *= 2.;
  }
  return clamp(.5 + sum / total * .9, 0., 1.);
}
vec3 g_cells(vec2 uv, float scale, float jitter, float s) {
  float period = max(1., floor(scale + .5)); vec2 p = uv * period, i = floor(p), f = p - i, best; float d1 = 9., id = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(x, y), cell = mod(i + o, period), r = o + .5 + (g_hash2(cell, s) - .5) * jitter - f;
    float d = dot(r, r); if (d < d1) { d1 = d; best = r; id = g_hash(cell, s + 9.); }
  }
  float edge = 9.;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec2 o = vec2(x, y), r = o + .5 + (g_hash2(mod(i + o, period), s) - .5) * jitter - f, diff = r - best;
    if (dot(diff, diff) > 1e-5) edge = min(edge, dot(.5 * (best + r), normalize(diff)));
  }
  return vec3(clamp(sqrt(d1), 0., 1.), clamp(edge, 0., 1.), id);
}
float g_cracks(vec2 uv, float scale, float width, float breakup, float s) {
  vec2 w = uv + (vec2(g_fbm(uv, scale * 2., 3., .5, s), g_fbm(uv, scale * 2., 3., .5, s + 5.)) - .5) * .5 / max(1., scale);
  float e = g_cells(w, scale, 1., s).y, keep = smoothstep(breakup - .15, breakup + .15, g_fbm(uv, scale, 3., .5, s + 11.) + .15);
  return (1. - smoothstep(width * .25, width, e)) * keep;
}
vec3 g_brick(vec2 uv, float columns, float rows, float gap, float bevel, float shift) {
  rows = max(1., floor(rows + .5)); columns = max(1., floor(columns + .5));
  float row = floor(uv.y * rows); vec2 p = vec2(uv.x * columns + shift * mod(row, 2.), uv.y * rows), c = vec2(mod(floor(p.x), columns), mod(row, rows)), f = fract(p);
  float aspect = rows / columns; vec2 edge = min(f, 1. - f) * vec2(aspect, 1.);
  float d = min(edge.x, edge.y) - gap * .5;
  return vec3(smoothstep(0., .02, d), smoothstep(0., max(bevel, .001), d), g_hash(c, 2.));
}
vec3 g_planks(vec2 uv, float count, float gap, float knots, float s) {
  count = max(1., floor(count + .5)); float i = floor(uv.x * count), id = g_hash(vec2(i, 3.), s), f = fract(uv.x * count), d = min(f, 1. - f);
  vec2 q = vec2(uv.x, fract(uv.y + id)); float bend = (g_fbm(q, 4., 3., .5, s + id * 50.) - .5) * knots;
  float grain = g_fbm(vec2(fract(q.x + bend * .12), q.y), 1., 1., .5, s) * .0 + .5 + .5 * sin((f * 5. + bend * 9. + id * 6.) * 6.2831);
  float fine = g_perlin(vec2(uv.x * 256., uv.y * 8.), 256., s + 4.) * .5 + .5;
  return vec3(smoothstep(gap * .5, gap * .5 + .03, d), clamp(grain * .55 + fine * .45, 0., 1.), id);
}
float g_wave(float x, float count, int shape) {
  float t = fract(x * max(1., floor(count + .5)));
  if (shape == 1) return smoothstep(.08, .24, t) - smoothstep(.58, .74, t);
  if (shape == 2) return t;
  if (shape == 3) return smoothstep(.0, .06, t) * (1. - smoothstep(.94, 1., t));
  return .5 + .5 * sin(t * 6.2831);
}
float g_spots(vec2 uv, float scale, float coverage, float soft, float s) {
  float n = g_fbm(uv, scale, 6., .62, s); return smoothstep(1. - coverage - soft, 1. - coverage + soft, n + (coverage - .5) * .1);
}
float g_scratches(vec2 uv, float density, float amount, float s) {
  float out_ = 0.; density = max(1., floor(density + .5));
  for (int k = 0; k < 3; k++) {
    float fk = float(k); vec2 dir = k == 0 ? vec2(1., 1.) : k == 1 ? vec2(2., -1.) : vec2(1., 3.); vec2 p = vec2(dot(uv, dir), dot(uv, vec2(-dir.y, dir.x))) * density;
    p.y += (g_perlin(uv * 4., 4., s + fk) ) * .6; float line = floor(p.y), r = g_hash(vec2(mod(line, density * dot(dir, dir)), fk), s);
    float along = fract(p.x / density * 2. + r * 7.), on = step(1. - amount, r) * smoothstep(0., .1, along) * smoothstep(.2 + r * .5, .1, along);
    out_ = max(out_, on * (1. - smoothstep(.0, .09, abs(fract(p.y) - .5))));
  }
  return out_;
}
float g_rivets(vec2 uv, float columns, float rows, float size) {
  vec2 n = max(vec2(1.), floor(vec2(columns, rows) + .5)), f = fract(uv * n) - .5; f.y *= n.x / n.y; float d = length(f) / max(size, .001); return d < 1. ? sqrt(1. - d * d) : 0.;
}
float g_tread(vec2 uv, float scale) {
  scale = max(1., floor(scale + .5)); vec2 p = uv * scale, i = floor(p), f = fract(p) - .5; if (mod(i.x + i.y, 2.) > .5) f = vec2(f.y, -f.x);
  vec2 q = vec2(f.x + f.y, f.y - f.x) * .7071; float d = length(q * vec2(1., 3.6)); return smoothstep(.46, .3, d);
}
vec3 g_hsv(vec3 c, float hue, float sat, float bright, float contrast) {
  const vec3 k = vec3(.57735); float a = hue * 3.14159, l; c = c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1. - cos(a));
  l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, sat) * bright; return max(vec3(0.), (c - .18) * contrast + .18);
}
vec3 g_overlay(vec3 a, vec3 b) { return mix(2. * a * b, 1. - 2. * (1. - a) * (1. - b), step(.5, a)); }
`
