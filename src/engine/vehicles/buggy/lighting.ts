import * as THREE from 'three'
import { BUGGY_LAYOUT } from './config'

export interface BuggyLightState {
  powered: boolean
  headlights: boolean
  braking: boolean
  reverse: boolean
}
/** Authored low-beam approximation, not a certified photometric measurement.
 * The cookie confines vertical spread and softens the horizontal cutoff instead
 * of projecting a circular flashlight pool from below the actual headlamps. */
export function lowBeamPattern() {
  const width = 128,
    height = 128,
    data = new Uint8Array(width * height * 4)
  const smooth = (a: number, b: number, x: number) => {
    const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
  }
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const u = ((x + 0.5) / width) * 2 - 1,
        v = ((y + 0.5) / height) * 2 - 1
      const horizontal = 1 - smooth(0.55, 0.98, Math.abs(u))
      const cutoff = 1 - smooth(0.015, 0.065, v)
      const foreground = smooth(-0.72, -0.23, v)
      const hot = 0.5 + 0.5 * Math.exp(-u * u * 8 - (v + 0.1) ** 2 * 90)
      const n = (y * width + x) * 4,
        value = Math.round(255 * horizontal * cutoff * foreground * hot)
      data[n] = data[n + 1] = data[n + 2] = value
      data[n + 3] = 255
    }
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat)
  texture.name = 'buggy:low-beam-cutoff'
  texture.needsUpdate = true
  texture.minFilter = texture.magFilter = THREE.LinearFilter
  return texture
}
export function buggyLighting(group: THREE.Group) {
  const lens = (color: string) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0, roughness: 0.3 })
  const front = lens('#fff0d0'),
    rear = lens('#b71912'),
    reverse = lens('#e7e6d6')
  front.color.set('#43524f')
  front.metalness = 0.35
  front.roughness = 0.24
  const pattern = lowBeamPattern()
  const beams = BUGGY_LAYOUT.headlamps.map((position, i) => {
    const beam = new THREE.SpotLight(0xffedcf, 0, 65, 0.48, 0.25, 2)
    beam.name = `buggy:low-beam:${i}`
    beam.position.set(position[0], position[1], position[2])
    beam.target.name = `buggy:beam-target:${i}`
    // Dip relative to the chassis. Both emitters follow the same body, never gaze.
    beam.target.position.set(position[0], position[1] - 0.84, position[2] + 24)
    beam.map = pattern
    beam.castShadow = true
    beam.shadow.mapSize.set(512, 512)
    beam.shadow.camera.near = 0.05
    beam.shadow.camera.far = 65
    beam.shadow.bias = -0.0002
    beam.shadow.normalBias = 0.01
    beam.visible = false
    group.add(beam, beam.target)
    return beam
  })
  let disposed = false
  return {
    front,
    rear,
    reverse,
    beams,
    beam: beams[0],
    pattern,
    update(s: BuggyLightState) {
      const on = s.powered && s.headlights
      for (const beam of beams) {
        beam.visible = on
        beam.intensity = on ? 1600 : 0
      }
      front.emissiveIntensity = on ? 0.9 : 0
      rear.emissiveIntensity = s.powered && s.braking ? 3 : on ? 0.3 : 0
      reverse.emissiveIntensity = s.powered && s.reverse ? 2 : 0
    },
    dispose() {
      if (disposed) return
      disposed = true
      for (const beam of beams) {
        beam.removeFromParent()
        beam.target.removeFromParent()
        beam.dispose()
      }
      pattern.dispose()
      front.dispose()
      rear.dispose()
      reverse.dispose()
    },
  }
}
