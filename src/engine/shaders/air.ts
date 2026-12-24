import * as THREE from 'three'
import { SKY_AIR_GLSL } from './sky-color'

/**
 * Воздух кадра для всех встроенных материалов сразу. Обычный туман Three.js красит далёкое одним
 * цветом и считает расстояние по оси камеры, поэтому горизонт отрывается от неба, а при повороте
 * головы дымка «плывёт». Здесь цвет берётся из неба в направлении взгляда, расстояние — честное,
 * а дымка лежит внизу и редеет с высотой.
 *
 * Значения лежат в общем Float32Array: библиотека клонирует юниформы материалов, но типизированный
 * массив передаёт по ссылке, так что обновление одно на кадр и для любого числа материалов.
 *   0: небо сверху, плотность дымки на метр · 1: горизонт, убывание с высотой
 *   2: направление солнца, доля цвета неба · 3: цвет солнца, высота основания дымки
 */
const SLOTS = 4
export const airData = new Float32Array(SLOTS * 4)
airData[9] = 1

export interface Air {
  uniforms: { top: { value: THREE.Color }; hor: { value: THREE.Color }; sunDir: { value: THREE.Vector3 }; sunCol: { value: THREE.Color } }
  /** Дымка на метр у основания и её основание по высоте. */
  haze: number
  hazeBase: number
  /** 1 — туман берёт цвет неба, 0 — собственный цвет: под водой и под землёй. */
  skyFog: number
}
/** Дымка вдвое реже через каждые 110 метров высоты. */
const FALLOFF = Math.LN2 / 110

export function syncAir({ uniforms, haze, hazeBase, skyFog }: Air) {
  uniforms.top.value.toArray(airData, 0); airData[3] = haze
  uniforms.hor.value.toArray(airData, 4); airData[7] = FALLOFF
  uniforms.sunDir.value.toArray(airData, 8); airData[11] = skyFog
  uniforms.sunCol.value.toArray(airData, 12); airData[15] = hazeBase
}

/** Доля дымки на пути длиной `distance`: та же формула, что в шейдере, для дальних силуэтов и проверок. */
export function airAmount(distance: number, density: number, haze: number, eye = 0, rise = 0, base = 0) {
  const k = FALLOFF * rise, column = Math.abs(k) < 1e-3 ? 1 : (1 - Math.exp(-k)) / k
  const veil = haze * distance * Math.min(4, Math.exp(-FALLOFF * (eye - base))) * column
  return 1 - Math.exp(-((density * distance) ** 2) - veil)
}

let installed = false
export function installAir() {
  if (installed) return
  installed = true
  const { ShaderChunk, ShaderLib } = THREE
  ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vAirRay;\n#endif'
  // mvPosition повёрнут камерой; умножение слева на её поворот возвращает мировое направление.
  ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvAirRay = mvPosition.xyz * mat3(viewMatrix);\n#endif'
  ShaderChunk.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
uniform vec3 fogColor;
varying vec3 vAirRay;
uniform vec4 uAir[${SLOTS}];
#ifdef FOG_EXP2
uniform float fogDensity;
#else
uniform float fogNear;
uniform float fogFar;
#endif
${SKY_AIR_GLSL}
#endif`
  ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
{
  float airDistance = length(vAirRay);
  #ifdef FOG_EXP2
  float airK = uAir[1].w * vAirRay.y;
  float airColumn = abs(airK) < 1e-3 ? 1.0 : (1.0 - exp(-airK)) / airK;
  float airVeil = uAir[0].w * airDistance * min(4.0, exp(-uAir[1].w * (cameraPosition.y - uAir[3].w))) * airColumn;
  float fogFactor = 1.0 - exp(-fogDensity * fogDensity * airDistance * airDistance - airVeil);
  #else
  float fogFactor = smoothstep(fogNear, fogFar, airDistance);
  #endif
  vec3 airColor = fogColor;
  if (uAir[2].w > 0.0) {
    vec3 airDir = vAirRay / max(airDistance, 1e-4);
    airColor = mix(fogColor, archonAir(normalize(vec3(airDir.x, max(airDir.y, 0.0), airDir.z)), uAir[0].rgb, uAir[1].rgb, uAir[2].xyz, uAir[3].rgb, fogColor), uAir[2].w);
  }
  // Без HDR-буфера туман накладывается уже после тонирования: его цвет проходит тот же путь, что и небо.
  #ifdef TONE_MAPPING
  airColor = toneMapping(airColor);
  #endif
  airColor = linearToOutputTexel(vec4(airColor, 1.0)).rgb;
  gl_FragColor.rgb = mix(gl_FragColor.rgb, airColor, fogFactor);
}
#endif`
  for (const shader of Object.values(ShaderLib)) if (shader.uniforms.fogColor) shader.uniforms.uAir = { value: airData }
}
