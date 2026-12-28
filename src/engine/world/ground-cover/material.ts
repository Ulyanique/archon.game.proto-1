import * as THREE from 'three'
import { setupCsmMaterial } from '../../shadow-csm'
import type { CoverKind } from './kinds'

/** Ветер и игрок общие для всех растений: одно обновление на кадр. */
export const breeze = {
  /** Время, сила ветра, радиус покрова. */
  cWind: { value: new THREE.Vector3(0, 0.35, 64) },
  /** Точка у ног игрока и радиус, в котором трава расступается. */
  cFeet: { value: new THREE.Vector4(0, -1e4, 0, 0.75) },
}

/** Порыв бежит по земле волной: соседние пучки гнутся друг за другом, а не хором. */
export const GUST_GLSL = /* glsl */ `
vec2 coverGust(vec2 at, float time, float force) {
  float wave = sin(dot(at, vec2(.16, .11)) - time * 1.15) * .5 + .5, detail = sin(at.x * 1.7 + time * 3.1) * sin(at.y * 1.9 - time * 2.7);
  return vec2(.8211, .5708) * (force * (.25 + wave * wave * .9) + detail * (.06 + force * .16));
}`

export function coverMaterial(kind: CoverKind, coarse = false) {
  const plant = kind === 'grass' || kind === 'scrub'
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'stone' ? 0.92 : 1, metalness: 0, side: kind === 'grass' || (coarse && kind !== 'stone') ? THREE.DoubleSide : THREE.FrontSide, flatShading: kind === 'stone' })
  material.name = `cover:${kind}`
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, breeze)
    shader.vertexShader = `attribute float sway; uniform vec3 cWind; uniform vec4 cFeet;${GUST_GLSL}\n` + shader.vertexShader.replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
  #ifdef USE_INSTANCING
  {
    vec3 root = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz;
    // У края круга предметы врастают в землю: ни кольца, ни внезапных появлений.
    float own = fract(sin(dot(root.xz, vec2(12.9898, 78.233))) * 43758.5453);
    transformed *= 1. - smoothstep(cWind.z * (.6 + own * .25), cWind.z * (.8 + own * .2), distance(root.xz, cameraPosition.xz));
    ${plant ? /* glsl */ `
    vec2 push = coverGust(root.xz, cWind.x, cWind.y) * .34;
    vec2 away = root.xz - cFeet.xz;
    float apart = length(away);
    push += away / max(apart, .05) * (1. - smoothstep(.1, cFeet.w, apart)) * (1. - smoothstep(.6, 1.4, abs(root.y - cFeet.y))) * .5;
    // Мировой сдвиг — в осях пучка: он повёрнут и увеличен своей матрицей.
    mat3 turn = mat3(instanceMatrix);
    vec3 bend = vec3(push.x, -dot(push, push) * .6, push.y);
    transformed += (transpose(turn) * bend) / dot(turn[0], turn[0]) * length(turn[0]) * sway * .75;` : ''}
  }
  #endif`)
  }
  material.customProgramCacheKey = () => `cover-v1:${plant}`
  setupCsmMaterial(material)
  return material
}
