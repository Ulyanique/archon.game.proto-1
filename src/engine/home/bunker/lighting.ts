import * as THREE from 'three'
import { G } from '../../../game/store'
import { bunkerDiffuser } from './palette'
import { BUNKER_FLOOR, type BunkerGeometry } from './geometry'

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
  diffuserMaterial.emissiveIntensity = G().flags.bunker_lights_off ? 0 : 1.35
  const diffuser = box(`bunker:light-diffuser:${id}`, diffuserMaterial, [0.58, 0.035, 0.2], [x, BUNKER_FLOOR + 2.94, z])
  diffuser.castShadow = false

  const light = new THREE.PointLight(color, power * 1.8, range + 1.5, 2)
  light.position.set(x, BUNKER_FLOOR + 2.72, z)
  light.name = `bunker:light:${id}`
  light.visible = !G().flags.bunker_lights_off
  shell.add(light)
  return light
}

