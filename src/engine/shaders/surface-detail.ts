import * as THREE from 'three'
import { setupCsmMaterial } from '../shadow-csm'
import { noiseMap } from '../textures/noise-map'
import { reliefMap, type Relief } from '../textures/relief'
import { STRATA_GLSL } from './land-surface'

/** Как материал стареет: рельеф вблизи, пятна и потёки, пыль на верхних гранях. */
export interface SurfaceLook {
  relief: Relief
  /** Размер плитки рельефа в метрах и сила нормалей. */
  tile: number
  bump: number
  /** Разброс яркости крупными пятнами, тёмные потёки на стенах, светлая пыль сверху: 0–1. */
  blotch?: number
  streak?: number
  dust?: number
  /** Насколько впадины темнее выступов. */
  cavity?: number
  /** Пласты столовых гор по высоте: те же слои, что на обрывах вокруг. */
  strata?: boolean
  /** Во сколько раз мельче рисунок: предмету в руке нужен износ в сантиметрах, а не в метрах. */
  zoom?: number
  /** Цвет основы там, где маска рельефа вскрыла краску. */
  bare?: THREE.ColorRepresentation
}
const DUST = new THREE.Color('#a38a66')

/**
 * Поверхность в метрах самой детали, а не мира: рисунок не плывёт по дверям и машинам. Плоскость
 * выборки выбирает нормаль, поэтому развёртка не нужна и одинакова у стены, ящика и трубы.
 */
export function surfaceDetail<T extends THREE.MeshStandardMaterial>(material: T, look: SurfaceLook): T {
  // Карты рельефа считаются при первой сборке шейдера: объявление материала ничего не стоит.
  let ready: Record<string, THREE.IUniform> | undefined
  const own = () => (ready ??= {
    sNoise: { value: noiseMap() }, sRelief: { value: reliefMap(look.relief) }, sDust: { value: DUST },
    sScale: { value: new THREE.Vector4(1 / look.tile, look.bump, look.cavity ?? 0.3, look.dust ?? 0.35) },
    sWear: { value: new THREE.Vector2(look.blotch ?? 0.3, look.streak ?? 0.25) },
    sBare: { value: new THREE.Color(look.bare ?? 0) }, sZoom: { value: look.zoom ?? 1 },
  })
  const defines = `${look.strata ? '#define SURFACE_STRATA\n' : ''}${look.bare === undefined ? '' : '#define SURFACE_BARE\n'}`
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own())
    shader.vertexShader = 'varying vec3 vSurface; varying vec3 vSurfaceUp; varying vec3 vSurfaceAxis; uniform float sZoom;\n' + shader.vertexShader.replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
    vSurface = transformed * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)) * sZoom;
    vSurfaceAxis = objectNormal;
    vSurfaceUp = inverseTransformDirection(transformedNormal, viewMatrix);`)
    shader.fragmentShader = /* glsl */ `${defines}varying vec3 vSurface; varying vec3 vSurfaceUp; varying vec3 vSurfaceAxis;
uniform sampler2D sNoise, sRelief; uniform vec3 sDust; uniform vec4 sScale; uniform vec2 sWear; uniform vec3 sBare; uniform float sZoom;
#ifdef SURFACE_STRATA
#define gNoise sNoise
${STRATA_GLSL}#endif
vec3 sTilt; float sDusty;
` + shader.fragmentShader
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
  {
    vec3 axis = abs(vSurfaceAxis);
    #ifdef FLAT_SHADED
      axis = abs(cross(dFdx(vSurface), dFdy(vSurface)));
    #endif
    vec2 p; vec3 u, v;
    if (axis.y >= axis.x && axis.y >= axis.z) { p = vSurface.xz; u = vec3(1., 0., 0.); v = vec3(0., 0., 1.); }
    else if (axis.x >= axis.z) { p = vSurface.zy; u = vec3(0., 0., 1.); v = vec3(0., 1., 0.); }
    else { p = vSurface.xy; u = vec3(1., 0., 0.); v = vec3(0., 1., 0.); }
    float upward = normalize(vSurfaceUp).y, wall = 1. - smoothstep(.2, .6, abs(upward));
    vec4 relief = texture2D(sRelief, p * sScale.x);
    float broad = texture2D(sNoise, p * .071 + .13).r, mid = texture2D(sNoise, p * .37 + .41).g;
    // Потёк: шум, вытянутый вниз; сверху вниз он бледнеет.
    float run = texture2D(sNoise, vec2(p.x * .19, p.y * .035)).r * texture2D(sNoise, vec2(p.x * .67, p.y * .09 + .5)).g;
    float shade = 1. + (broad - .5) * sWear.x * 1.5 + (mid - .5) * sWear.x * .7;
    shade *= 1. - wall * sWear.y * smoothstep(.2, .55, run) * .7;
    shade *= mix(1. - sScale.z, 1. + sScale.z * .3, relief.b) * (1. - relief.a * sScale.z);
    #ifdef SURFACE_STRATA
      diffuseColor.rgb = landStrata(vSurface.y, broad, mid, relief) * 1.05;
      shade = 1. + (broad - .5) * .35;
    #endif
    #ifdef SURFACE_BARE
      // Скол: краска кончилась, видна основа и ржавая кайма вокруг.
      // Крупный шум решает, где краска держится, а где слезла целыми листами: сколы не идут ровным узором.
      float peel = smoothstep(.3, .75, relief.a) * smoothstep(.42, .6, broad * .7 + mid * .4), sheet = smoothstep(.6, .67, broad * .75 + mid * .3 + relief.b * .08);
      diffuseColor.rgb = mix(diffuseColor.rgb, sBare * (.7 + relief.b * .7), max(peel, sheet * .85));
      diffuseColor.rgb = mix(diffuseColor.rgb, sBare * 1.25, (smoothstep(.54, .6, broad * .75 + mid * .3) - sheet) * .5);
      shade = mix(shade, 1., relief.a * .6);
    #endif
    diffuseColor.rgb *= max(shade, .15);
    sDusty = smoothstep(.55, .95, upward) * sScale.w * smoothstep(.25, .75, mid * .6 + broad * .5) * (1. - relief.a * .4);
    diffuseColor.rgb = mix(diffuseColor.rgb, sDust, sDusty);
    float keep = 1. - smoothstep(12., 60., length(vViewPosition)) * .85;
    sTilt = (u * (relief.r * 2. - 1.) + v * (relief.g * 2. - 1.)) * sScale.y * keep * sZoom;
  }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .97, sDusty);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - sDusty;')
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
  {
    // Наклон задан в осях детали; к виду его приводят касательные из производных положения.
    vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), s0 = dFdx(vSurface), s1 = dFdy(vSurface);
    float a = dot(sTilt, s0), b = dot(sTilt, s1), e = dot(s0, s0), f = dot(s0, s1), g = dot(s1, s1), det = max(e * g - f * f, 1e-22);
    vec3 tilt = q0 * ((a * g - b * f) / det) + q1 * ((b * e - a * f) / det);
    normal = normalize(normal + tilt * inversesqrt(max(1., dot(tilt, tilt) * .5)));
  }`)
  }
  material.customProgramCacheKey = () => `surface-detail-v3${look.strata ? ':strata' : ''}${look.bare === undefined ? '' : ':bare'}`
  // Three не копирует onBeforeCompile: без этого перекрашенная копия теряла рельеф и пятна.
  const clone = material.clone
  material.clone = (() => surfaceDetail(clone.call(material) as T, look)) as typeof clone
  // При включённом CSM обработчик компонуется поверх этого, а не вместо него
  // (повторный вызов на клонах — через рекурсию surfaceDetail выше).
  setupCsmMaterial(material)
  return material
}
