/** Пласты породы: общие у обрывов земли, столбов и арок. */
export const STRATA_GLSL = /* glsl */ `
/** Пласты: одномерный срез шума по высоте даёт слои разной толщины, тонкие прослойки — темнее. */
vec3 landStrata(float height, float m1, float m3, vec4 rock) {
  float level = height + (m1 - .5) * 5. + (m3 - .5) * .9 + rock.b * .5;
  float bed = texture2D(gNoise, vec2(level * .031, .37)).r, thin = texture2D(gNoise, vec2(level * .13, .71)).g;
  vec3 stone = mix(vec3(.25, .098, .05), vec3(.5, .325, .19), smoothstep(.3, .72, bed));
  stone = mix(stone, vec3(.4, .175, .09), smoothstep(.52, .75, thin) * .7);
  return stone * mix(.62, 1.18, rock.b) * mix(1., .5, rock.a);
}
`
/** Поверхности ландшафтов в шейдере земли: рябь на дюнах, корка соли, пепел и пласты столовых гор. */
export const LAND_GLSL = /* glsl */ `
const vec2 landWind = vec2(.8211, .5708);
${STRATA_GLSL}/** Спёкшийся песок воронок: редкие стеклянные лужи. */
float landGlass(float m1, float m2, float m3) { return smoothstep(.7, .86, m2 * .62 + m3 * .4 + (m1 - .5) * .35); }
/** Подстилка мёртвого бора: перегной, выцветшая хвоя и куртины сухого мха. */
vec3 landLitter(vec2 g, float m1, float m2, float m3, vec4 soil) {
  // Хвоя лежит короткими штрихами: сильно сжатый шум в двух направлениях.
  float needles = max(texture2D(gNoise, mat2(.94, .34, -.34, .94) * g * vec2(.55, 3.1)).a, texture2D(gNoise, mat2(.5, -.87, .87, .5) * g * vec2(.6, 3.4) + .4).a);
  vec3 litter = mix(vec3(.045, .034, .024), vec3(.2, .142, .086), smoothstep(.42, .8, needles * .7 + soil.b * .35));
  litter = mix(litter, vec3(.215, .19, .155), smoothstep(.6, .78, m3 * .6 + m2 * .4) * .5);
  float moss = smoothstep(.5, .66, m2 * .65 + m3 * .4 + (m1 - .5) * .3);
  return mix(litter, mix(vec3(.058, .054, .028), vec3(.165, .148, .078), soil.b * .6 + needles * .35), moss * .72);
}
vec3 landEarth(vec3 earth, vec4 land, float m1, float m2, float m3, vec4 soil, vec4 clay, float bare) {
  float open = 1. - bare;
  vec3 dune = mix(vec3(.33, .21, .108), vec3(.5, .345, .19), clamp(m2 * .8 + soil.b * .22, 0., 1.));
  earth = mix(earth, dune, land.x);
  // Края плит соли приподняты и белее середины, в понижениях проступает сырая земля.
  vec3 salt = mix(vec3(.37, .325, .275), vec3(.6, .565, .51), clamp(clay.b * .6 + m2 * .55 - .08, 0., 1.));
  salt = mix(salt, vec3(.68, .655, .61), clay.a * .75);
  salt = mix(salt, vec3(.27, .2, .15), smoothstep(.62, .8, m1 * .6 + m3 * .45) * .65);
  earth = mix(earth, salt, land.y * mix(1., .25, bare));
  vec3 ash = mix(vec3(.062, .056, .052), vec3(.17, .146, .124), clamp(m2 * .8 + soil.b * .4 - .1, 0., 1.));
  ash = mix(ash, vec3(.03, .034, .031), landGlass(m1, m2, m3) * open);
  return mix(earth, ash, land.z * mix(1., .55, bare));
}
/** Рябь: гребни поперёк ветра, наветренная сторона пологая. Гаснет раньше, чем станет мельче точки экрана. */
vec2 landRipples(vec2 g, float m2, float m3, float far) {
  float along = dot(g, landWind), across = dot(g, vec2(-landWind.y, landWind.x));
  float small = along * 21. + m3 * 9. + sin(across * 1.3 + m2 * 6.) * 1.1, wide = along * 2.7 + m2 * 11. + sin(across * .21) * .9;
  float fineKeep = 1. - smoothstep(.5, 1.7, fwidth(small)), wideKeep = 1. - smoothstep(.5, 1.7, fwidth(wide));
  float slope = (cos(small) + .35 * cos(small * 2. + .8)) * .3 * fineKeep + (cos(wide) + .3 * cos(wide * 2. + .7)) * .13 * wideKeep;
  return landWind * slope;
}
`
