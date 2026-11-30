import * as THREE from 'three'
import { BUGGY_LAYOUT } from './config'

export interface BuggyLightState {
  powered: boolean
  headlights: boolean
  braking: boolean
  reverse: boolean
}
/** Two visible headlamps share ONE bounded, shadow-casting beam to cap the cost.
 * This approximates their combined low beam, not a homologated optical pattern. */
export function buggyLighting(group: THREE.Group) {
  const lens = (color: string) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0, roughness: 0.3 })
  const front = lens('#fff0d0'),
    rear = lens('#b71912'),
    reverse = lens('#e7e6d6')
  // A powered-down lens is tinted optical glass, not a white painted disc.
  front.color.set('#43524f')
  front.metalness = 0.35
  front.roughness = 0.24
  const beam = new THREE.SpotLight(0xffedcf, 0, 48, 0.5, 0.45, 2)
  beam.name = 'buggy:low-beam'
  beam.position.set(...BUGGY_LAYOUT.lamp)
  beam.target.name = 'buggy:beam-target'
  beam.target.position.set(0, -0.7, 23)
  beam.castShadow = true
  beam.shadow.mapSize.set(512, 512)
  beam.shadow.camera.near = 0.1
  beam.shadow.camera.far = 48
  beam.shadow.bias = -0.0003
  beam.shadow.normalBias = 0.02
  beam.visible = false
  group.add(beam, beam.target)
  let disposed = false
  return {
    front,
    rear,
    reverse,
    beam,
    update(s: BuggyLightState) {
      const on = s.powered && s.headlights
      beam.visible = on
      // Approximate combined 1800 lm / 0.77 sr, not a manufacturer specification.
      beam.intensity = on ? 2400 : 0
      front.emissiveIntensity = on ? 4 : 0
      rear.emissiveIntensity = s.powered && s.braking ? 3 : on ? 0.3 : 0
      reverse.emissiveIntensity = s.powered && s.reverse ? 2 : 0
    },
    dispose() {
      if (disposed) return
      disposed = true
      beam.removeFromParent()
      beam.target.removeFromParent()
      beam.dispose()
      front.dispose()
      rear.dispose()
      reverse.dispose()
    },
  }
}
