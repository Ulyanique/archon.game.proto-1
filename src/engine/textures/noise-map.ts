import * as THREE from 'three'
import { hash2 } from '../noise'
import { tileCells, tileNoise } from './lattice'

/**
 * Одна бесшовная карта шума на весь мир: облака, пятна земли, грязь и пыль на стенах.
 * R — мягкие клубы, G — гряды, B — сеть трещин, A — зерно. Чтение текстуры дешевле шума,
 * посчитанного в шейдере, и мипмапы гасят мерцание вдали.
 */
export const NOISE_SIZE = 256
const byte = (value: number) => Math.max(0, Math.min(255, Math.round(value * 255)))

export function noisePixels(size = NOISE_SIZE) {
  const data = new Uint8Array(size * size * 4), cells = tileCells(size, 11, 733, 0.86), grain = tileNoise(size, 96, 811)
  const soft = new Float32Array(size * size), ridge = new Float32Array(size * size)
  let amplitude = 0.5, total = 0
  for (let octave = 0, n = 4; octave < 5; octave++, n *= 2) {
    const layer = tileNoise(size, n, 311 + octave * 17)
    for (let i = 0; i < layer.length; i++) {
      soft[i]! += layer[i]! * amplitude
      ridge[i]! += (1 - Math.abs(layer[i]! * 2 - 1)) * amplitude
    }
    total += amplitude
    amplitude *= 0.52
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const at = y * size + x
    data[at * 4] = byte((soft[at]! / total - 0.5) * 1.7 + 0.5)
    data[at * 4 + 1] = byte((ridge[at]! / total - 0.5) * 1.5 + 0.5)
    data[at * 4 + 2] = byte(Math.min(1, (cells.second[at]! - cells.first[at]!) * 2.4))
    data[at * 4 + 3] = byte(hash2(x, y, 907) * 0.6 + grain[at]! * 0.4)
  }
  return data
}

let shared: THREE.DataTexture | undefined
export function noiseMap() {
  if (shared) return shared
  shared = new THREE.DataTexture(noisePixels(), NOISE_SIZE, NOISE_SIZE)
  shared.name = 'world-noise'
  shared.wrapS = shared.wrapT = THREE.RepeatWrapping
  shared.magFilter = THREE.LinearFilter
  shared.minFilter = THREE.LinearMipmapLinearFilter
  shared.generateMipmaps = true
  shared.anisotropy = 8
  shared.needsUpdate = true
  return shared
}
