import * as THREE from 'three'

export const metal = new THREE.MeshStandardMaterial({ color: '#59625e', metalness: 0.55, roughness: 0.65 })

export const enamel = new THREE.MeshStandardMaterial({ color: '#bcc4af', metalness: 0.22, roughness: 0.65 })

export const rubbleStone = new THREE.MeshStandardMaterial({ color: '#837e6c', roughness: 0.98 })

rubbleStone.userData.groundDetail = true

export const bark = new THREE.MeshStandardMaterial({ color: '#62513f', roughness: 1 })

export const soil = new THREE.MeshStandardMaterial({ color: '#403b28', roughness: 1 })

export const linen = new THREE.MeshStandardMaterial({ color: '#9eab99', roughness: 1 })

export const light = new THREE.MeshStandardMaterial({ color: '#fff0cd', emissive: '#ffdb9c', emissiveIntensity: 1.2, roughness: 0.35 })

export const screenMat = new THREE.MeshStandardMaterial({ color: '#092b21', emissive: '#4eac7e', emissiveIntensity: 0.7, roughness: 0.28 })

export const geometry = new Map<string, THREE.BufferGeometry>()

export const templates = new Map<string, THREE.Group>()

export const geo = (key: string, build: () => THREE.BufferGeometry) => {
  let g = geometry.get(key)
  if (!g) {
    g = build()
    geometry.set(key, g)
  }
  return g
}

export const box = geo('box', () => new THREE.BoxGeometry(1, 1, 1))

export const ball = geo('ball', () => new THREE.SphereGeometry(1, 12, 8))

export const cyl = geo('cylinder', () => new THREE.CylinderGeometry(1, 1, 1, 12))

export const ring = geo('ring', () => new THREE.TorusGeometry(1, 0.055, 5, 16))
