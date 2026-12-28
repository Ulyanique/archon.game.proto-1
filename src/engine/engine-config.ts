import * as THREE from 'three'
export const STEP = 1 / 60
export const DAY_SECONDS = 1920
export const QUALITY = {
  low: { view: 3, phys: 2, shadow: 0, pr: 0.75, lights: 4, aniso: 4 },
  medium: { view: 4, phys: 2, shadow: 1024, pr: 1, lights: 6, aniso: 8 },
  high: { view: 5, phys: 2, shadow: 2048, pr: 1.25, lights: 8, aniso: 16 },
  ultra: { view: 6, phys: 3, shadow: 4096, pr: 2, lights: 12, aniso: 16 },
}
export const DYN = new Set(['prop', 'pickup', 'container', 'terminal', 'door', 'device', 'secret', 'lift', 'enemy', 'npc'])
export const MAX_LIGHTS = 12
export const _dir = new THREE.Vector3()
