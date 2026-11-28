import * as THREE from 'three'
import { Parts } from '../assemblies'
import { mat } from '../materials'
export const stainless = new THREE.MeshStandardMaterial({ color: '#8f9c98', metalness: 0.72, roughness: 0.35 })
export const indicator = new THREE.MeshStandardMaterial({ color: '#9ad9ba', emissive: '#5aaf83', emissiveIntensity: 0.8 })
export function feet(p: Parts, x: number, z: number) {
  for (const xx of [-x, x])
    for (const zz of [-z, z]) {
      p.cylinder('levelling-foot', mat('rubber'), 0.04, 0.05, [xx, 0.035, zz])
      p.cylinder('foot-stem', stainless, 0.018, 0.06, [xx, 0.075, zz])
    }
}
export function screws(p: Parts, x: number, ys: number[], z: number) {
  for (const xx of [-x, x])
    for (const y of ys) {
      p.cylinder('fastener', stainless, 0.009, 0.005, [xx, y, z], [Math.PI / 2, 0, 0])
      p.box('screw-slot', mat('dark'), [0.011, 0.002, 0.001], [xx, y, z + 0.003])
    }
}
