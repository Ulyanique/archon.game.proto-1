import * as THREE from 'three'
import { bunkerDiffuser } from './palette'
import { BUNKER_FLOOR, type BunkerGeometry } from './geometry'

type BunkerLampFixture = {
  light: THREE.PointLight
  diffuser: THREE.MeshStandardMaterial
  emergency: THREE.MeshStandardMaterial
  intensity: number
  phase: number
}
const fixtures: BunkerLampFixture[] = []

/** Recessed ceiling fixture: a warm/cool emissive diffuser plus a soft local fill light. */
export function addBunkerLamp(
  geometry: BunkerGeometry,
  id: string,
  x: number,
  z: number,
  power = 4.2,
  range = 8,
  color = 0xffd39a,
) {
  const { shell, box } = geometry
  box(`bunker:light-housing:${id}`, 'dark', [0.74, 0.1, 0.32], [x, BUNKER_FLOOR + 3.0, z])
  const diffuserMaterial = bunkerDiffuser(color)
  const emergencyMaterial = bunkerDiffuser(0xff542f)
  diffuserMaterial.emissiveIntensity = 0
  emergencyMaterial.emissiveIntensity = 0
  const diffuser = box(`bunker:light-diffuser:${id}`, diffuserMaterial, [0.58, 0.035, 0.2], [x, BUNKER_FLOOR + 2.94, z])
  const emergencyLens = box(`bunker:light-emergency:${id}`, emergencyMaterial, [0.07, 0.035, 0.07], [x + 0.31, BUNKER_FLOOR + 2.94, z])
  diffuser.castShadow = emergencyLens.castShadow = false

  const light = new THREE.PointLight(color, power * 1.8, range + 1.5, 2)
  light.position.set(x, BUNKER_FLOOR + 2.72, z)
  light.name = `bunker:light:${id}`
  shell.add(light)
  const phase = [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) * 0.73
  fixtures.push({ light, diffuser: diffuserMaterial, emergency: emergencyMaterial, intensity: power * 1.8, phase })
  return light
}

/** Apply the circuit state and subtle low-voltage flicker without traversing the whole bunker scene. */
export function updateBunkerLighting(time: number, supply: number, manuallyOff = false) {
  const power = Number.isFinite(supply) ? THREE.MathUtils.clamp(supply, 0, 1) : 0
  const outage = manuallyOff || power <= 0.04
  const powerScale = 0.65 + power * 0.35
  for (let index = fixtures.length - 1; index >= 0; index--) {
    const fixture = fixtures[index]
    if (!fixture.light.parent) {
      fixtures.splice(index, 1)
      continue
    }
    if (outage) {
      fixture.light.visible = false
      fixture.diffuser.emissiveIntensity = 0
      fixture.emergency.emissiveIntensity = 1.65
      continue
    }
    const flicker = 1 - (1 - power) * 0.2 * (0.5 + 0.5 * Math.sin(time * 8.3 + fixture.phase))
    fixture.light.visible = true
    fixture.light.intensity = fixture.intensity * powerScale * flicker
    fixture.diffuser.emissiveIntensity = 1.35 * powerScale * flicker
    fixture.emergency.emissiveIntensity = 0
  }
}

export function resetBunkerLighting() {
  fixtures.length = 0
  bunkerDiffuser(0xff542f).emissiveIntensity = 0
}

