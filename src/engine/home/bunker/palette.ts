import * as THREE from 'three'
import { mat, materials } from '../../materials'
import { bunkerSurfaceMaps } from './surface-maps'

/** Bunker-specific physical palette layered over the project's procedural base textures. */
const palette: Record<string, THREE.Material> = {}
const diffusers = new Map<number, THREE.MeshStandardMaterial>()
let initialized = false

function tuned(id: string, configure: (material: THREE.Material) => void) {
  const material = (materials()[id] ?? mat(id)).clone()
  material.name = `bunker:${id}`
  configure(material)
  palette[id] = material
  return material
}

function standard(id: string, options: Partial<THREE.MeshStandardMaterialParameters>) {
  return tuned(id, (material) => {
    if (!(material instanceof THREE.MeshStandardMaterial)) return
    const { color, emissive, ...parameters } = options
    if (color !== undefined) material.color.set(color)
    if (emissive !== undefined) material.emissive.set(emissive)
    Object.assign(material, parameters)
    material.needsUpdate = true
  })
}

function initializePalette() {
  if (initialized) return
  initialized = true
  // Distinct roughness/metalness keeps cast concrete, enamel and exposed steel from reading alike.
  const castConcrete = standard('castConcrete', { color: '#b5b0a4', roughness: 0.91, metalness: 0.025 }) as THREE.MeshStandardMaterial
  const interiorConcrete = standard('concrete2', { color: '#928d82', roughness: 0.88, metalness: 0.035 }) as THREE.MeshStandardMaterial
  const steel = standard('metal', { color: '#a6adb0', roughness: 0.43, metalness: 0.62 }) as THREE.MeshStandardMaterial
  const maps = bunkerSurfaceMaps()
  for (const material of [castConcrete, interiorConcrete]) {
    material.bumpMap = maps.concreteBump
    material.bumpScale = 0.018
    material.roughnessMap = maps.concreteRoughness
    if (material.map) {
      material.bumpMap.repeat.copy(material.map.repeat)
      material.roughnessMap.repeat.copy(material.map.repeat)
    }
  }
  steel.bumpMap = maps.steelBump
  steel.bumpScale = 0.008
  steel.roughnessMap = maps.steelRoughness
  if (steel.map) {
    steel.bumpMap.repeat.copy(steel.map.repeat)
    steel.roughnessMap.repeat.copy(steel.map.repeat)
  }
  standard('dark', { color: '#292d30', roughness: 0.82, metalness: 0.24 })
  standard('orange', { color: '#c57935', roughness: 0.58, metalness: 0.32 })
  standard('green', { color: '#64775b', roughness: 0.56, metalness: 0.28 })
  standard('wood', { color: '#887052', roughness: 0.79, metalness: 0.015 })
  standard('bathTile', { roughness: 0.3, metalness: 0.02, bumpScale: 0.012 })
  standard('glass', { roughness: 0.16, metalness: 0.12, opacity: 0.42, transparent: true })
  standard('hazard', { roughness: 0.64, metalness: 0.12 })

  palette.diffuser = new THREE.MeshStandardMaterial({
    name: 'bunker:lamp-diffuser', color: '#fff0cd', emissive: '#ffd58a', emissiveIntensity: 1.35,
    roughness: 0.35, metalness: 0.04,
  })
  palette.indicator = new THREE.MeshStandardMaterial({
    name: 'bunker:indicator-lens', color: '#d8ffca', emissive: '#7cff87', emissiveIntensity: 2.2,
    roughness: 0.24, metalness: 0.08,
  })
}

export type BunkerMaterialId = 'castConcrete' | 'concrete2' | 'metal' | 'dark' | 'orange' | 'green' | 'wood' | 'bathTile' | 'glass' | 'hazard' | 'diffuser' | 'indicator'

export function bunkerMaterial(id: string): THREE.Material {
  initializePalette()
  return palette[id] ?? mat(id)
}

/** Shared per-color emissive variants avoid allocating materials each time a streamed chunk is rebuilt. */
export function bunkerDiffuser(color: number): THREE.MeshStandardMaterial {
  initializePalette()
  let material = diffusers.get(color)
  if (!material) {
    material = (palette.diffuser as THREE.MeshStandardMaterial).clone()
    material.name = `bunker:lamp-diffuser:${color.toString(16)}`
    material.color.setHex(color)
    material.emissive.setHex(color)
    diffusers.set(color, material)
  }
  return material
}
