import * as THREE from 'three'
import { RIVER_MOUTH, riverWidth, riverZ } from '../geography/region'
import { setupCsmMaterial } from '../shadow-csm'
import { SKY_COLOR_GLSL } from '../shaders/sky-color'
import { waves, WIND_ANGLE } from './state'
import { WAVES_GLSL } from './waves'
import { waterContactDirUniform, waterContactUniform } from './contacts'

/** Небо и время общие для всех водных поверхностей кадра. */
export const waterFrame = {
  time: { value: 0 },
  /** Сила волнения 0–1: полосы пены по ветру появляются только в шторм. */
  force: { value: 0 },
  sky: {
    top: { value: new THREE.Color('#4a6a8a') },
    hor: { value: new THREE.Color('#a8a294') },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    sunCol: { value: new THREE.Color() },
    haze: { value: new THREE.Color('#9a9384') },
  },
}
type Kind = 'river' | 'sea' | 'scene'
export interface WaterLook { shallow: string; deep: string; clarity: number }
export const SEA_LOOK: WaterLook = { shallow: '#3f7d74', deep: '#0b2f3a', clarity: 5 }

const WIND = `${Math.cos(WIND_ANGLE).toFixed(4)}, ${Math.sin(WIND_ANGLE).toFixed(4)}`
const ACROSS = `${(-Math.sin(WIND_ANGLE)).toFixed(4)}, ${Math.cos(WIND_ANGLE).toFixed(4)}`
const COMMON = /* glsl */ `
uniform float uWaterTime; uniform float uForce; uniform vec3 uShallow; uniform vec3 uDeep; uniform float uClarity;
uniform vec4 uContacts[4];
uniform vec2 uContactDir[4];
varying vec3 vWaterWorld;
float wHash(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float wNoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(wHash(i), wHash(i + vec2(1., 0.)), f.x), mix(wHash(i + vec2(0., 1.)), wHash(i + vec2(1., 1.)), f.x), f.y);
}
/** Мелкая рябь: два бегущих навстречу слоя шума, гаснет раньше, чем станет мерцанием. */
vec2 ripples(vec2 p, float t, float pixel){
  float keep = 1. - smoothstep(.12, .7, pixel);
  if (keep <= 0.) return vec2(0.);
  const float e = .09;
  vec2 a = p * 1.7 + vec2(t * .55, t * .31), b = p * 3.9 - vec2(t * .42, -t * .63);
  float na = wNoise(a), nb = wNoise(b);
  vec2 g = vec2(wNoise(a + vec2(e, 0.)) - na, wNoise(a + vec2(0., e)) - na) * .75
         + vec2(wNoise(b + vec2(e, 0.)) - nb, wNoise(b + vec2(0., e)) - nb) * .4;
  return g / e * .16 * keep;
}
`
/** Пена вокруг корпусов: кольцо расходится от борта, рвётся шумом, гаснет вдали. xy — центр, z — радиус, w — сила. */
const CONTACT_FOAM = /* glsl */ `
        float wContact = 0.;
        for (int i = 0; i < 4; i++) {
          vec4 c = uContacts[i];
          if (c.w <= 0.) continue;
          float d = length(vWaterWorld.xz - c.xy);
          vec2 q = vWaterWorld.xz - c.xy, dir = uContactDir[i];
          float along = dot(q, dir), across = dot(q, vec2(-dir.y, dir.x));
          float ring = exp(-abs(d - c.z * 1.25) / (1. + c.z * .5));
          // След тянется за кормой: узкий и длинный, гаснет дальше, чем круг. Без направления — круглый.
          float behind = step(along, 0.) * exp(along / (c.z * 3.));
          float wake = (length(dir) > .5 ? exp(-abs(across) / (c.z * .7)) * behind : exp(-d / (c.z * 3.5))) * .7;
          float breakup = wNoise(vWaterWorld.xz * 1.3 + uWaterTime * .35 + float(i) * 7.);
          wContact = max(wContact, c.w * max(ring, wake) * smoothstep(.15, .55, breakup));
        }
        wFoam = max(wFoam, wContact);
`
const COAST = /* glsl */ `
uniform vec3 uMouth;
float coastX(float z){ return 6200. + 160. * sin(z * .0009) + 60. * sin(z * .003); }
`

/** Стандартный материал сохраняет тени и отражения ламп, поверх добавлены волны, небо, глубина и пена. */
export function createWaterMaterial(kind: Kind, look: WaterLook = SEA_LOOK, ratio = 0) {
  const river = kind === 'river'
  const material = new THREE.MeshStandardMaterial({
    color: '#ffffff', vertexColors: river, roughness: 0.16, metalness: 0, envMapIntensity: 0,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  })
  material.name = river ? 'water:shared' : `water:${kind}`
  const own = {
    uShallow: { value: new THREE.Color(look.shallow) }, uDeep: { value: new THREE.Color(look.deep) },
    uClarity: { value: look.clarity }, uCell: { value: ratio },
    uMouth: { value: new THREE.Vector3(RIVER_MOUTH, riverZ(RIVER_MOUTH), riverWidth(RIVER_MOUTH) + 12) },
    uWaves: { value: waves.data }, uFloorDepth: { value: 9 },
  }
  material.userData.water = own
  const coast = kind === 'sea'
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own, waterFrame.sky, { uWaterTime: waterFrame.time, uForce: waterFrame.force, uContacts: waterContactUniform, uContactDir: waterContactDirUniform })
    const head = `${WAVES_GLSL}${COMMON}${coast ? COAST : ''}`
    shader.vertexShader = `${WAVES_GLSL}${coast ? COAST : ''}uniform float uCell; varying vec3 vWaterWorld;\n` + shader.vertexShader.replace(
      '#include <begin_vertex>',
      river
        ? '#include <begin_vertex>\nvWaterWorld = (modelMatrix * vec4(position, 1.)).xyz;'
        : `#include <begin_vertex>
        vWaterWorld = (modelMatrix * vec4(position, 1.)).xyz;
        ${coast ? 'float open = openWater(vWaterWorld.x - coastX(vWaterWorld.z));' : 'const float open = 1.;'}
        transformed.y += waveHeight(vWaterWorld.xz, max(.4, length(position.xz) * uCell)) * open;
        vWaterWorld.y += transformed.y;`,
    )
    shader.fragmentShader = `${head}${SKY_COLOR_GLSL}uniform float uFloorDepth;\nfloat wFoam, wFresnel, wDepth;\n` + shader.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        ${coast ? `float shore = vWaterWorld.x - coastX(vWaterWorld.z);
        if (shore < -9. || (shore < 0. && abs(vWaterWorld.z - uMouth.y) < uMouth.z)) discard;
        wDepth = max(0., shore) * .06; float open = openWater(shore);` : river ? 'wDepth = 1.6; const float open = 0.;' : 'wDepth = uFloorDepth; const float open = 1.;'}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float wPixel = max(length(dFdx(vWaterWorld.xz)), length(dFdy(vWaterWorld.xz)));
        vec3 wSlope = ${river ? 'vec3(0.)' : 'waveSlope(vWaterWorld.xz, wPixel) * open'};
        vec2 wRipple = ripples(vWaterWorld.xz, uWaterTime, wPixel) * ${river ? '1.35' : '(.55 + .45 * open)'};
        vec3 wNormal = normalize(vec3(-wSlope.x - wRipple.x, 1., -wSlope.y - wRipple.y));
        normal = normalize((viewMatrix * vec4(wNormal, 0.)).xyz) * faceDirection;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .42, smoothstep(.05, 2.5, length(fwidth(vWaterWorld.xz))));`)
      .replace('#include <opaque_fragment>', `
        vec3 wView = normalize(cameraPosition - vWaterWorld);
        vec3 wUp = faceDirection > 0. ? wNormal : -wNormal;
        float wFacing = clamp(dot(wUp, wView), 0., 1.);
        wFresnel = .02 + .98 * pow(1. - wFacing, 5.);
        vec3 wReflect = reflect(-wView, wUp); wReflect.y = abs(wReflect.y);
        // Пена держится там, где гребень сжат, и рвётся крупным и мелким шумом.
        float wLace = wNoise(vWaterWorld.xz * .55 + uWaterTime * .07) * .6 + wNoise(vWaterWorld.xz * 2.3 - uWaterTime * .11) * .4;
        wFoam = ${river ? '0.' : `smoothstep(.04, .2, wSlope.z) * smoothstep(.28, .6, wLace)
          + uForce * uForce * open * .8 * smoothstep(.52, .78, wNoise(vec2(dot(vWaterWorld.xz, vec2(${WIND})) * .045, dot(vWaterWorld.xz, vec2(${ACROSS})) * .4 + uWaterTime * .05))) * smoothstep(.3, .6, wLace)`};
        ${river ? '' : CONTACT_FOAM}
        ${coast ? `float wSurf = .5 + .5 * sin(shore * .42 + uWaterTime * .9 + wNoise(vWaterWorld.xz * .08) * 5.);
        wFoam = max(wFoam, smoothstep(9., 0., shore) * (.35 + .65 * wSurf) * smoothstep(.34, .66, wLace) * exp(-length(cameraPosition - vWaterWorld) * .006));` : ''}
        if (faceDirection > 0.) {
          outgoingLight = mix(outgoingLight, archonSky(wReflect), wFresnel * .92);
          outgoingLight = mix(outgoingLight, (totalDiffuse + .04) * 3.2 + haze * .22, wFoam * .82);
          float wClear = 1. - exp(-wDepth / (uClarity * max(.18, wFacing)));
          diffuseColor.a = clamp(max(max(wClear, wFresnel), wFoam * .9), .3, .985);
        } else diffuseColor.a = .82;
        #include <opaque_fragment>`)
    // Цвет толщи: мелководье просвечивает, глубина темнеет.
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        ${river ? 'diffuseColor.rgb *= vec3(.95, 1.02, 1.);' : 'diffuseColor.rgb = mix(uShallow, uDeep, 1. - exp(-wDepth / (uClarity * 1.6)));'}`)
  }
  material.customProgramCacheKey = () => `water-v8:${kind}`
  setupCsmMaterial(material)
  return material
}
