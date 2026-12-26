import * as THREE from 'three'
import { heightAt } from '../terrain/height'
import type { Atmosphere } from '../world/atmosphere'
import { mineSectionAt } from './layout'

type Saved = {
  lights: number[]
  density: number
  color: THREE.Color
  background: THREE.Scene['background']
  sky: boolean[]
}
const active = new WeakMap<Atmosphere, Saved>()
/** Undo before the next normal atmosphere update, so underground lighting never accumulates. */
export function restoreSubsurfaceView(a: Atmosphere) {
  const s = active.get(a)
  if (!s) return
  ;[a.sun.intensity, a.hemi.intensity, a.amb.intensity, a.scene.environmentIntensity] = s.lights
  a.fog.density = s.density
  a.fog.color.copy(s.color)
  a.fogCol.copy(s.color)
  a.scene.background = s.background
  ;[a.dome.visible, a.clouds.visible, a.stars.visible] = s.sky
  active.delete(a)
}
export function subsurfaceView(a: Atmosphere, camera: THREE.Vector3) {
  const section = mineSectionAt(camera.x, camera.y, camera.z)
  const cover = section ? heightAt(camera.x, camera.z) - camera.y : 0
  if (!section || cover <= 1) return false
  const fade = Math.max(0, Math.min(1, (cover - 1) / 14))
  active.set(a, {
    lights: [a.sun.intensity, a.hemi.intensity, a.amb.intensity, a.scene.environmentIntensity],
    density: a.fog.density,
    color: a.fog.color.clone(),
    background: a.scene.background,
    sky: [a.dome.visible, a.clouds.visible, a.stars.visible],
  })
  a.sun.intensity *= 1 - fade
  a.hemi.intensity *= 1 - fade
  a.amb.intensity = a.amb.intensity * (1 - fade) + 0.018 * fade
  a.scene.environmentIntensity *= 1 - fade
  a.fog.color.lerp(new THREE.Color('#10100f'), fade)
  a.fogCol.copy(a.fog.color)
  a.fog.density = a.fog.density * (1 - fade) + 0.018 * fade
  // Под землёй воздух свой: цвета неба и наружной дымки здесь нет.
  a.skyFog = 1 - fade
  a.haze *= 1 - fade
  if (fade > 0.95) {
    a.scene.background = a.fog.color
    a.dome.visible = a.clouds.visible = a.stars.visible = false
  }
  return true
}
