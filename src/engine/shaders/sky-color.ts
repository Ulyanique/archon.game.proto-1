/**
 * Один цвет неба для купола, отражений в воде и дымки. У горизонта небо переходит ровно в цвет
 * тумана, поэтому далёкая земля и вода растворяются в нём без шва.
 */
export const SKY_COLOR_GLSL = /* glsl */ `
uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 haze;
vec3 archonSky(vec3 d){
  float h = max(d.y, 0.0);
  vec3 c = mix(hor, top, pow(h, 0.5));
  float s = max(dot(d, normalize(sunDir)), 0.0);
  c += sunCol * (pow(s, 18.0) * 0.55 + pow(s, 500.0) * 2.5);
  c = mix(c, hor * 1.02, pow(1.0 - h, 6.0) * 0.5);
  return mix(c * 0.82, haze, smoothstep(0.11, 0.0, h) * (1.0 - 0.5 * pow(s, 18.0) * step(0.0001, h)));
}
`
