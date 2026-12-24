/**
 * Один цвет неба для купола, отражений в воде и дымки. У горизонта небо переходит ровно в цвет
 * тумана, а туман берёт цвет неба в направлении взгляда — поэтому далёкая земля растворяется без шва.
 */
export const SKY_AIR_GLSL = /* glsl */ `
#ifndef ARCHON_AIR
#define ARCHON_AIR
/** Рассеянный свет воздуха без диска солнца: им же окрашивается всё далёкое. */
vec3 archonAir(vec3 d, vec3 top, vec3 hor, vec3 sunDir, vec3 sunCol, vec3 haze){
  float h = max(d.y, 0.0);
  float s = max(dot(d, sunDir), 0.0);
  vec3 c = mix(hor, top, pow(h, 0.5));
  c = mix(c, hor * 1.02, pow(1.0 - h, 6.0) * 0.5) * 0.82;
  c = mix(c, haze, smoothstep(0.16, 0.0, h) * 0.92);
  // Пыль рассеивает вперёд: вокруг солнца широкий ореол, на закате он ложится вдоль горизонта.
  float low = 1.0 - smoothstep(0.0, 0.45, abs(sunDir.y));
  float flat_ = max(dot(normalize(vec2(d.x, d.z) + 1e-5), normalize(sunDir.xz + 1e-5)), 0.0);
  c += sunCol * (pow(s, 12.0) * 0.3 + pow(s, 90.0) * 0.35);
  c += sunCol * low * pow(flat_, 4.0) * exp(-h * 9.0) * 0.16;
  return c;
}
#endif
`

export const SKY_COLOR_GLSL = /* glsl */ `
uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 haze;
${SKY_AIR_GLSL}
vec3 archonSky(vec3 d){
  float s = max(dot(d, sunDir), 0.0);
  return archonAir(d, top, hor, sunDir, sunCol, haze) + sunCol * pow(s, 900.0) * 3.0;
}
`
