import * as THREE from 'three'
import type { Atmosphere } from '../world/atmosphere'
import { waterSurfaceAt } from './column'

const active = new WeakMap<
  Atmosphere,
  {
    density: number
    background: THREE.Scene['background']
    dome: boolean
    clouds: boolean
    stars: boolean
    lights: number[]
    dimmed: number[]
  }
>()
const tint = new THREE.Color('#123e47')
/** Applied after the normal atmosphere; restore exactly on surfacing, no stale underwater fog. */
export function waterView(atmo: Atmosphere, camera: THREE.Vector3) {
  const w = waterSurfaceAt(camera.x, camera.z),
    under = !!w && camera.y < w.level - 0.06
  const saved = active.get(atmo)
  if (under) {
    if (!saved)
      active.set(atmo, {
        density: atmo.fog.density,
        background: atmo.scene.background,
        dome: atmo.dome.visible,
        clouds: atmo.clouds.visible,
        stars: atmo.stars.visible,
        lights: [atmo.sun.intensity, atmo.hemi.intensity, atmo.amb.intensity, atmo.scene.environmentIntensity],
        dimmed: [],
      })
    const depth = w.level - camera.y
    const state = active.get(atmo)!,
      fade = Math.exp(-depth / 24)
    state.lights[0] = atmo.sun.intensity
    state.lights[1] = atmo.hemi.intensity
    state.lights[2] = atmo.amb.intensity
    state.lights[3] = atmo.scene.environmentIntensity
    atmo.sun.intensity *= fade
    atmo.hemi.intensity *= fade
    atmo.amb.intensity *= fade
    atmo.scene.environmentIntensity *= fade
    state.dimmed[0] = atmo.sun.intensity
    state.dimmed[1] = atmo.hemi.intensity
    state.dimmed[2] = atmo.amb.intensity
    state.dimmed[3] = atmo.scene.environmentIntensity
    atmo.fog.color.copy(tint).multiplyScalar(Math.max(0.12, Math.exp(-depth / 70)))
    atmo.fogCol.copy(atmo.fog.color)
    atmo.fog.density = 0.065 + Math.min(0.12, depth * 0.001)
    atmo.skyFog = 0
    atmo.scene.background = atmo.fog.color
    atmo.dome.visible = atmo.clouds.visible = atmo.stars.visible = false
  } else if (saved) {
    if (atmo.sun.intensity === saved.dimmed[0]) atmo.sun.intensity = saved.lights[0]
    if (atmo.hemi.intensity === saved.dimmed[1]) atmo.hemi.intensity = saved.lights[1]
    if (atmo.amb.intensity === saved.dimmed[2]) atmo.amb.intensity = saved.lights[2]
    if (atmo.scene.environmentIntensity === saved.dimmed[3]) atmo.scene.environmentIntensity = saved.lights[3]
    atmo.fog.density = saved.density
    atmo.scene.background = saved.background
    atmo.dome.visible = saved.dome
    atmo.clouds.visible = saved.clouds
    atmo.stars.visible = saved.stars
    active.delete(atmo)
  }
  return under
}
