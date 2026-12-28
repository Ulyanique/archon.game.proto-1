import * as THREE from 'three'
import type { SceneLook } from '../scene/types'
import { clearFog } from '../world/air-density'

/** Минимум атмосферы, нужный настройкам вида: игра и редактор передают один и тот же класс. */
export interface LookTarget {
  scene: THREE.Scene
  sun: THREE.DirectionalLight
  hemi: THREE.HemisphereLight
  amb: THREE.AmbientLight
  fog: THREE.FogExp2
  uniforms: { top: { value: THREE.Color }; hor: { value: THREE.Color } }
  clouds: THREE.Mesh
  storm: number
  /** Дымка на метр: множитель тумана сцены действует и на неё. */
  haze: number
}
const tint = new THREE.Color()

/** Множители поверх физического цикла суток: закат остаётся закатом при любой авторской настройке. */
export function applyLook(target: LookTarget, look: SceneLook, renderer?: { toneMappingExposure: number }) {
  target.sun.color.multiply(tint.set(look.sunColor))
  target.sun.intensity *= look.sun
  target.amb.color.set('#9fb0c0').multiply(tint.set(look.ambientColor))
  target.hemi.color.multiply(tint)
  target.hemi.groundColor.multiply(tint)
  target.amb.intensity *= look.ambient
  target.hemi.intensity *= look.ambient
  target.scene.environmentIntensity *= look.ambient
  target.fog.color.multiply(tint.set(look.fogColor))
  target.uniforms.hor.value.multiply(tint)
  tint.set(look.skyColor).multiplyScalar(look.sky)
  target.uniforms.top.value.multiply(tint)
  target.uniforms.hor.value.multiply(tint)
  target.fog.density = clearFog(look.storm) * look.fog
  target.haze *= look.fog
  if (renderer) renderer.toneMappingExposure = look.exposure
}
